from fastapi import APIRouter, Response
from sqlalchemy import insert, select, update

from .. import clock, deletes, queries
from ..auth import Person
from ..db import Conn, contacts, deals, organizations
from ..schemas import OrganizationCreate, OrganizationUpdate

router = APIRouter(prefix="/organizations", tags=["organizations"])


# Declared before /{organization_id}, or "industries" would be read as an id.
@router.get("/industries")
def list_industries(conn: Conn) -> list[str]:
    rows = conn.execute(
        select(organizations.c.industry).where(organizations.c.industry.is_not(None)).distinct()
    ).scalars()
    return sorted(set(rows), key=str.casefold)


@router.get("")
def list_organizations(conn: Conn) -> list[dict]:
    return queries.organization_rows(conn)


@router.post("", status_code=201)
def add_organization(body: OrganizationCreate, conn: Conn, person: Person) -> dict:
    now = clock.now_str()
    new_id = conn.execute(
        insert(organizations)
        .values(**body.model_dump(), created_at=now, updated_at=now, created_by=person, updated_by=person)
        .returning(organizations.c.id)
    ).scalar_one()
    org = queries.get_row(conn, organizations, new_id)
    conn.commit()
    return org


@router.get("/{organization_id}")
def get_organization(organization_id: int, conn: Conn) -> dict:
    org = queries.get_row(conn, organizations, organization_id)
    today = clock.today()
    org["contacts"] = queries.contact_rows(conn, contacts.c.organization_id == organization_id)
    org["deals"] = queries.deal_rows(conn, today, deals.c.organization_id == organization_id)
    return org


@router.patch("/{organization_id}")
def edit_organization(organization_id: int, body: OrganizationUpdate, conn: Conn, person: Person) -> dict:
    queries.get_row(conn, organizations, organization_id)
    changes = body.patch()
    if changes:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == organization_id)
            .values(**changes, updated_at=clock.now_str(), updated_by=person)
        )
    org = queries.get_row(conn, organizations, organization_id)
    conn.commit()
    return org


@router.get("/{organization_id}/delete-check")
def check_delete(organization_id: int, conn: Conn) -> dict:
    return deletes.organization(conn, organization_id, execute=False)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, conn: Conn) -> Response:
    deletes.organization(conn, organization_id, execute=True)
    conn.commit()
    return Response(status_code=204)
