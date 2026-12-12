"""R1.6: today and now in the team's time zone."""

from datetime import UTC, date, datetime

import pytest

from backend.app import clock

JUST_PAST_MIDNIGHT_UTC = datetime(2026, 12, 10, 0, 30, tzinfo=UTC)


@pytest.fixture(autouse=True)
def real_clock(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_TODAY")
    monkeypatch.setattr(clock, "_utc_now", lambda: JUST_PAST_MIDNIGHT_UTC)


def test_los_angeles_is_still_the_day_before(monkeypatch):
    monkeypatch.setenv("TEAM_TIMEZONE", "America/Los_Angeles")
    assert clock.today() == date(2026, 12, 9)
    assert clock.now_str() == "2026-12-09T16:30:00"


def test_auckland_is_already_the_next_day(monkeypatch):
    monkeypatch.setenv("TEAM_TIMEZONE", "Pacific/Auckland")
    assert clock.today() == date(2026, 12, 10)
    assert clock.now_str() == "2026-12-10T13:30:00"


def test_accountable_today_still_wins(monkeypatch):
    monkeypatch.setenv("TEAM_TIMEZONE", "Pacific/Auckland")
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2026-01-02")
    assert clock.today() == date(2026, 1, 2)
