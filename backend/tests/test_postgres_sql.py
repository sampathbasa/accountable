"""The tests run on SQLite only, so this checks that what the app builds also compiles for Postgres.

It records every statement the routers run during a walk through the API, then compiles each
with the Postgres dialect. No server is needed.
"""

import pytest
from sqlalchemy import event
from sqlalchemy.dialects import postgresql
from sqlalchemy.schema import CreateTable

from backend.app.db import deals, metadata
from backend.app.migrations import PERSON_COLUMNS, RECORD_TABLES, add_column_sql

PG = postgresql.dialect()


def test_every_table_compiles_and_value_cents_is_bigint():
    for table in metadata.sorted_tables:
        assert str(CreateTable(table).compile(dialect=PG))
    assert "value_cents BIGINT" in str(CreateTable(deals).compile(dialect=PG))


def test_migration_2_statements_compile():
    for table in RECORD_TABLES:
        for name in PERSON_COLUMNS:
            sql = add_column_sql(table, name, PG)
            assert sql == f"ALTER TABLE {table.name} ADD COLUMN {name} VARCHAR(320)"


@pytest.fixture
def recorded(engine):
    statements = []

    @event.listens_for(engine, "before_execute")
    def record(_conn, clause, _multiparams, _params, _options):
        statements.append(clause)

    return statements


def walk_the_api(client, make):
    org = make.org(industry="Retail")
    other = make.org()
    contact = make.contact(organization_id=org["id"])
    deal = make.deal(org["id"], main_contact_id=contact["id"])
    second = make.deal(org["id"], stage="qualified")
    activity = make.activity(deal_id=deal["id"], follow_up_date="2026-12-20")
    for path in ("organizations", "contacts", "deals", "organizations/industries"):
        client.get(f"/api/{path}")
    for path in (f"organizations/{org['id']}", f"contacts/{contact['id']}", f"deals/{deal['id']}"):
        client.get(f"/api/{path}")
        client.patch(f"/api/{path}", json={"notes": "x"} if path.startswith("org") else {"name": "Renamed"})
    client.patch(f"/api/activities/{activity['id']}", json={"done": True})
    client.post(f"/api/deals/{second['id']}/move", json={"stage": "new", "index": 0})
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0})
    client.get("/api/search", params={"q": "org"})
    client.get("/api/dashboard")
    client.get("/api/pipeline")
    client.get(f"/api/contacts/{contact['id']}/delete-check")
    client.delete(f"/api/activities/{activity['id']}")
    client.delete(f"/api/deals/{second['id']}")
    client.delete(f"/api/organizations/{org['id']}")
    client.delete(f"/api/organizations/{other['id']}")


def test_every_statement_the_routers_run_compiles(client, make, recorded):
    walk_the_api(client, make)
    distinct = {str(clause): clause for clause in recorded if hasattr(clause, "compile")}
    assert len(distinct) > 30
    for clause in distinct.values():
        assert str(clause.compile(dialect=PG))
