"""R16.3: the migrations."""

import pytest
from sqlalchemy import Column, Integer, MetaData, Table, Text, create_engine, insert, inspect, select

from backend.app.db import make_engine, organizations
from backend.app.migrations import MIGRATIONS, migrate, schema_migrations

WHO = {"created_by", "updated_by"}
RECORD_TABLES = ("organizations", "contacts", "deals", "activities")


def columns(engine, table):
    return {c["name"] for c in inspect(engine).get_columns(table)}


def versions(engine):
    with engine.connect() as conn:
        return set(conn.execute(select(schema_migrations.c.version)).scalars())


def old_database(path):
    """Tables as they were before sign-in, with one organization."""
    engine = create_engine(f"sqlite:///{path}")
    old = MetaData()
    stamps = [Column("created_at", Text, nullable=False), Column("updated_at", Text, nullable=False)]
    names = {"organizations": "name", "contacts": "name", "deals": "name", "activities": "description"}
    for name, required in names.items():
        Table(
            name,
            old,
            Column("id", Integer, primary_key=True),
            Column(required, Text, nullable=False),
            *[c.copy() for c in stamps],
        )
    old.create_all(engine)
    with engine.begin() as conn:
        conn.execute(insert(old.tables["organizations"]).values(name="Kept", created_at="x", updated_at="x"))
    engine.dispose()


def test_empty_file_gets_latest_tables_and_every_version(tmp_path):
    engine = make_engine(tmp_path / "new.db")
    migrate(engine)
    for table in RECORD_TABLES:
        assert WHO <= columns(engine, table)
    assert versions(engine) == set(MIGRATIONS)


def test_old_file_gains_columns_and_keeps_rows(tmp_path):
    old_database(tmp_path / "old.db")
    engine = make_engine(tmp_path / "old.db")
    migrate(engine)
    for table in RECORD_TABLES:
        assert WHO <= columns(engine, table)
    with engine.connect() as conn:
        row = conn.execute(select(organizations.c.name, organizations.c.created_by)).mappings().one()
    assert row["name"] == "Kept"
    assert row["created_by"] is None


def test_running_twice_changes_nothing(tmp_path):
    engine = make_engine(tmp_path / "twice.db")
    migrate(engine)
    with engine.connect() as conn:
        first = conn.execute(select(schema_migrations)).all()
    migrate(engine)
    with engine.connect() as conn:
        assert conn.execute(select(schema_migrations)).all() == first


def test_a_failing_version_leaves_the_file_as_it_was(tmp_path, monkeypatch):
    old_database(tmp_path / "old.db")
    engine = make_engine(tmp_path / "old.db")

    def fails_part_way(conn):
        conn.exec_driver_sql("ALTER TABLE organizations ADD COLUMN created_by VARCHAR(320)")
        raise RuntimeError("disk full")

    monkeypatch.setitem(MIGRATIONS, 2, fails_part_way)
    with pytest.raises(RuntimeError):
        migrate(engine)
    assert "created_by" not in columns(engine, "organizations")
    assert 2 not in versions(engine)
    assert 1 in versions(engine)
