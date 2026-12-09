"""GET /pipeline (plan 2.6)."""

from fastapi import APIRouter, Depends
from sqlalchemy.engine import Connection

from .. import clock, queries, rules
from ..db import deals, get_conn

router = APIRouter(prefix="/pipeline", tags=["pipeline"])


@router.get("")
def get_pipeline(conn: Connection = Depends(get_conn)) -> dict:
    today = clock.today()
    rows = queries.deal_rows(conn, today, order_by=[deals.c.position, deals.c.id])
    columns = []
    for stage in rules.STAGES:
        in_stage = [r for r in rows if r["stage"] == stage]
        cards = [r for r in in_stage if rules.on_board(stage, r["close_date"], today)]
        columns.append(
            {
                "stage": stage,
                "count": len(cards),
                "value_cents": sum(c["value_cents"] for c in cards),
                "expected_cents": sum(c["expected_cents"] for c in cards),
                "cards": cards,
                "hidden_count": len(in_stage) - len(cards),
            }
        )
    open_rows = [r for r in rows if rules.is_open(r["stage"])]
    return {
        "open_value_cents": sum(r["value_cents"] for r in open_rows),
        "open_expected_cents": sum(r["expected_cents"] for r in open_rows),
        "open_count": len(open_rows),
        "columns": columns,
    }
