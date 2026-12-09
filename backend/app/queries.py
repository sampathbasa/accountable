"""Reads shared by the routers: the computed reply shapes in plan 2.3.4."""

from datetime import date

from sqlalchemy import Table, func, select
from sqlalchemy.engine import Connection

from . import rules
from .db import activities, contacts, deals, organizations, stage_changes
from .schemas import ApiError

RECORD_LABELS = {
    "organizations": "Organization",
    "contacts": "Contact",
    "deals": "Deal",
    "activities": "Activity",
}


def not_found(table: Table, record_id: int) -> ApiError:
    return ApiError(404, f"{RECORD_LABELS[table.name]} {record_id} doesn't exist")


def get_row(conn: Connection, table: Table, record_id: int) -> dict:
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise not_found(table, record_id)
    return dict(row)


def exists(conn: Connection, table: Table, record_id: int) -> bool:
    return conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is not None


# Organizations ---------------------------------------------------------------


def organization_rows(conn: Connection) -> list[dict]:
    contact_counts = dict(
        conn.execute(
            select(contacts.c.organization_id, func.count())
            .where(contacts.c.organization_id.is_not(None))
            .group_by(contacts.c.organization_id)
        ).all()
    )
    open_deals = {
        org_id: (count, value)
        for org_id, count, value in conn.execute(
            select(deals.c.organization_id, func.count(), func.coalesce(func.sum(deals.c.value_cents), 0))
            .where(deals.c.stage.in_(rules.OPEN_STAGES))
            .group_by(deals.c.organization_id)
        ).all()
    }
    rows = []
    for org in conn.execute(select(organizations).order_by(organizations.c.id)).mappings():
        count, value = open_deals.get(org["id"], (0, 0))
        rows.append(
            {
                **org,
                "contact_count": contact_counts.get(org["id"], 0),
                "open_deal_count": count,
                "open_value_cents": value,
            }
        )
    return rows


# Contacts --------------------------------------------------------------------


def _contact_select():
    return select(contacts, organizations.c.name.label("organization_name")).select_from(
        contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )


def contact_rows(conn: Connection, *where) -> list[dict]:
    query = _contact_select().where(*where).order_by(contacts.c.id)
    return [dict(r) for r in conn.execute(query).mappings()]


def contact_row(conn: Connection, contact_id: int) -> dict:
    rows = contact_rows(conn, contacts.c.id == contact_id)
    if not rows:
        raise not_found(contacts, contact_id)
    return rows[0]


def contact_plain(conn: Connection, contact_id: int) -> dict:
    return get_row(conn, contacts, contact_id)


# Deals -----------------------------------------------------------------------


def _deal_select():
    main = contacts.alias("main_contact")
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        main.c.name.label("main_contact_name"),
    ).select_from(
        deals.join(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
            main, deals.c.main_contact_id == main.c.id
        )
    )


def to_deal_row(row, today: date) -> dict:
    d = dict(row)
    d["expected_cents"] = rules.expected_cents(d["value_cents"], d["probability"])
    d["late"] = rules.is_late(d["stage"], d["close_date"], today)
    return d


def deal_rows(conn: Connection, today: date, *where, order_by=None) -> list[dict]:
    query = _deal_select().where(*where)
    query = query.order_by(*(order_by if order_by is not None else [deals.c.id]))
    return [to_deal_row(r, today) for r in conn.execute(query).mappings()]


def deal_row(conn: Connection, deal_id: int, today: date) -> dict:
    rows = deal_rows(conn, today, deals.c.id == deal_id)
    if not rows:
        raise not_found(deals, deal_id)
    return rows[0]


# Activities ------------------------------------------------------------------


def _activity_select():
    return select(
        activities,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
    ).select_from(
        activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
            deals, activities.c.deal_id == deals.c.id
        )
    )


def to_activity(row, today: date) -> dict:
    d = dict(row)
    d.pop("created_at", None)
    d.pop("updated_at", None)
    d["done"] = bool(d["done"])
    d["overdue"] = rules.is_overdue(d["follow_up_date"], d["done"], today)
    return d


def activity_list(conn: Connection, today: date, *where, order_by=None, limit=None) -> list[dict]:
    query = _activity_select().where(*where)
    if order_by is not None:
        query = query.order_by(*order_by)
    if limit is not None:
        query = query.limit(limit)
    return [to_activity(r, today) for r in conn.execute(query).mappings()]


def activity(conn: Connection, activity_id: int, today: date) -> dict:
    rows = activity_list(conn, today, activities.c.id == activity_id)
    if not rows:
        raise not_found(activities, activity_id)
    return rows[0]


# Stage changes and timelines -------------------------------------------------


def _stage_change_select():
    return select(stage_changes, deals.c.name.label("deal_name")).select_from(
        stage_changes.join(deals, stage_changes.c.deal_id == deals.c.id)
    )


def stage_change_list(conn: Connection, *where, order_by=None, limit=None) -> list[dict]:
    query = _stage_change_select().where(*where)
    if order_by is not None:
        query = query.order_by(*order_by)
    if limit is not None:
        query = query.limit(limit)
    return [dict(r) for r in conn.execute(query).mappings()]


def timeline(activity_items: list[dict], change_items: list[dict]) -> list[dict]:
    """Newest first. On a tie, stage changes before activities, then newest id first."""
    items = [{"kind": "activity", "activity": a, "at": a["occurred_at"]} for a in activity_items]
    items += [{"kind": "stage_change", "stage_change": c, "at": c["changed_at"]} for c in change_items]

    def key(item):
        is_change = item["kind"] == "stage_change"
        record = item["stage_change"] if is_change else item["activity"]
        return (item["at"], 1 if is_change else 0, record["id"])

    return sorted(items, key=key, reverse=True)
