"""GET /dashboard (plan 2.7)."""

from collections import defaultdict
from datetime import timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import and_, false, select
from sqlalchemy.engine import Connection

from .. import clock, queries, rules
from ..db import activities, get_conn, stage_changes

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

RECENT = 10


@router.get("")
def get_dashboard(conn: Connection = Depends(get_conn)) -> dict:
    today = clock.today()
    today_iso = today.isoformat()
    this_month = today_iso[:7]
    rows = queries.deal_rows(conn, today)
    open_rows = [r for r in rows if rules.is_open(r["stage"])]
    won_month = [r for r in rows if r["stage"] == "won" and (r["close_date"] or "")[:7] == this_month]

    # Months, by close date.
    month_keys = rules.last_12_months(today)
    months = {m: {"month": m, "won_value_cents": 0, "won_count": 0, "lost_count": 0} for m in month_keys}
    for r in rows:
        month = months.get((r["close_date"] or "")[:7]) if r["close_date"] and r["close_date"] <= today_iso else None
        if month is None:
            continue
        if r["stage"] == "won":
            month["won_value_cents"] += r["value_cents"]
            month["won_count"] += 1
        elif r["stage"] == "lost":
            month["lost_count"] += 1

    # Funnel: deals created in the last 12 months, counted up to their furthest stage.
    start = rules.last_12_months_start(today).isoformat()
    reached = defaultdict(list)
    for deal_id, to_stage in conn.execute(select(stage_changes.c.deal_id, stage_changes.c.to_stage)).all():
        reached[deal_id].append(to_stage)
    funnel_totals = {s: [0, 0] for s in rules.FUNNEL_STAGES}
    for r in rows:
        if not (start <= r["created_at"][:10] <= today_iso):
            continue
        furthest = rules.FUNNEL_STAGES.index(rules.furthest_stage(reached[r["id"]], r["stage"]))
        for stage in rules.FUNNEL_STAGES[: furthest + 1]:
            funnel_totals[stage][0] += r["value_cents"]
            funnel_totals[stage][1] += 1
    funnel = []
    previous = None
    for stage in rules.FUNNEL_STAGES:
        value, count = funnel_totals[stage]
        funnel.append(
            {
                "stage": stage,
                "value_cents": value,
                "count": count,
                "carried_pct": None if previous is None else rules.whole_percent(value, previous),
            }
        )
        previous = value

    # Follow-ups: overdue oldest first, then upcoming soonest first. Dates sort that way.
    week_end = (today + timedelta(days=rules.UPCOMING_DAYS)).isoformat()
    follow_ups = queries.activity_list(
        conn,
        today,
        and_(
            activities.c.follow_up_date.is_not(None),
            activities.c.done == false(),
            activities.c.follow_up_date <= week_end,
        ),
        order_by=[activities.c.follow_up_date, activities.c.id],
    )
    overdue = sum(1 for a in follow_ups if a["overdue"])

    recent_activities = queries.activity_list(
        conn, today, order_by=[activities.c.occurred_at.desc(), activities.c.id.desc()], limit=RECENT
    )
    recent_changes = queries.stage_change_list(
        conn, order_by=[stage_changes.c.changed_at.desc(), stage_changes.c.id.desc()], limit=RECENT
    )

    return {
        "today": today_iso,
        "open": {
            "value_cents": sum(r["value_cents"] for r in open_rows),
            "expected_cents": sum(r["expected_cents"] for r in open_rows),
            "count": len(open_rows),
        },
        "won_month": {"value_cents": sum(r["value_cents"] for r in won_month), "count": len(won_month)},
        "follow_ups_due": {"overdue": overdue, "upcoming": len(follow_ups) - overdue},
        "ribbon": [
            {
                "stage": stage,
                "value_cents": sum(r["value_cents"] for r in open_rows if r["stage"] == stage),
                "count": sum(1 for r in open_rows if r["stage"] == stage),
                "expected_cents": sum(r["expected_cents"] for r in open_rows if r["stage"] == stage),
            }
            for stage in rules.OPEN_STAGES
        ],
        "months": [months[m] for m in month_keys],
        "funnel": funnel,
        "follow_ups": follow_ups,
        "recent": queries.timeline(recent_activities, recent_changes)[:RECENT],
    }
