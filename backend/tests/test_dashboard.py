"""Plan 2.7: GET /dashboard, against the known dataset in conftest.py."""

from .conftest import insert_deal

D = 100  # cents per dollar, to keep the figures readable


def dashboard(client):
    r = client.get("/api/dashboard")
    assert r.status_code == 200
    return r.json()


def test_headline_figures(client, known):
    d = dashboard(client)
    assert d["today"] == "2026-12-09"
    assert d["open"] == {"value_cents": 180_000 * D, "expected_cents": 93_500 * D, "count": 5}
    assert d["won_month"] == {"value_cents": 50_000 * D, "count": 1}
    assert d["follow_ups_due"] == {"overdue": 2, "upcoming": 2}


def test_months(client, known):
    months = dashboard(client)["months"]
    assert [m["month"] for m in months] == [f"2026-{m:02d}" for m in range(1, 13)]
    by_month = {m["month"]: (m["won_value_cents"], m["won_count"], m["lost_count"]) for m in months}
    assert by_month["2026-12"] == (50_000 * D, 1, 0)
    assert by_month["2026-11"] == (60_000 * D, 1, 1)
    assert by_month["2026-03"] == (70_000 * D, 1, 0)
    assert by_month["2026-02"] == (0, 0, 1)
    assert by_month["2026-06"] == (0, 0, 0)  # the won deal with no close date isn't counted
    assert sum(v[1] for v in by_month.values()) == 3


def test_funnel(client, known):
    funnel = dashboard(client)["funnel"]
    assert funnel == [
        {"stage": "new", "value_cents": 329_999 * D, "count": 10, "carried_pct": None},
        {"stage": "qualified", "value_cents": 314_999 * D, "count": 8, "carried_pct": 95},
        {"stage": "proposal", "value_cents": 294_999 * D, "count": 7, "carried_pct": 94},
        {"stage": "negotiation", "value_cents": 199_999 * D, "count": 4, "carried_pct": 68},
        {"stage": "won", "value_cents": 119_999 * D, "count": 3, "carried_pct": 60},
    ]


def test_funnel_carried_pct_null_when_stage_before_is_zero(client, engine):
    with engine.begin() as conn:
        from .conftest import insert_org

        insert_org(conn, 1)
    funnel = dashboard(client)["funnel"]
    assert [f["carried_pct"] for f in funnel] == [None, None, None, None, None]


def test_ribbon(client, known):
    assert dashboard(client)["ribbon"] == [
        {"stage": "new", "value_cents": 10_000 * D, "count": 1, "expected_cents": 1_000 * D},
        {"stage": "qualified", "value_cents": 50_000 * D, "count": 2, "expected_cents": 12_500 * D},
        {"stage": "proposal", "value_cents": 40_000 * D, "count": 1, "expected_cents": 20_000 * D},
        {"stage": "negotiation", "value_cents": 80_000 * D, "count": 1, "expected_cents": 60_000 * D},
    ]


def test_follow_ups_order(client, known):
    follow_ups = dashboard(client)["follow_ups"]
    assert [(a["id"], a["follow_up_date"], a["overdue"]) for a in follow_ups] == [
        (1, "2026-12-01", True),
        (2, "2026-12-08", True),
        (4, "2026-12-09", False),
        (3, "2026-12-16", False),
    ]
    assert follow_ups[2]["deal_name"] == "Deal 6" and follow_ups[2]["contact_name"] == "Contact 1"


def test_recent(client, known):
    recent = dashboard(client)["recent"]
    assert len(recent) == 10
    ats = [item["at"] for item in recent]
    assert ats == sorted(ats, reverse=True)
    assert {item["kind"] for item in recent} == {"activity", "stage_change"}
    assert recent[0]["kind"] == "activity" and recent[0]["at"] == "2026-12-09T09:00:00"
    assert recent[1]["kind"] == "activity" and recent[1]["at"] == "2026-12-04T10:00:00"
    # 3 Dec 10:00 has both: the stage change comes before the activity.
    assert recent[2]["kind"] == "stage_change" and recent[2]["stage_change"]["deal_name"] == "Deal 6"
    assert recent[3]["kind"] == "activity" and recent[3]["at"] == recent[2]["at"]


def test_moving_a_deal_to_won(client, known):
    before = dashboard(client)
    client.post("/api/deals/4/move", json={"stage": "won", "index": 0})
    after = dashboard(client)
    assert after["won_month"] == {"value_cents": before["won_month"]["value_cents"] + 80_000 * D, "count": 2}
    assert after["open"]["value_cents"] == before["open"]["value_cents"] - 80_000 * D
    assert after["open"]["count"] == 4


def test_on_1_january(client, known, monkeypatch, engine):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2027-01-01")
    with engine.begin() as conn:
        insert_deal(conn, 50, "won", 1_234 * D, 100, "2027-01-01", position=9, created_at="2026-12-20T10:00:00")
    d = dashboard(client)
    months = [m["month"] for m in d["months"]]
    assert months[0] == "2026-02" and months[-1] == "2027-01"
    assert d["months"][-1]["won_count"] == 1
    assert d["months"][-2]["won_value_cents"] == 50_000 * D  # December
    assert d["won_month"] == {"value_cents": 1_234 * D, "count": 1}
    # Both lost deals (November and 5 February) are still inside February to January.
    assert sum(m["lost_count"] for m in d["months"]) == 2


def test_on_31_december(client, known, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2026-12-31")
    d = dashboard(client)
    assert [m["month"] for m in d["months"]][::11] == ["2026-01", "2026-12"]
    assert d["won_month"] == {"value_cents": 50_000 * D, "count": 1}
    assert d["follow_ups_due"]["overdue"] == 5  # every pending follow-up is now past
