"""R14.7: who added and who last changed a record."""

from sqlalchemy import select

from backend.app.db import activities

ALEX = "alex@example.com"
ME = "test@example.com"


def who(record):
    return record["created_by"], record["updated_by"]


def test_adding_sets_both_from_the_token(make):
    org = make.org()
    contact = make.contact(organization_id=org["id"])
    deal = make.deal(org["id"])
    activity = make.activity(deal_id=deal["id"])
    for record in (org, contact, deal, activity):
        assert who(record) == (ME, ME)


def test_a_sent_created_by_is_ignored(client):
    r = client.post("/api/organizations", json={"name": "Sneaky", "created_by": "boss@example.com"})
    assert who(r.json()) == (ME, ME)


def test_an_edit_by_someone_else_changes_only_updated_by(make, client_as):
    org = make.org()
    r = client_as(ALEX).patch(f"/api/organizations/{org['id']}", json={"name": "Renamed"})
    assert who(r.json()) == (ME, ALEX)
    contact = make.contact()
    assert who(client_as(ALEX).patch(f"/api/contacts/{contact['id']}", json={"name": "New"}).json()) == (ME, ALEX)
    deal = make.deal(org["id"])
    assert who(client_as(ALEX).patch(f"/api/deals/{deal['id']}", json={"name": "New"}).json()) == (ME, ALEX)


def test_marking_done_sets_updated_by(make, client_as):
    deal = make.deal(make.org()["id"])
    activity = make.activity(deal_id=deal["id"], follow_up_date="2026-12-20")
    r = client_as(ALEX).patch(f"/api/activities/{activity['id']}", json={"done": True})
    assert who(r.json()) == (ME, ALEX)


def test_customer_offer_patch_sets_updated_by(make, client_as):
    contact = make.contact()
    r = client_as(ALEX).patch(f"/api/contacts/{contact['id']}", json={"status": "customer"})
    assert who(r.json()) == (ME, ALEX)


def test_a_move_marks_the_moved_deal_only(make, client_as, client):
    org = make.org()
    stays = make.deal(org["id"], stage="new")
    stays_behind = make.deal(org["id"], stage="qualified")
    moved = make.deal(org["id"], stage="qualified")
    r = client_as(ALEX).post(f"/api/deals/{moved['id']}/move", json={"stage": "new", "index": 0})
    assert who(r.json()) == (ME, ALEX)
    assert who(client.get(f"/api/deals/{stays['id']}").json()) == (ME, ME)
    assert who(client.get(f"/api/deals/{stays_behind['id']}").json()) == (ME, ME)


def test_reordering_in_a_column_marks_the_moved_deal(make, client_as):
    org = make.org()
    make.deal(org["id"], stage="new")
    top = make.deal(org["id"], stage="new")
    r = client_as(ALEX).post(f"/api/deals/{top['id']}/move", json={"stage": "new", "index": 1})
    assert who(r.json()) == (ME, ALEX)


def test_deleting_a_contact_leaves_updated_by_on_its_activities(make, client_as, engine):
    org = make.org()
    contact = make.contact(organization_id=org["id"])
    deal = make.deal(org["id"])
    activity = make.activity(contact_id=contact["id"], deal_id=deal["id"])
    assert client_as(ALEX).delete(f"/api/contacts/{contact['id']}").status_code == 204
    with engine.connect() as conn:
        row = conn.execute(select(activities).where(activities.c.id == activity["id"])).mappings().one()
    assert (row["created_by"], row["updated_by"]) == (ME, ME)
