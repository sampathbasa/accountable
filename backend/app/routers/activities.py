from fastapi import APIRouter, Response
from sqlalchemy import delete, insert, update
from sqlalchemy.engine import Connection

from .. import clock, queries
from ..auth import Person
from ..db import Conn, activities, contacts, deals
from ..schemas import MESSAGES, ActivityCreate, ActivityUpdate, field_error

router = APIRouter(prefix="/activities", tags=["activities"])

LINK_MESSAGE = MESSAGES["activity"]["contact_id"][0]


def _check_links(conn: Connection, values: dict) -> None:
    """At least one of contact and deal, and each one that's set must exist."""
    if values.get("contact_id") is None and values.get("deal_id") is None:
        field_error("contact_id", LINK_MESSAGE)
    if values.get("contact_id") is not None and not queries.exists(conn, contacts, values["contact_id"]):
        field_error("contact_id", LINK_MESSAGE)
    if values.get("deal_id") is not None and not queries.exists(conn, deals, values["deal_id"]):
        field_error("deal_id", LINK_MESSAGE)


@router.post("", status_code=201)
def add_activity(body: ActivityCreate, conn: Conn, person: Person) -> dict:
    values = body.model_dump()
    _check_links(conn, values)
    if values["deal_id"] is not None and values["contact_id"] is None:
        # Only on add: the activity takes the deal's current main contact, and keeps it.
        values["contact_id"] = queries.get_row(conn, deals, values["deal_id"])["main_contact_id"]
    if values["follow_up_date"] is None:
        values["done"] = False
    now = clock.now_str()
    new_id = conn.execute(
        insert(activities)
        .values(**values, created_at=now, updated_at=now, created_by=person, updated_by=person)
        .returning(activities.c.id)
    ).scalar_one()
    reply = queries.activity(conn, new_id, clock.today())
    conn.commit()
    return reply


@router.patch("/{activity_id}")
def edit_activity(activity_id: int, body: ActivityUpdate, conn: Conn, person: Person) -> dict:
    current = queries.get_row(conn, activities, activity_id)
    changes = body.patch()
    merged = {**current, **changes}
    _check_links(conn, merged)
    if merged["follow_up_date"] is None and merged["done"]:
        changes["done"] = False
    if changes:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**changes, updated_at=clock.now_str(), updated_by=person)
        )
    reply = queries.activity(conn, activity_id, clock.today())
    conn.commit()
    return reply


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Conn) -> Response:
    queries.get_row(conn, activities, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))
    conn.commit()
    return Response(status_code=204)
