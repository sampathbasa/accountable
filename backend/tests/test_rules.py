"""Plan 2.3.3: the rules, against the shared cases in testdata/rule-cases.json."""

from datetime import date

import pytest

from backend.app import rules

from .conftest import load_cases

CASES = load_cases("rule-cases.json")
TODAY = date.fromisoformat(CASES["today"])


@pytest.mark.parametrize("case", CASES["late"], ids=lambda c: f"{c['stage']}-{c['close_date']}")
def test_late(case):
    assert rules.is_late(case["stage"], case["close_date"], TODAY) is case["expected"]


@pytest.mark.parametrize("case", CASES["overdue"], ids=lambda c: f"{c['follow_up_date']}-{c['done']}")
def test_overdue(case):
    assert rules.is_overdue(case["follow_up_date"], case["done"], TODAY) is case["expected"]


@pytest.mark.parametrize("case", CASES["upcoming"], ids=lambda c: f"{c['follow_up_date']}-{c['done']}")
def test_upcoming(case):
    assert rules.is_upcoming(case["follow_up_date"], case["done"], TODAY) is case["expected"]


@pytest.mark.parametrize("case", CASES["expected_cents"], ids=lambda c: f"{c['value_cents']}x{c['probability']}")
def test_expected_cents(case):
    assert rules.expected_cents(case["value_cents"], case["probability"]) == case["expected"]


def test_usual_probability_for_each_stage():
    assert {s: rules.usual_probability(s) for s in rules.STAGES} == {
        "new": 10,
        "qualified": 25,
        "proposal": 50,
        "negotiation": 75,
        "won": 100,
        "lost": 0,
    }


def test_open_stages():
    assert [s for s in rules.STAGES if rules.is_open(s)] == ["new", "qualified", "proposal", "negotiation"]


def test_furthest_stage_straight_path():
    assert rules.furthest_stage(["new", "qualified", "proposal"], "proposal") == "proposal"


def test_furthest_stage_after_moving_back():
    assert rules.furthest_stage(["new", "qualified", "proposal", "qualified"], "qualified") == "proposal"


def test_furthest_stage_lost_from_proposal():
    assert rules.furthest_stage(["new", "qualified", "proposal", "lost"], "lost") == "proposal"


def test_furthest_stage_added_at_qualified():
    assert rules.furthest_stage(["qualified"], "qualified") == "qualified"


def test_furthest_stage_without_history():
    assert rules.furthest_stage([], "negotiation") == "negotiation"
    assert rules.furthest_stage([], "lost") == "new"


def test_last_12_months_ends_with_this_month():
    months = rules.last_12_months(date(2026, 12, 9))
    assert months[0] == "2026-01" and months[-1] == "2026-12" and len(months) == 12
    assert rules.last_12_months(date(2027, 1, 1))[0] == "2026-02"


def test_board_window():
    today = date(2026, 12, 9)
    assert rules.on_board("won", "2026-09-10", today)
    assert not rules.on_board("won", "2026-09-09", today)
    assert not rules.on_board("lost", None, today)
    assert rules.on_board("new", None, today)
