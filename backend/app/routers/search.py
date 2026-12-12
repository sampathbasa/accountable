"""GET /search (section 2.7): the top bar's search."""

from fastapi import APIRouter
from sqlalchemy import select

from .. import search
from ..db import Conn, contacts, deals, organizations
from ..schemas import ApiError

router = APIRouter(prefix="/search", tags=["search"])


def _group(rows: list[dict], text: str, fields: tuple[str, ...]) -> dict:
    items, total = search.match(rows, text)
    return {"total": total, "items": [{key: item[key] for key in ("id", "name", *fields)} for item in items]}


def _rows(conn, query) -> list[dict]:
    return [dict(row) for row in conn.execute(query).mappings()]


@router.get("")
def search_names(conn: Conn, q: str = "") -> dict:
    if len(q) > search.MAX_LENGTH:
        raise ApiError(422, f"Search for {search.MAX_LENGTH} characters or fewer")
    if len(q.strip()) < search.MIN_LENGTH:
        return {name: {"total": 0, "items": []} for name in ("organizations", "contacts", "deals")}
    organization_rows = _rows(conn, select(organizations.c.id, organizations.c.name, organizations.c.industry))
    contact_rows = _rows(
        conn,
        select(contacts.c.id, contacts.c.name, organizations.c.name.label("organization_name")).select_from(
            contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
        ),
    )
    deal_rows = _rows(
        conn,
        select(deals.c.id, deals.c.name, deals.c.stage, organizations.c.name.label("organization_name")).select_from(
            deals.join(organizations, deals.c.organization_id == organizations.c.id)
        ),
    )
    return {
        "organizations": _group(organization_rows, q, ("industry",)),
        "contacts": _group(contact_rows, q, ("organization_name",)),
        "deals": _group(deal_rows, q, ("organization_name", "stage")),
    }
