from fastapi import APIRouter, Depends, Response
from sqlalchemy import insert, select, update
from sqlalchemy.engine import Connection

from .. import clock, deletes, queries
from ..db import contacts, deals, get_conn, organizations
from ..schemas import OrganizationCreate, OrganizationUpdate

router = APIRouter(prefix="/organizations", tags=["organizations"])


# Declared before /{organization_id}, or "industries" would be read as an id.
@router.get("/industries")
def list_industries(conn: Connection = Depends(get_conn)) -> list[str]:
    rows = conn.execute(
        select(organizations.c.industry).where(organizations.c.industry.is_not(None)).distinct()
    ).scalars()
    return sorted(set(rows), key=str.casefold)


@router.get("")
def list_organizations(conn: Connection = Depends(get_conn)) -> list[dict]:
    return queries.organization_rows(conn)


@router.post("", status_code=201)
def add_organization(body: OrganizationCreate, conn: Connection = Depends(get_conn)) -> dict:
    now = clock.now_str()
    new_id = conn.execute(
        insert(organizations).values(**body.model_dump(), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    org = queries.get_row(conn, organizations, new_id)
    conn.commit()
    return org


@router.get("/{organization_id}")
def get_organization(organization_id: int, conn: Connection = Depends(get_conn)) -> dict:
    org = queries.get_row(conn, organizations, organization_id)
    today = clock.today()
    org["contacts"] = queries.contact_rows(conn, contacts.c.organization_id == organization_id)
    org["deals"] = queries.deal_rows(conn, today, deals.c.organization_id == organization_id)
    return org


@router.patch("/{organization_id}")
def edit_organization(
    organization_id: int, body: OrganizationUpdate, conn: Connection = Depends(get_conn)
) -> dict:
    queries.get_row(conn, organizations, organization_id)
    changes = body.patch()
    if changes:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == organization_id)
            .values(**changes, updated_at=clock.now_str())
        )
    org = queries.get_row(conn, organizations, organization_id)
    conn.commit()
    return org


@router.get("/{organization_id}/delete-check")
def check_delete(organization_id: int, conn: Connection = Depends(get_conn)) -> dict:
    return deletes.organization(conn, organization_id, execute=False)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, conn: Connection = Depends(get_conn)) -> Response:
    deletes.organization(conn, organization_id, execute=True)
    conn.commit()
    return Response(status_code=204)
