"""Places deals in a column and renumbers columns (plan 2.3.6).

Each stage's deals have positions 0, 1, 2 ... with no gaps.
"""

from datetime import date

from sqlalchemy import select, update
from sqlalchemy.engine import Connection

from . import rules
from .db import deals


def _column(conn: Connection, stage: str, exclude: int | None = None) -> list[tuple[int, str | None]]:
    query = select(deals.c.id, deals.c.close_date).where(deals.c.stage == stage)
    if exclude is not None:
        query = query.where(deals.c.id != exclude)
    return [tuple(r) for r in conn.execute(query.order_by(deals.c.position, deals.c.id)).all()]


def column_ids(conn: Connection, stage: str) -> list[int]:
    return [deal_id for deal_id, _ in _column(conn, stage)]


def write_order(conn: Connection, ids: list[int]) -> None:
    current = dict(conn.execute(select(deals.c.id, deals.c.position).where(deals.c.id.in_(ids))).all())
    for position, deal_id in enumerate(ids):
        if current.get(deal_id) != position:
            conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def renumber(conn: Connection, stage: str) -> None:
    write_order(conn, column_ids(conn, stage))


def put_on_top(conn: Connection, deal_id: int, stage: str) -> None:
    """The deal goes to position 0 of its stage; the others move down one."""
    write_order(conn, [deal_id] + [i for i, _ in _column(conn, stage, exclude=deal_id)])


def move_order(column: list[tuple[int, str | None]], stage: str, deal_id: int, index: int, today: date) -> list[int]:
    """The column's new order. `column` excludes the moving deal, in position order.

    `index` counts the cards the board shows, so shown deals come first, then hidden ones.
    """
    shown = [i for i, close in column if rules.on_board(stage, close, today)]
    hidden = [i for i, close in column if not rules.on_board(stage, close, today)]
    at = min(index, len(shown))
    return shown[:at] + [deal_id] + shown[at:] + hidden


def place_for_move(conn: Connection, deal_id: int, stage: str, index: int, today: date) -> bool:
    """Puts the deal (already in `stage`) at `index` among the shown cards. Returns True if anything moved."""
    new_order = move_order(_column(conn, stage, exclude=deal_id), stage, deal_id, index, today)
    current = dict(conn.execute(select(deals.c.id, deals.c.position).where(deals.c.stage == stage)).all())
    if all(current.get(deal) == position for position, deal in enumerate(new_order)):
        return False
    write_order(conn, new_order)
    return True
