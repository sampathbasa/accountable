"""Fixtures: a fresh database in a temp folder, a TestClient, a fixed today and record builders."""

import json
import os
import socket
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import insert

from backend.app import main
from backend.app.db import activities, contacts, deals, make_engine, organizations, stage_changes
from backend.app.main import create_app
from backend.app.migrations import migrate
from backend.app.settings import Settings

from . import tokens

ROOT = Path(__file__).resolve().parents[2]
TESTDATA = ROOT / "testdata"
TODAY = "2026-12-09"  # a Wednesday

_db = os.environ.get("ACCOUNTABLE_DB")
if _db and Path(_db).resolve() == (ROOT / "data" / "accountable.db").resolve():
    pytest.exit("ACCOUNTABLE_DB points at your own data/accountable.db. The tests won't run against it.", 2)


def load_cases(name: str):
    return json.loads((TESTDATA / name).read_text(encoding="utf-8"))


@pytest.fixture(autouse=True)
def isolated_settings(monkeypatch):
    """No test reads `.env` or the real settings, and the team's zone is London (R1.6)."""
    for name in ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "ACCOUNTABLE_TEST_AUTH"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("TEAM_TIMEZONE", "Europe/London")


@pytest.fixture(autouse=True)
def no_built_frontend(monkeypatch, tmp_path):
    """A frontend/dist left by a build mustn't change what the API tests see."""
    monkeypatch.setattr(main, "FRONTEND_DIST", tmp_path / "no-dist")


@pytest.fixture(autouse=True)
def no_outside_connections(monkeypatch):
    """A test that tries to reach Supabase, or anything but this computer, fails."""
    real_connect = socket.socket.connect

    def local_only(self, address, *args, **kwargs):
        if self.family == getattr(socket, "AF_UNIX", None):
            return real_connect(self, address, *args, **kwargs)
        if address[0] not in ("127.0.0.1", "::1", "localhost"):
            raise AssertionError(f"A test tried to connect to {address[0]}")
        return real_connect(self, address, *args, **kwargs)

    monkeypatch.setattr(socket.socket, "connect", local_only)


@pytest.fixture(autouse=True)
def fixed_today(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY)
    monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)


@pytest.fixture
def settings() -> Settings:
    return Settings(
        database="unused",
        supabase_url="https://project.supabase.test",
        supabase_publishable_key="publishable-key",
        team_timezone="Europe/London",
    )


@pytest.fixture
def db_path(tmp_path) -> Path:
    path = tmp_path / "test.db"
    # A database that already has its tables isn't seeded, so tests start empty.
    engine = make_engine(path)
    migrate(engine)
    engine.dispose()
    return path


@pytest.fixture
def app(db_path, settings):
    app = create_app(db_path, settings)
    tokens.use_test_keys(app)
    yield app
    app.state.engine.dispose()


@pytest.fixture
def client(app) -> TestClient:
    """Signed in as test@example.com."""
    return TestClient(app, headers=tokens.bearer())


@pytest.fixture
def client_as(app):
    """A function giving a client signed in as the person with the email it's given."""
    return lambda email: TestClient(app, headers=tokens.bearer(email))


@pytest.fixture
def engine(app):
    return app.state.engine


class Builders:
    """Small helpers that add records through the API and return the reply."""

    def __init__(self, client: TestClient):
        self.client = client
        self._n = 0

    def _post(self, path: str, body: dict) -> dict:
        r = self.client.post(path, json=body)
        assert r.status_code == 201, r.text
        return r.json()

    def org(self, **kw) -> dict:
        self._n += 1
        return self._post("/api/organizations", {"name": f"Org {self._n}", **kw})

    def contact(self, **kw) -> dict:
        self._n += 1
        return self._post("/api/contacts", {"name": f"Contact {self._n}", **kw})

    def deal(self, organization_id: int, **kw) -> dict:
        self._n += 1
        return self._post(
            "/api/deals",
            {"name": f"Deal {self._n}", "organization_id": organization_id, "value_cents": 100000, **kw},
        )

    def activity(self, **kw) -> dict:
        body = {"type": "note", "description": "Spoke to them", "occurred_at": f"{TODAY}T10:00:00", **kw}
        return self._post("/api/activities", body)


@pytest.fixture
def make(client) -> Builders:
    return Builders(client)


STAMP = "2026-01-01T09:00:00"


def insert_org(conn, id: int, name: str = "Org") -> None:
    conn.execute(insert(organizations).values(id=id, name=name, created_at=STAMP, updated_at=STAMP))


def insert_contact(conn, id: int, organization_id: int | None, status: str = "lead", name: str | None = None) -> None:
    conn.execute(
        insert(contacts).values(
            id=id,
            name=name or f"Contact {id}",
            organization_id=organization_id,
            status=status,
            created_at=STAMP,
            updated_at=STAMP,
        )
    )


def insert_deal(
    conn,
    id: int,
    stage: str,
    value_cents: int,
    probability: int,
    close_date: str | None,
    position: int = 0,
    organization_id: int = 1,
    main_contact_id: int | None = None,
    created_at: str = STAMP,
    history: list[tuple[str | None, str, str]] | None = None,
) -> None:
    conn.execute(
        insert(deals).values(
            id=id,
            name=f"Deal {id}",
            organization_id=organization_id,
            main_contact_id=main_contact_id,
            stage=stage,
            value_cents=value_cents,
            probability=probability,
            close_date=close_date,
            position=position,
            created_at=created_at,
            updated_at=created_at,
        )
    )
    for from_stage, to_stage, at in history or [(None, stage, created_at)]:
        conn.execute(insert(stage_changes).values(deal_id=id, from_stage=from_stage, to_stage=to_stage, changed_at=at))


