"""Delete checks and deletes (plan 2.3.5).

Each function works out what a delete would do. With execute=False it only reports it,
for the dialog; with execute=True it does it, in the request's transaction, so the
dialog's counts are what happens. A blocked delete raises a 409.
"""

from sqlalchemy import and_, delete, func, not_, or_, select, update
from sqlalchemy.engine import Connection

from . import positions, queries
from .db import activities, contacts, deals, organizations, stage_changes
from .schemas import ApiError


def _count(conn: Connection, table, *where) -> int:
    return conn.execute(select(func.count()).select_from(table).where(*where)).scalar_one()


def _ids(conn: Connection, column, *where) -> list[int]:
    return list(conn.execute(select(column).where(*where)).scalars())


def _check(deletes: dict | None = None, keeps: int = 0) -> dict:
    counts = {"contacts": 0, "deals": 0, "activities": 0, "stage_changes": 0}
    counts.update(deletes or {})
    return {"blocked": False, "deletes": counts, "keeps": {"activities": keeps}}


def _blocked(conn: Connection, message: str, deal_where, execute: bool) -> dict | None:
    """None when nothing blocks. Otherwise the blocked check, or a 409 when deleting."""
    org = organizations.alias("deal_org")
    main = contacts.alias("main")
    rows = conn.execute(
        select(
            deals.c.id.label("deal_id"),
            deals.c.name.label("deal_name"),
            org.c.name.label("deal_organization_name"),
            main.c.id.label("contact_id"),
            main.c.name.label("contact_name"),
        )
        .select_from(
            deals.join(org, deals.c.organization_id == org.c.id).join(main, deals.c.main_contact_id == main.c.id)
        )
        .where(deal_where)
        .order_by(deals.c.id)
    ).mappings()
    blocking = [dict(r) for r in rows]
    if not blocking:
        return None
    if execute:
        raise ApiError(409, message, blocking=blocking)
    return {"blocked": True, "message": message, "blocking": blocking}


def organization(conn: Connection, organization_id: int, execute: bool) -> dict:
    org = queries.get_row(conn, organizations, organization_id)
    contact_ids = _ids(conn, contacts.c.id, contacts.c.organization_id == organization_id)
    deal_ids = _ids(conn, deals.c.id, deals.c.organization_id == organization_id)

    blocked = _blocked(
        conn,
        f"{org['name']} can't be deleted while one of its contacts is the main contact "
        "on another organization's deal. Change the main contact on these deals first.",
        and_(deals.c.main_contact_id.in_(contact_ids), deals.c.organization_id != organization_id),
        execute,
    )
    if blocked:
        return blocked

    # One of its deals with a contact outside the organization: keep, with no deal.
    keep_on_contact = and_(
        activities.c.deal_id.in_(deal_ids),
        activities.c.contact_id.is_not(None),
        activities.c.contact_id.not_in(contact_ids),
    )
    # One of its contacts with a deal outside the organization: keep, with no contact.
    keep_on_deal = and_(
        activities.c.contact_id.in_(contact_ids),
        activities.c.deal_id.is_not(None),
        activities.c.deal_id.not_in(deal_ids),
    )
    linked = or_(activities.c.contact_id.in_(contact_ids), activities.c.deal_id.in_(deal_ids))
    to_delete = and_(linked, not_(keep_on_contact), not_(keep_on_deal))

    kept = _count(conn, activities, keep_on_contact) + _count(conn, activities, keep_on_deal)
    check = _check(
        {
            "contacts": len(contact_ids),
            "deals": len(deal_ids),
            "activities": _count(conn, activities, to_delete),
            "stage_changes": _count(conn, stage_changes, stage_changes.c.deal_id.in_(deal_ids)),
        },
        keeps=kept,
    )
    if not execute:
        return check

    stages = set(conn.execute(select(deals.c.stage).where(deals.c.id.in_(deal_ids))).scalars())
    # Work out the delete set before the updates change which rows match.
    delete_ids = _ids(conn, activities.c.id, to_delete)
    conn.execute(update(activities).where(keep_on_contact).values(deal_id=None))
    conn.execute(update(activities).where(keep_on_deal).values(contact_id=None))
    conn.execute(delete(activities).where(activities.c.id.in_(delete_ids)))
    conn.execute(delete(stage_changes).where(stage_changes.c.deal_id.in_(deal_ids)))
    conn.execute(delete(deals).where(deals.c.id.in_(deal_ids)))
    conn.execute(delete(contacts).where(contacts.c.id.in_(contact_ids)))
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))
    for stage in sorted(stages):
        positions.renumber(conn, stage)
    return check


def contact(conn: Connection, contact_id: int, execute: bool) -> dict:
    person = queries.get_row(conn, contacts, contact_id)
    blocked = _blocked(
        conn,
        f"{person['name']} can't be deleted while they're the main contact on a deal. "
        "Change the main contact on these deals first.",
        deals.c.main_contact_id == contact_id,
        execute,
    )
    if blocked:
        return blocked
    keep = and_(activities.c.contact_id == contact_id, activities.c.deal_id.is_not(None))
    only_contact = and_(activities.c.contact_id == contact_id, activities.c.deal_id.is_(None))
    check = _check({"activities": _count(conn, activities, only_contact)}, keeps=_count(conn, activities, keep))
    if not execute:
        return check

    conn.execute(delete(activities).where(only_contact))
    conn.execute(update(activities).where(keep).values(contact_id=None))
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
    return check


def deal(conn: Connection, deal_id: int, execute: bool) -> dict:
    record = queries.get_row(conn, deals, deal_id)
    keep = and_(activities.c.deal_id == deal_id, activities.c.contact_id.is_not(None))
    only_deal = and_(activities.c.deal_id == deal_id, activities.c.contact_id.is_(None))
    check = _check(
        {
            "activities": _count(conn, activities, only_deal),
            "stage_changes": _count(conn, stage_changes, stage_changes.c.deal_id == deal_id),
        },
        keeps=_count(conn, activities, keep),
    )
    if not execute:
        return check

    conn.execute(delete(activities).where(only_deal))
    conn.execute(update(activities).where(keep).values(deal_id=None))
    conn.execute(delete(stage_changes).where(stage_changes.c.deal_id == deal_id))
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    positions.renumber(conn, record["stage"])
    return check
