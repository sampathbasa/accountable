"""Today and now in local time. ACCOUNTABLE_TODAY fixes the date, for tests only."""

import os
from datetime import date, datetime, time


def today() -> date:
    fixed = os.environ.get("ACCOUNTABLE_TODAY")
    if fixed:
        return date.fromisoformat(fixed)
    return date.today()


def now() -> datetime:
    if os.environ.get("ACCOUNTABLE_TODAY"):
        return datetime.combine(today(), time(12, 0))
    return datetime.now().replace(microsecond=0)


def now_str() -> str:
    return now().isoformat(timespec="seconds")
