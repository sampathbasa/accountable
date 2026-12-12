"""Plan 2.3.5: delete checks and deletes."""

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend.app import positions
from backend.app.db import activities, contacts, deals, organizations, stage_changes

from . import tokens


def count(engine, table, *where):
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(table).where(*where)).scalar_one()


def all_counts(engine):
    return [count(engine, t) for t in (organizations, contacts, deals, activities, stage_changes)]


def get_activity(engine, activity_id):
    with engine.connect() as conn:
        return conn.execute(select(activities).where(activities.c.id == activity_id)).mappings().first()


def test_organization_check_matches_delete(client, engine, make):
    org = make.org()
    keep_org = make.org()
    a, b = make.contact(organization_id=org["id"]), make.contact(organization_id=org["id"])
    other = make.contact(organization_id=keep_org["id"])
    d1 = make.deal(org["id"], main_contact_id=a["id"])
    make.deal(org["id"], stage="proposal")
    make.activity(deal_id=d1["id"])  # deal and contact a
    make.activity(contact_id=b["id"])
    make.activity(contact_id=other["id"])  # not touched

    check = client.get(f"/api/organizations/{org['id']}/delete-check").json()
    assert check == {
        "blocked": False,
        "deletes": {"contacts": 2, "deals": 2, "activities": 2, "stage_changes": 2},
        "keeps": {"activities": 0},
    }
    before = all_counts(engine)
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert all_counts(engine) == [before[0] - 1, before[1] - 2, before[2] - 2, before[3] - 2, before[4] - 2]
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    assert count(engine, contacts, contacts.c.id == other["id"]) == 1


def test_organization_blocked_by_contact_leading_another_organizations_deal(client, engine, make):
    org, other = make.org(name="Halvorsen Freight"), make.org(name="Larkspur Academy")
    person = make.contact(organization_id=org["id"], name="Ada Moss")
    deal = make.deal(other["id"], main_contact_id=person["id"], name="Fleet analytics")

    check = client.get(f"/api/organizations/{org['id']}/delete-check").json()
    assert check["blocked"] is True
    assert check["blocking"] == [
        {
            "deal_id": deal["id"],
            "deal_name": "Fleet analytics",
            "deal_organization_name": "Larkspur Academy",
            "contact_id": person["id"],
            "contact_name": "Ada Moss",
        }
    ]
    before = all_counts(engine)
    r = client.delete(f"/api/organizations/{org['id']}")
    assert r.status_code == 409
    assert r.json()["message"] == check["message"]
    assert r.json()["blocking"] == check["blocking"]
    assert all_counts(engine) == before


def test_organization_delete_keeps_activity_on_outside_contact(client, engine, make):
    org, other = make.org(), make.org()
    outsider = make.contact(organization_id=other["id"])
    deal = make.deal(org["id"])
    kept = make.activity(deal_id=deal["id"], contact_id=outsider["id"])
    check = client.get(f"/api/organizations/{org['id']}/delete-check").json()
    assert check["keeps"] == {"activities": 1} and check["deletes"]["activities"] == 0
    client.delete(f"/api/organizations/{org['id']}")
    row = get_activity(engine, kept["id"])
    assert row["deal_id"] is None and row["contact_id"] == outsider["id"]


def test_organization_delete_keeps_activity_on_outside_deal(client, engine, make):
    org, other = make.org(), make.org()
    person = make.contact(organization_id=org["id"])
    outside_deal = make.deal(other["id"])
    kept = make.activity(deal_id=outside_deal["id"], contact_id=person["id"])
    check = client.get(f"/api/organizations/{org['id']}/delete-check").json()
    assert check["keeps"] == {"activities": 1} and check["deletes"]["activities"] == 0
    client.delete(f"/api/organizations/{org['id']}")
    row = get_activity(engine, kept["id"])
    assert row["contact_id"] is None and row["deal_id"] == outside_deal["id"]


