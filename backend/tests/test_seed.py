"""Plan 2.4: the sample data."""

from collections import Counter
from datetime import date
from itertools import pairwise

from fastapi.testclient import TestClient
from sqlalchemy import select

from backend.app import seed
from backend.app.db import activities, contacts, deals, make_engine, organizations, stage_changes
from backend.app.main import create_app
from backend.app.migrations import migrate
from backend.app.rules import is_late, is_overdue, is_upcoming, last_12_months

from . import tokens

TODAY = date(2026, 12, 9)


def rows(engine, table):
    with engine.connect() as conn:
        return [dict(r) for r in conn.execute(select(table).order_by(table.c.id)).mappings()]


def snapshot(engine):
    return {t.name: rows(engine, t) for t in (organizations, contacts, deals, stage_changes, activities)}


def seeded(tmp_path, today=TODAY, name="seed.db"):
    engine = make_engine(tmp_path / name)
    seed.reset(engine, today)
    return engine


def test_counts(tmp_path):
    engine = seeded(tmp_path)
    data = snapshot(engine)
    assert len(data["organizations"]) == 25
    assert Counter(o["industry"] for o in data["organizations"]) == {
        "Financial services": 4,
        "Healthcare": 4,
        "Retail": 4,
        "Manufacturing": 4,
        "Logistics": 3,
        "Education": 3,
        "Professional services": 3,
    }
    people = data["contacts"]
    assert len(people) == 80
    assert Counter(c["status"] for c in people) == {"lead": 30, "qualified": 20, "customer": 30}
    assert sum(1 for c in people if c["organization_id"] is None) == 4
    per_org = Counter(c["organization_id"] for c in people if c["organization_id"])
    assert set(per_org) == {o["id"] for o in data["organizations"]}
    assert all(2 <= n <= 5 for n in per_org.values())

    all_deals = data["deals"]
    stages = Counter(d["stage"] for d in all_deals)
    assert stages == {"won": 40, "lost": 15, "new": 7, "qualified": 6, "proposal": 7, "negotiation": 5}
    assert sum(1 for d in all_deals if is_late(d["stage"], d["close_date"], TODAY)) == 4
    assert all(5_000_00 <= d["value_cents"] <= 250_000_00 and d["value_cents"] % 100_00 == 0 for d in all_deals)

    acts = data["activities"]
    assert 230 <= len(acts) <= 290
    assert sum(1 for a in acts if is_overdue(a["follow_up_date"], a["done"], TODAY)) == 5
    upcoming = [a for a in acts if is_upcoming(a["follow_up_date"], a["done"], TODAY)]
    assert len(upcoming) == 6 and any(a["follow_up_date"] == TODAY.isoformat() for a in upcoming)
    later = [a for a in acts if a["follow_up_date"] and not a["done"] and a["follow_up_date"] > "2026-12-16"]
    assert len(later) == 4
    assert sum(1 for a in acts if a["done"]) == 12
    assert all(a["follow_up_date"] < TODAY.isoformat() for a in acts if a["done"])
    assert all("08:30:00" <= a["occurred_at"][11:] <= "18:00:00" for a in acts)
    contact_only = [a for a in acts if a["deal_id"] is None]
    assert 35 <= len(contact_only) <= 45


def test_invariants(tmp_path):
    data = snapshot(seeded(tmp_path))
    people = {c["id"]: c for c in data["contacts"]}
    for d in data["deals"]:
        if d["main_contact_id"] is not None:
            assert people[d["main_contact_id"]]["organization_id"] == d["organization_id"]
        if d["stage"] == "won":
            assert people[d["main_contact_id"]]["status"] == "customer"
    assert sum(1 for d in data["deals"] if d["main_contact_id"] is None) == 2
    open_with_lead = [
        d
        for d in data["deals"]
        if d["stage"] in ("new", "qualified", "proposal", "negotiation")
        and d["main_contact_id"]
        and people[d["main_contact_id"]]["status"] == "lead"
    ]
    assert len(open_with_lead) >= 3
    for stage in ("new", "won"):
        column = sorted((d for d in data["deals"] if d["stage"] == stage), key=lambda d: d["position"])
        assert [d["position"] for d in column] == list(range(len(column)))
        dates = [d["close_date"] for d in column]
        assert dates == sorted(dates, reverse=(stage == "won"))


def test_wins_every_month_and_revenue_grows(tmp_path):
    data = snapshot(seeded(tmp_path))
    won = [d for d in data["deals"] if d["stage"] == "won"]
    months = last_12_months(TODAY)
    by_month = {m: sum(d["value_cents"] for d in won if d["close_date"][:7] == m) for m in months}
    assert all(by_month[m] > 0 for m in months)
    assert sum(by_month[m] for m in months[-3:]) > sum(by_month[m] for m in months[:3])
    assert all(d["close_date"] <= TODAY.isoformat() for d in won)


