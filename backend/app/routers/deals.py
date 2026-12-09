from fastapi import APIRouter, Depends, Response
from sqlalchemy import insert, update
from sqlalchemy.engine import Connection

from .. import clock, deletes, positions, queries, rules
from ..db import activities, contacts, deals, get_conn, organizations, stage_changes
from ..schemas import MESSAGES, DealCreate, DealMove, DealUpdate, field_error

router = APIRouter(prefix="/deals", tags=["deals"])


def _check_links(conn: Connection, changes: dict) -> None:
    if "organization_id" in changes and not queries.exists(conn, organizations, changes["organization_id"]):
        field_error("organization_id", MESSAGES["deal"]["organization_id"][0])
    contact_id = changes.get("main_contact_id")
    if contact_id is not None and not queries.exists(conn, contacts, contact_id):
        field_error("main_contact_id", MESSAGES["deal"]["main_contact_id"][0])


def _write_stage_change(conn: Connection, deal_id: int, from_stage: str | None, to_stage: str) -> None:
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal_id, from_stage=from_stage, to_stage=to_stage, changed_at=clock.now_str()
        )
    )


def _stage_change_values(new_stage: str, probability: int | None = None) -> dict:
    """Rules 1 and 2 of a stage change: the usual probability unless one was sent with the
    change, and today as close date when closed."""
    if probability is None:
        probability = rules.usual_probability(new_stage)
    values = {"stage": new_stage, "probability": probability}
    if new_stage in rules.CLOSED_STAGES:
        values["close_date"] = clock.today().isoformat()
    return values


def _offer_customer(conn: Connection, deal_id: int, entered_won: bool) -> dict | None:
    """The main contact, when the deal has just been won and they aren't a customer yet."""
    if not entered_won:
        return None
    deal = queries.get_row(conn, deals, deal_id)
    if deal["main_contact_id"] is None:
        return None
    contact = queries.contact_plain(conn, deal["main_contact_id"])
    return None if contact["status"] == "customer" else contact


def _reply(conn: Connection, deal_id: int, entered_won: bool) -> dict:
    row = queries.deal_row(conn, deal_id, clock.today())
    row["offer_customer"] = _offer_customer(conn, deal_id, entered_won)
    return row


@router.get("")
def list_deals(conn: Connection = Depends(get_conn)) -> list[dict]:
    return queries.deal_rows(conn, clock.today())


@router.post("", status_code=201)
def add_deal(body: DealCreate, conn: Connection = Depends(get_conn)) -> dict:
    values = body.model_dump()
    _check_links(conn, values)
    if values["probability"] is None:
        values["probability"] = rules.usual_probability(values["stage"])
    if values["stage"] in rules.CLOSED_STAGES and values["close_date"] is None:
        values["close_date"] = clock.today().isoformat()
    now = clock.now_str()
    new_id = conn.execute(
        insert(deals).values(**values, position=0, created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    _write_stage_change(conn, new_id, None, values["stage"])
    positions.put_on_top(conn, new_id, values["stage"])
    reply = _reply(conn, new_id, entered_won=values["stage"] == "won")
    conn.commit()
    return reply


@router.get("/{deal_id}")
def get_deal(deal_id: int, conn: Connection = Depends(get_conn)) -> dict:
    today = clock.today()
    row = queries.deal_row(conn, deal_id, today)
    linked = queries.activity_list(conn, today, activities.c.deal_id == deal_id)
    changes = queries.stage_change_list(conn, stage_changes.c.deal_id == deal_id)
    row["timeline"] = queries.timeline(linked, changes)
    return row


@router.patch("/{deal_id}")
def edit_deal(deal_id: int, body: DealUpdate, conn: Connection = Depends(get_conn)) -> dict:
    deal = queries.get_row(conn, deals, deal_id)
    changes = body.patch()
    _check_links(conn, changes)
    old_stage = deal["stage"]
    new_stage = changes.pop("stage", old_stage)
    stage_changed = new_stage != old_stage
    if stage_changed:
        changes.update(_stage_change_values(new_stage, changes.get("probability")))
    if changes:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**changes, updated_at=clock.now_str()))
    if stage_changed:
        _write_stage_change(conn, deal_id, old_stage, new_stage)
        positions.put_on_top(conn, deal_id, new_stage)
        positions.renumber(conn, old_stage)
    reply = _reply(conn, deal_id, entered_won=stage_changed and new_stage == "won")
    conn.commit()
    return reply


@router.post("/{deal_id}/move")
def move_deal(deal_id: int, body: DealMove, conn: Connection = Depends(get_conn)) -> dict:
    deal = queries.get_row(conn, deals, deal_id)
    old_stage = deal["stage"]
    stage_changed = body.stage != old_stage
    today = clock.today()
    if stage_changed:
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(**_stage_change_values(body.stage), updated_at=clock.now_str())
        )
        _write_stage_change(conn, deal_id, old_stage, body.stage)
        positions.place_for_move(conn, deal_id, body.stage, body.index, today)
        positions.renumber(conn, old_stage)
        changed = True
    else:
        changed = positions.place_for_move(conn, deal_id, body.stage, body.index, today)
    reply = _reply(conn, deal_id, entered_won=stage_changed and body.stage == "won")
    if changed:
        conn.commit()
    return reply


@router.get("/{deal_id}/delete-check")
def check_delete(deal_id: int, conn: Connection = Depends(get_conn)) -> dict:
    return deletes.deal(conn, deal_id, execute=False)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Connection = Depends(get_conn)) -> Response:
    deletes.deal(conn, deal_id, execute=True)
    conn.commit()
    return Response(status_code=204)