def test_organization_delete_renumbers_columns(client, engine, make):
    org, other = make.org(), make.org()
    survivor_low = make.deal(other["id"])
    make.deal(org["id"])
    survivor_top = make.deal(other["id"])
    client.delete(f"/api/organizations/{org['id']}")
    with engine.connect() as conn:
        rows = conn.execute(select(deals.c.id, deals.c.position).order_by(deals.c.position)).all()
    assert [tuple(r) for r in rows] == [(survivor_top["id"], 0), (survivor_low["id"], 1)]


def test_contact_blocked_while_main_contact(client, engine, make):
    org = make.org()
    person = make.contact(organization_id=org["id"])
    deal = make.deal(org["id"], main_contact_id=person["id"])
    check = client.get(f"/api/contacts/{person['id']}/delete-check").json()
    assert check["blocked"] is True and [b["deal_id"] for b in check["blocking"]] == [deal["id"]]
    r = client.delete(f"/api/contacts/{person['id']}")
    assert r.status_code == 409 and [b["deal_id"] for b in r.json()["blocking"]] == [deal["id"]]
    assert count(engine, contacts) == 1


def test_contact_delete(client, engine, make):
    org = make.org()
    person = make.contact(organization_id=org["id"])
    deal = make.deal(org["id"])
    gone = make.activity(contact_id=person["id"])
    kept = make.activity(contact_id=person["id"], deal_id=deal["id"])
    assert client.get(f"/api/contacts/{person['id']}/delete-check").json() == {
        "blocked": False,
        "deletes": {"contacts": 0, "deals": 0, "activities": 1, "stage_changes": 0},
        "keeps": {"activities": 1},
    }
    assert client.delete(f"/api/contacts/{person['id']}").status_code == 204
    assert get_activity(engine, gone["id"]) is None
    row = get_activity(engine, kept["id"])
    assert row["contact_id"] is None and row["deal_id"] == deal["id"]


def test_deal_delete(client, engine, make):
    org = make.org()
    person = make.contact(organization_id=org["id"])
    low = make.deal(org["id"])
    deal = make.deal(org["id"])
    top = make.deal(org["id"])  # column: top, deal, low
    client.patch(f"/api/deals/{deal['id']}", json={"probability": 30})
    gone = make.activity(deal_id=deal["id"])
    kept = make.activity(deal_id=deal["id"], contact_id=person["id"])
    assert client.get(f"/api/deals/{deal['id']}/delete-check").json() == {
        "blocked": False,
        "deletes": {"contacts": 0, "deals": 0, "activities": 1, "stage_changes": 1},
        "keeps": {"activities": 1},
    }
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert get_activity(engine, gone["id"]) is None
    row = get_activity(engine, kept["id"])
    assert row["deal_id"] is None and row["contact_id"] == person["id"]
    assert count(engine, stage_changes, stage_changes.c.deal_id == deal["id"]) == 0
    with engine.connect() as conn:
        rows = conn.execute(select(deals.c.id, deals.c.position).order_by(deals.c.position)).all()
    assert [tuple(r) for r in rows] == [(top["id"], 0), (low["id"], 1)]


def test_failure_part_way_leaves_every_row(app, engine, make, monkeypatch):
    org = make.org()
    person = make.contact(organization_id=org["id"])
    deal = make.deal(org["id"], main_contact_id=person["id"])
    make.activity(deal_id=deal["id"])
    before = all_counts(engine)

    def broken(*_args, **_kwargs):
        raise RuntimeError("disk full")

    monkeypatch.setattr(positions, "renumber", broken)  # runs after every row is deleted
    r = TestClient(app, raise_server_exceptions=False, headers=tokens.bearer()).delete(
        f"/api/organizations/{org['id']}"
    )
    assert r.status_code == 500
    assert all_counts(engine) == before


def test_stage_changes_cannot_be_deleted(client, app):
    paths = set(app.openapi()["paths"])
    assert "/api/deals/{deal_id}/move" in paths
    assert not any("stage" in p and "change" in p for p in paths)
    assert client.delete("/api/stage_changes/1").status_code in (404, 405)
    assert client.delete("/api/stage-changes/1").status_code in (404, 405)
