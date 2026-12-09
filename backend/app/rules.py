"""Pure business rules (plan 2.3.3). No database access."""

from datetime import date, timedelta

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")
FUNNEL_STAGES = ("new", "qualified", "proposal", "negotiation", "won")
STAGE_LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
USUAL_PROBABILITY = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}
CONTACT_STATUSES = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email")
MAX_VALUE_CENTS = 100_000_000_000

BOARD_DAYS_BACK = 90
BOARD_DAYS_AHEAD = 365
UPCOMING_DAYS = 7


def _iso(d: date | str) -> str:
    return d if isinstance(d, str) else d.isoformat()


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def usual_probability(stage: str) -> int:
    return USUAL_PROBABILITY[stage]


def expected_cents(value_cents: int, probability: int) -> int:
    """Value times probability, in whole cents, rounded half up."""
    return (value_cents * probability + 50) // 100


def is_late(stage: str, close_date: str | None, today: date | str) -> bool:
    return is_open(stage) and close_date is not None and close_date < _iso(today)


def is_overdue(follow_up_date: str | None, done: bool, today: date | str) -> bool:
    return follow_up_date is not None and not done and follow_up_date < _iso(today)


def is_upcoming(follow_up_date: str | None, done: bool, today: date | str) -> bool:
    if follow_up_date is None or done:
        return False
    t = date.fromisoformat(_iso(today))
    return t.isoformat() <= follow_up_date <= (t + timedelta(days=UPCOMING_DAYS)).isoformat()


def board_window(today: date) -> tuple[str, str]:
    return (
        (today - timedelta(days=BOARD_DAYS_BACK)).isoformat(),
        (today + timedelta(days=BOARD_DAYS_AHEAD)).isoformat(),
    )


def on_board(stage: str, close_date: str | None, today: date) -> bool:
    """Open deals always show. Won and lost show when closed in the board's window."""
    if is_open(stage):
        return True
    if close_date is None:
        return False
    start, end = board_window(today)
    return start <= close_date <= end


def last_12_months(today: date) -> list[str]:
    """The 12 calendar months ending with this one, oldest first, as 'YYYY-MM'."""
    months = []
    y, m = today.year, today.month
    for _ in range(12):
        months.append(f"{y:04d}-{m:02d}")
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    return list(reversed(months))


def last_12_months_start(today: date) -> date:
    return date.fromisoformat(last_12_months(today)[0] + "-01")


def furthest_stage(to_stages: list[str], current_stage: str) -> str:
    """Highest stage reached, new to won, ignoring lost."""
    reached = [s for s in to_stages if s != "lost"]
    if not reached:
        return "new" if current_stage == "lost" else current_stage
    return max(reached, key=FUNNEL_STAGES.index)


def whole_percent(part: int, whole: int) -> int | None:
    """part as a whole percent of whole, rounded half up. None when whole is 0."""
    if whole == 0:
        return None
    return (200 * part + whole) // (2 * whole)
