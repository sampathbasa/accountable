from fastapi import APIRouter, Depends, Response
from sqlalchemy import insert, update
from sqlalchemy.engine import Connection

from .. import clock, deletes, queries
from ..db import activities, contacts, deals, get_conn, organizations, stage_changes
from ..schemas import ContactCreate, ContactUpdate, MESSAGES, field_error

router = APIRouter(prefix="/contacts", tags=["contacts"])


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is not None and not queries.exists(conn, organizations, organization_id):
        field_error("organization_id", MESSAGES["contact"]["organization_id"][0])


@router.get("")
def list_contacts(conn: Connection = Depends(get_conn)) -> list[dict]:
    return queries.contact_rows(conn)


@router.post("", status_code=201)
def add_contact(body: ContactCreate, conn: Connection = Depends(get_conn)) -> dict:
    _check_organization(conn, body.organization_id)
    now = clock.now_str()
    new_id = conn.execute(
        insert(contacts).values(**body.model_dump(), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    row = queries.contact_row(conn, new_id)
    conn.commit()
    return row


@router.get("/{contact_id}")
def get_contact(contact_id: int, conn: Connection = Depends(get_conn)) -> dict:
    row = queries.contact_row(conn, contact_id)
    today = clock.today()
    row["deals"] = queries.deal_rows(conn, today, deals.c.main_contact_id == contact_id)
    deal_ids = [d["id"] for d in row["deals"]]
    linked = queries.activity_list(conn, today, activities.c.contact_id == contact_id)
    changes = queries.stage_change_list(conn, stage_changes.c.deal_id.in_(deal_ids)) if deal_ids else []
    row["timeline"] = queries.timeline(linked, changes)
    return row


@router.patch("/{contact_id}")
def edit_contact(contact_id: int, body: ContactUpdate, conn: Connection = Depends(get_conn)) -> dict:
    queries.get_row(conn, contacts, contact_id)
    changes = body.patch()
    if "organization_id" in changes:
        _check_organization(conn, changes["organization_id"])
    if changes:
        conn.execute(
            update(contacts).where(contacts.c.id == contact_id).values(**changes, updated_at=clock.now_str())
        )
    row = queries.contact_row(conn, contact_id)
    conn.commit()
    return row


@router.get("/{contact_id}/delete-check")
def check_delete(contact_id: int, conn: Connection = Depends(get_conn)) -> dict:
    return deletes.contact(conn, contact_id, execute=False)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Connection = Depends(get_conn)) -> Response:
    deletes.contact(conn, contact_id, execute=True)
    conn.commit()
    return Response(status_code=204)

