"""Plan 2.6: GET /pipeline."""

from .conftest import insert_deal, insert_org


def test_columns_cards_and_figures(client, known):
    board = client.get("/api/pipeline").json()
    assert [c["stage"] for c in board["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    by_stage = {c["stage"]: c for c in board["columns"]}
    assert [c["id"] for c in by_stage["qualified"]["cards"]] == [2, 5]
    assert by_stage["qualified"]["count"] == 2
    assert by_stage["qualified"]["value_cents"] == 5_000_000
    assert by_stage["qualified"]["expected_cents"] == 1_250_000
    assert by_stage["qualified"]["cards"][0]["late"] is True
    # Board figures are open deals only.
    assert board["open_value_cents"] == 18_000_000
    assert board["open_expected_cents"] == 9_350_000
    assert board["open_count"] == 5


def test_won_and_lost_show_only_the_last_90_days(client, known):
    by_stage = {c["stage"]: c for c in client.get("/api/pipeline").json()["columns"]}
    won = by_stage["won"]
    # 6 (3 Dec) and 7 (15 Nov) show; 8 (March) and 10 (no close date) are hidden.
    assert [c["id"] for c in won["cards"]] == [6, 7]
    assert won["count"] == 2 and won["value_cents"] == 11_000_000 and won["hidden_count"] == 2
    lost = by_stage["lost"]
    assert [c["id"] for c in lost["cards"]] == [9] and lost["hidden_count"] == 1
    assert all(c["hidden_count"] == 0 for c in by_stage.values() if c["stage"] not in ("won", "lost"))


def test_window_edges(client, engine):
    with engine.begin() as conn:
        insert_org(conn, 1)
        insert_deal(conn, 1, "won", 100, 100, "2026-09-10", position=0)  # today - 90: shown
        insert_deal(conn, 2, "won", 100, 100, "2026-09-09", position=1)  # today - 91: hidden
        insert_deal(conn, 3, "won", 100, 100, "2027-12-09", position=2)  # today + 365: shown
        insert_deal(conn, 4, "won", 100, 100, "2027-12-10", position=3)  # today + 366: hidden
    won = client.get("/api/pipeline").json()["columns"][4]
    assert [c["id"] for c in won["cards"]] == [1, 3] and won["hidden_count"] == 2