def test_stage_history(tmp_path):
    data = snapshot(seeded(tmp_path))
    history: dict[int, list[dict]] = {}
    for change in sorted(data["stage_changes"], key=lambda c: (c["changed_at"], c["id"])):
        history.setdefault(change["deal_id"], []).append(change)
    lost_from = set()
    moved_back = 0
    order = ["new", "qualified", "proposal", "negotiation", "won"]
    for d in data["deals"]:
        changes = history[d["id"]]
        assert changes[0]["from_stage"] is None and changes[0]["to_stage"] in ("new", "qualified")
        assert changes[0]["changed_at"] == d["created_at"]
        assert changes[-1]["to_stage"] == d["stage"]
        for before, after in pairwise(changes):
            assert after["from_stage"] == before["to_stage"]
        if d["stage"] in ("won", "lost"):
            assert changes[-1]["changed_at"][:10] == d["close_date"]
            assert "09:00:00" <= changes[-1]["changed_at"][11:] <= "17:30:00"
        else:
            assert changes[-1]["changed_at"][:10] < TODAY.isoformat()
        if d["stage"] == "lost":
            lost_from.add(changes[-1]["from_stage"])
        if any(
            order.index(c["to_stage"]) < order.index(c["from_stage"]) for c in changes[1:] if c["to_stage"] != "lost"
        ):
            moved_back += 1
            assert d["stage"] in ("new", "qualified", "proposal", "negotiation")
    assert lost_from == {"new", "qualified", "proposal", "negotiation"}
    assert moved_back == 2


def test_same_today_gives_identical_rows(tmp_path):
    engine = seeded(tmp_path)
    first = snapshot(engine)
    seed.reset(engine, TODAY)
    assert snapshot(engine) == first
    assert snapshot(seeded(tmp_path, name="other.db")) == first


def test_another_today_shifts_dates(tmp_path):
    a = snapshot(seeded(tmp_path))
    b = snapshot(seeded(tmp_path, date(2027, 3, 15), name="later.db"))
    assert [d["close_date"] for d in a["deals"]] != [d["close_date"] for d in b["deals"]]
    assert len(b["deals"]) == 80


def test_today_on_the_1st(tmp_path):
    first = date(2027, 2, 1)
    data = snapshot(seeded(tmp_path, first))
    this_month = [d for d in data["deals"] if d["stage"] == "won" and d["close_date"][:7] == "2027-02"]
    assert len(this_month) == 5 and all(d["close_date"] == "2027-02-01" for d in this_month)
    assert sum(1 for a in data["activities"] if is_overdue(a["follow_up_date"], a["done"], first)) == 5


def test_reset_with_another_connection_open(tmp_path):
    engine = seeded(tmp_path)
    other = make_engine(tmp_path / "seed.db")
    with other.connect() as conn:
        conn.execute(select(deals).limit(1)).all()  # an open read transaction, as the app would hold
        with engine.begin() as writer:
            writer.execute(activities.delete().where(activities.c.id <= 10))
        seed.reset(engine, TODAY)
        assert len(rows(engine, deals)) == 80
        assert len(rows(engine, activities)) == len(seed.build(TODAY)["activities"])
    other.dispose()


def started(path, settings):
    app = create_app(path, settings)
    tokens.use_test_keys(app)
    return app, TestClient(app, headers=tokens.bearer())


def test_new_file_is_seeded_on_start(tmp_path, settings):
    app, client = started(tmp_path / "fresh" / "app.db", settings)
    assert len(client.get("/api/deals").json()) == 80
    app.state.engine.dispose()


def test_empty_file_is_seeded_on_start(tmp_path, settings):
    path = tmp_path / "empty.db"
    path.touch()
    app, client = started(path, settings)
    assert len(client.get("/api/deals").json()) == 80
    app.state.engine.dispose()


def test_database_with_tables_is_left_alone(tmp_path, settings):
    path = tmp_path / "existing.db"
    engine = make_engine(path)
    migrate(engine)
    engine.dispose()
    app, client = started(path, settings)
    assert client.get("/api/deals").json() == []
    app.state.engine.dispose()


def test_large_size(tmp_path):
    engine = make_engine(tmp_path / "large.db")
    result = seed.reset(engine, TODAY, size="large")
    assert (result["organizations"], result["contacts"], result["deals"], result["activities"]) == (100, 300, 200, 1000)


def test_sample_records_have_nobody_as_who_added_them(tmp_path):
    engine = seeded(tmp_path)
    data = snapshot(engine)
    for table in ("organizations", "contacts", "deals", "activities"):
        assert all(row["created_by"] is None and row["updated_by"] is None for row in data[table])


def test_seed_ignores_database_url(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://someone:secret@db.invalid/postgres")
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "local.db"))
    seed.main([])
    assert (tmp_path / "local.db").exists()


def test_id_sequences_are_moved_only_on_postgres(tmp_path, monkeypatch):
    moved = []
    monkeypatch.setattr(seed, "_move_id_sequences", lambda conn: moved.append(conn.dialect.name))
    seeded(tmp_path)
    assert moved == []