def insert_activity(
    conn, contact_id=None, deal_id=None, occurred_at=f"{TODAY}T09:00:00", follow_up_date=None, done=False
):
    conn.execute(
        insert(activities).values(
            type="note",
            contact_id=contact_id,
            deal_id=deal_id,
            description="Note",
            occurred_at=occurred_at,
            follow_up_date=follow_up_date,
            done=done,
            created_at=occurred_at,
            updated_at=occurred_at,
        )
    )


def path(*stages_and_dates: tuple[str, str]) -> list[tuple[str | None, str, str]]:
    """[(stage, date), ...] to stage change rows, the first being 'Added at'."""
    rows = []
    previous = None
    for stage, day in stages_and_dates:
        rows.append((previous, stage, f"{day}T10:00:00"))
        previous = stage
    return rows


@pytest.fixture
def known(engine):
    """A dataset with known answers for every dashboard figure (see test_dashboard.py)."""
    with engine.begin() as conn:
        insert_org(conn, 1, "Known Org")
        insert_contact(conn, 1, 1, "customer")
        insert_deal(
            conn,
            1,
            "new",
            1_000_000,
            10,
            "2027-01-15",
            created_at="2026-11-01T10:00:00",
            history=path(("new", "2026-11-01")),
        )
        insert_deal(
            conn,
            2,
            "qualified",
            2_000_000,
            25,
            "2026-12-01",
            created_at="2026-10-01T10:00:00",
            history=path(("new", "2026-10-01"), ("qualified", "2026-10-10")),
        )
        insert_deal(
            conn,
            3,
            "proposal",
            4_000_000,
            50,
            "2027-02-01",
            created_at="2026-09-01T10:00:00",
            history=path(("new", "2026-09-01"), ("qualified", "2026-09-10"), ("proposal", "2026-09-20")),
        )
        insert_deal(
            conn,
            4,
            "negotiation",
            8_000_000,
            75,
            "2027-01-20",
            created_at="2026-08-01T10:00:00",
            history=path(
                ("new", "2026-08-01"),
                ("qualified", "2026-08-10"),
                ("proposal", "2026-08-20"),
                ("negotiation", "2026-09-01"),
            ),
        )
        insert_deal(
            conn,
            5,
            "qualified",
            3_000_000,
            25,
            "2027-03-01",
            position=1,
            created_at="2026-07-01T10:00:00",
            history=path(
                ("new", "2026-07-01"),
                ("qualified", "2026-07-10"),
                ("proposal", "2026-07-20"),
                ("qualified", "2026-08-01"),
            ),
        )
        insert_deal(
            conn,
            6,
            "won",
            5_000_000,
            100,
            "2026-12-03",
            main_contact_id=1,
            created_at="2026-06-01T10:00:00",
            history=path(
                ("new", "2026-06-01"),
                ("qualified", "2026-06-10"),
                ("proposal", "2026-07-01"),
                ("negotiation", "2026-08-01"),
                ("won", "2026-12-03"),
            ),
        )
        insert_deal(
            conn,
            7,
            "won",
            6_000_000,
            100,
            "2026-11-15",
            position=1,
            created_at="2026-05-01T10:00:00",
            history=path(
                ("qualified", "2026-05-01"),
                ("proposal", "2026-06-01"),
                ("negotiation", "2026-07-01"),
                ("won", "2026-11-15"),
            ),
        )
        # Created 13 months ago: in the months chart but not the funnel.
        insert_deal(
            conn,
            8,
            "won",
            7_000_000,
            100,
            "2026-03-10",
            position=2,
            created_at="2025-10-15T10:00:00",
            history=path(("new", "2025-10-15"), ("won", "2026-03-10")),
        )
        insert_deal(
            conn,
            9,
            "lost",
            2_500_000,
            0,
            "2026-11-20",
            created_at="2026-04-01T10:00:00",
            history=path(
                ("new", "2026-04-01"), ("qualified", "2026-04-10"), ("proposal", "2026-05-01"), ("lost", "2026-11-20")
            ),
        )
        # Won with no close date: in the funnel, not in the months or won this month.
        insert_deal(
            conn,
            10,
            "won",
            999_900,
            100,
            None,
            position=3,
            created_at="2026-06-01T10:00:00",
            history=path(("new", "2026-06-01"), ("won", "2026-06-05")),
        )
        insert_deal(
            conn,
            11,
            "lost",
            500_000,
            0,
            "2026-02-05",
            position=1,
            created_at="2026-01-10T10:00:00",
            history=path(("new", "2026-01-10"), ("lost", "2026-02-05")),
        )

        insert_activity(conn, contact_id=1, occurred_at="2026-11-20T10:00:00", follow_up_date="2026-12-01")  # 1 overdue
        insert_activity(conn, contact_id=1, occurred_at="2026-12-01T10:00:00", follow_up_date="2026-12-08")  # 2 overdue
        insert_activity(
            conn, contact_id=1, occurred_at="2026-12-02T10:00:00", follow_up_date="2026-12-16"
        )  # 3 upcoming
        insert_activity(
            conn, contact_id=1, deal_id=6, occurred_at="2026-12-03T10:00:00", follow_up_date="2026-12-09"
        )  # 4 upcoming
        insert_activity(conn, contact_id=1, occurred_at="2026-12-04T10:00:00", follow_up_date="2026-12-17")  # 5 later
        insert_activity(
            conn, contact_id=1, occurred_at="2026-11-01T10:00:00", follow_up_date="2026-12-05", done=True
        )  # 6
        insert_activity(conn, contact_id=1, occurred_at="2026-12-09T09:00:00")  # 7
