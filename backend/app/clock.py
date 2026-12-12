"""Today and now in the team's time zone (R1.6). ACCOUNTABLE_TODAY fixes the date, for tests only."""

import os
from datetime import UTC, date, datetime, time
from functools import cache
from zoneinfo import ZoneInfo


@cache
def _zone(name: str) -> ZoneInfo:
    return ZoneInfo(name)


def _utc_now() -> datetime:
    return datetime.now(UTC)


def use_zone(name: str) -> None:
    """Called once at start with the checked setting, which may have come from `.env`."""
    os.environ["TEAM_TIMEZONE"] = name


def _team_now() -> datetime:
    return _utc_now().astimezone(_zone(os.environ.get("TEAM_TIMEZONE") or "UTC"))


def today() -> date:
    fixed = os.environ.get("ACCOUNTABLE_TODAY")
    if fixed:
        return date.fromisoformat(fixed)
    return _team_now().date()


def now() -> datetime:
    if os.environ.get("ACCOUNTABLE_TODAY"):
        return datetime.combine(today(), time(12, 0))
    return _team_now().replace(microsecond=0, tzinfo=None)


def now_str() -> str:
    return now().isoformat(timespec="seconds")
