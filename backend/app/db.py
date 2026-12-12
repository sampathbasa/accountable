"""Engine, tables and the per-request connection (plan 2.3.1)."""

from collections.abc import Iterator
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
    false,
    or_,
)
from sqlalchemy.engine import Connection, Engine

from .rules import ACTIVITY_TYPES, CONTACT_STATUSES, MAX_VALUE_CENTS, STAGES

metadata = MetaData()

# The longest an email can be.
EMAIL_LENGTH = 320


def _timestamps() -> list[Column]:
    return [
        Column("created_at", Text, nullable=False),
        Column("updated_at", Text, nullable=False),
    ]


def _who() -> list[Column]:
    """The emails of who added and who last changed the record. Null for the sample data (R14.7)."""
    return [
        Column("created_by", String(EMAIL_LENGTH)),
        Column("updated_by", String(EMAIL_LENGTH)),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    *_timestamps(),
    *_who(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("email", Text),
    Column("phone", Text),
    Column("job_title", Text),
    Column("organization_id", Integer, ForeignKey("organizations.id"), index=True),
    Column("status", Text, nullable=False),
    *_timestamps(),
    *_who(),
)
contacts.append_constraint(CheckConstraint(contacts.c.status.in_(CONTACT_STATUSES), name="contact_status"))

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=False, index=True),
    Column("main_contact_id", Integer, ForeignKey("contacts.id"), index=True),
    Column("stage", Text, nullable=False),
    Column("value_cents", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Text),
    Column("position", Integer, nullable=False),
    *_timestamps(),
    *_who(),
)
deals.append_constraint(CheckConstraint(deals.c.stage.in_(STAGES), name="deal_stage"))
deals.append_constraint(CheckConstraint(deals.c.value_cents.between(0, MAX_VALUE_CENTS), name="deal_value"))
deals.append_constraint(CheckConstraint(deals.c.probability.between(0, 100), name="deal_probability"))
Index("ix_deals_stage_position", deals.c.stage, deals.c.position)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", Text, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", Text, nullable=False),
    Column("follow_up_date", Text),
    Column("done", Boolean, nullable=False, default=False, server_default=false()),
    *_timestamps(),
    *_who(),
)
activities.append_constraint(CheckConstraint(activities.c.type.in_(ACTIVITY_TYPES), name="activity_type"))
activities.append_constraint(
    CheckConstraint(
        or_(activities.c.contact_id.is_not(None), activities.c.deal_id.is_not(None)),
        name="activity_link",
    )
)
Index("ix_activities_follow_up", activities.c.follow_up_date, activities.c.done)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", Integer, ForeignKey("deals.id"), nullable=False, index=True),
    Column("from_stage", Text),
    Column("to_stage", Text, nullable=False),
    Column("changed_at", Text, nullable=False),
)
Index("ix_stage_changes_deal_changed", stage_changes.c.deal_id, stage_changes.c.changed_at)


def _set_pragmas(dbapi_connection, _record) -> None:
    # SQLAlchemy Core has no construct for pragmas, so these and BEGIN are the only SQL strings
    # apart from the migrations' ALTER TABLE.
    dbapi_connection.isolation_level = None  # So `_begin` decides when a transaction starts.
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA busy_timeout=5000")
    cursor.close()


def _begin(connection) -> None:
    # pysqlite doesn't start a transaction for DDL, so a failed migration would stay half done.
    connection.exec_driver_sql("BEGIN")


def _sqlite_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})
    event.listen(engine, "connect", _set_pragmas)
    event.listen(engine, "begin", _begin)
    return engine


def _postgres_engine(url: str) -> Engine:
    # A small pool suits the free plans' connection limits. The pre-ping and recycle replace
    # connections that went away while a free service slept.
    return create_engine(url, pool_size=3, max_overflow=2, pool_pre_ping=True, pool_recycle=30 * 60)


def make_engine(database: str | Path) -> Engine:
    """A Postgres URL, or the path of a SQLite file."""
    if isinstance(database, str) and database.startswith("postgresql"):
        return _postgres_engine(database)
    return _sqlite_engine(Path(database))


def get_conn(request: Request) -> Iterator[Connection]:
    """One connection and one transaction per request. Routes that write commit themselves."""
    conn: Connection = request.app.state.engine.connect()
    try:
        yield conn
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


# The route parameter type for the request's connection.
Conn = Annotated[Connection, Depends(get_conn)]
