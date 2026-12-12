"""The numbered changes to the tables (R16.3). Each runs once, in order, in its own transaction.

`migrate` runs on every start, on SQLite and on Postgres. A new database gets version 1, which
creates the tables in their latest shape, then every later version finds nothing left to do.
"""

from collections.abc import Callable

from sqlalchemy import Column, Integer, MetaData, Table, Text, insert, inspect, select
from sqlalchemy.engine import Connection, Dialect, Engine
from sqlalchemy.schema import CreateColumn

from . import clock
from .db import activities, contacts, deals, metadata, organizations

bookkeeping = MetaData()
schema_migrations = Table(
    "schema_migrations",
    bookkeeping,
    Column("version", Integer, primary_key=True, autoincrement=False),
    Column("applied_at", Text, nullable=False),
)

PERSON_COLUMNS = ("created_by", "updated_by")
RECORD_TABLES = (organizations, contacts, deals, activities)


def create_tables(conn: Connection) -> None:
    metadata.create_all(conn)


def add_column_sql(table: Table, column_name: str, dialect: Dialect) -> str:
    """SQLAlchemy Core has no construct for ALTER TABLE ... ADD COLUMN, so this builds it from the
    table definition with CreateColumn. The column's type is then the one the table declares."""
    column = CreateColumn(table.c[column_name]).compile(dialect=dialect)
    return f"ALTER TABLE {dialect.identifier_preparer.format_table(table)} ADD COLUMN {column}"


def add_who_columns(conn: Connection) -> None:
    inspector = inspect(conn)
    for table in RECORD_TABLES:
        present = {column["name"] for column in inspector.get_columns(table.name)}
        for name in PERSON_COLUMNS:
            if name not in present:
                conn.exec_driver_sql(add_column_sql(table, name, conn.dialect))


MIGRATIONS: dict[int, Callable[[Connection], None]] = {
    1: create_tables,
    2: add_who_columns,
}


def _applied(engine: Engine) -> set[int]:
    bookkeeping.create_all(engine)
    with engine.connect() as conn:
        return set(conn.execute(select(schema_migrations.c.version)).scalars())


def migrate(engine: Engine) -> None:
    applied = _applied(engine)
    for version, change in sorted(MIGRATIONS.items()):
        if version in applied:
            continue
        with engine.begin() as conn:
            change(conn)
            conn.execute(insert(schema_migrations).values(version=version, applied_at=clock.now_str()))
