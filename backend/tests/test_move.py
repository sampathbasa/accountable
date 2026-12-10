"""Plan 2.3.6 and 2.3.7: POST /deals/{id}/move, against testdata/move-cases.json."""

import pytest
from sqlalchemy import select

from backend.app.db import deals, stage_changes
from backend.app.rules import STAGES

from .conftest import insert_deal, insert_org, load_cases

CASES = load_cases("move-cases.json")


def load_board(engine, before):
    """Shown then hidden deals per stage, as positions 0, 1, 2 ..."""
    with engine.begin() as conn:
        insert_org(conn, 1)
        for stage in STAGES:
            column = before["shown"].get(stage, []) + before["hidden"].get(stage, [])
            for position, d in enumerate(column):
                insert_deal(conn, d["id"], stage, d["value_cents"], d["probability"], d["close_date"], position)


def column_ids(engine, stage):
    with engine.connect() as conn:
        return list(conn.execute(select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position)).scalars())


def positions(engine, stage):
    with engine.connect() as conn:
        return list(
            conn.execute(select(deals.c.position).where(deals.c.stage == stage).order_by(deals.c.position)).scalars()
        )


@pytest.mark.parametrize("case", CASES, ids=[c["name"] for c in CASES])
def test_move_case(client, engine, monkeypatch, case):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", case["today"])
    load_board(engine, case["before"])
    move = case["move"]

    r = client.post(f"/api/deals/{move['deal_id']}/move", json={"stage": move["stage"], "index": move["index"]})
    assert r.status_code == 200, r.text

    for stage in STAGES:
        expected = case["after"]["shown"].get(stage, []) + case["after"]["hidden"].get(stage, [])
        if stage not in case["after"]["shown"] and stage not in case["after"]["hidden"]:
            expected = [
                d["id"] for d in case["before"]["shown"].get(stage, []) + case["before"]["hidden"].get(stage, [])
            ]
        assert column_ids(engine, stage) == expected, stage
        assert positions(engine, stage) == list(range(len(expected))), stage

    deal = r.json()
    assert deal["stage"] == move["stage"]
    assert deal["probability"] == case["deal_after"]["probability"]
    assert deal["close_date"] == case["deal_after"]["close_date"]

    board = client.get("/api/pipeline").json()
    totals = case["totals_after"]
    assert board["open_value_cents"] == totals["open_value_cents"]
    assert board["open_expected_cents"] == totals["open_expected_cents"]
    assert board["open_count"] == totals["open_count"]
    for col in board["columns"]:
        assert [col["count"], col["value_cents"], col["expected_cents"], col["hidden_count"]] == totals["columns"][
            col["stage"]
        ], col["stage"]
        shown = case["after"]["shown"].get(col["stage"])
        if shown is not None:
            assert [c["id"] for c in col["cards"]] == shown


def stage_change_count(engine):
    with engine.connect() as conn:
        return len(conn.execute(select(stage_changes)).all())


def test_within_column_writes_no_stage_change_and_keeps_probability(client, engine):
    load_board(engine, CASES[3]["before"])
    before = stage_change_count(engine)
    r = client.post("/api/deals/4/move", json={"stage": "negotiation", "index": 0})
    assert r.json()["probability"] == 60
    assert stage_change_count(engine) == before


def test_between_columns_writes_a_stage_change(client, engine):
    load_board(engine, CASES[0]["before"])
    before = stage_change_count(engine)
    client.post("/api/deals/1/move", json={"stage": "negotiation", "index": 1})
    assert stage_change_count(engine) == before + 1


@pytest.mark.parametrize(
    "body, field, message",
    [
        ({"stage": "negotiation", "index": -1}, "index", "Choose a place in the column"),
        ({"stage": "closed", "index": 0}, "stage", "Choose a stage"),
        ({"stage": "negotiation"}, "index", "Choose a place in the column"),
    ],
)
def test_bad_move_refused(client, engine, body, field, message):
    load_board(engine, CASES[0]["before"])
    r = client.post("/api/deals/1/move", json=body)
    assert r.status_code == 422
    assert r.json() == {"errors": {field: message}}


def test_same_stage_and_place_writes_nothing(client, engine):
    load_board(engine, CASES[0]["before"])
    with engine.connect() as conn:
        before = [tuple(r) for r in conn.execute(select(deals).order_by(deals.c.id))]
    changes_before = stage_change_count(engine)
    r = client.post("/api/deals/2/move", json={"stage": "negotiation", "index": 0})
    assert r.status_code == 200
    with engine.connect() as conn:
        assert [tuple(r) for r in conn.execute(select(deals).order_by(deals.c.id))] == before
    assert stage_change_count(engine) == changes_before


def test_move_unknown_deal_gives_404(client):
    assert client.post("/api/deals/5/move", json={"stage": "new", "index": 0}).status_code == 404


def test_move_into_won_offers_customer(client, make):
    org = make.org()
    lead = make.contact(organization_id=org["id"])
    deal = make.deal(org["id"], main_contact_id=lead["id"], stage="negotiation")
    r = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won", "index": 0})
    assert r.json()["offer_customer"]["id"] == lead["id"]
