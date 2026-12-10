"""Plan 2.3.2 and 2.3.3: activities and the link rule."""


def test_from_deal_with_main_contact_links_both(make):
    org = make.org()
    person = make.contact(organization_id=org["id"], name="Ada Moss")
    deal = make.deal(org["id"], main_contact_id=person["id"], name="Platform licence")
    note = make.activity(deal_id=deal["id"])
    assert note["contact_id"] == person["id"] and note["deal_id"] == deal["id"]
    assert note["contact_name"] == "Ada Moss" and note["deal_name"] == "Platform licence"


def test_from_deal_without_main_contact_links_only_the_deal(make):
    org = make.org()
    deal = make.deal(org["id"])
    note = make.activity(deal_id=deal["id"])
    assert note["contact_id"] is None and note["deal_id"] == deal["id"]


def test_edit_never_adds_the_main_contact(client, make):
    org = make.org()
    person = make.contact(organization_id=org["id"])
    deal = make.deal(org["id"], main_contact_id=person["id"])
    note = make.activity(deal_id=deal["id"], contact_id=None)
    assert note["contact_id"] == person["id"]
    r = client.patch(f"/api/activities/{note['id']}", json={"contact_id": None})
    assert r.json()["contact_id"] is None and r.json()["deal_id"] == deal["id"]


def test_neither_contact_nor_deal_refused(client, make):
    r = client.post("/api/activities", json={"type": "call", "description": "Hi", "occurred_at": "2026-12-09T10:00:00"})
    assert r.status_code == 422
    assert r.json() == {"errors": {"contact_id": "Choose a contact or a deal"}}

    person = make.contact()
    note = make.activity(contact_id=person["id"])
    r = client.patch(f"/api/activities/{note['id']}", json={"contact_id": None})
    assert r.json() == {"errors": {"contact_id": "Choose a contact or a deal"}}

    r = client.post(
        "/api/activities",
        json={"type": "call", "description": "Hi", "occurred_at": "2026-12-09T10:00:00", "deal_id": 404},
    )
    assert r.json() == {"errors": {"deal_id": "Choose a contact or a deal"}}


def test_field_checks(client, make):
    person = make.contact()
    base = {"contact_id": person["id"], "type": "note", "description": "Hi", "occurred_at": "2026-12-09T10:00:00"}
    assert client.post("/api/activities", json={**base, "description": "  "}).json() == {
        "errors": {"description": "Describe what happened"}
    }
    assert client.post("/api/activities", json={**base, "description": "x" * 5001}).json() == {
        "errors": {"description": "Describe what happened"}
    }
    assert client.post("/api/activities", json={**base, "type": "meeting"}).json() == {
        "errors": {"type": "Choose note, call or email"}
    }
    assert client.post("/api/activities", json={**base, "occurred_at": "yesterday"}).json() == {
        "errors": {"occurred_at": "Enter when it happened"}
    }
    assert client.post("/api/activities", json={**base, "occurred_at": None}).json() == {
        "errors": {"occurred_at": "Enter when it happened"}
    }
    assert client.post("/api/activities", json={**base, "follow_up_date": "12/12/2026"}).json() == {
        "errors": {"follow_up_date": "Enter a date like 9 Dec 2026"}
    }
    ok = client.post("/api/activities", json={**base, "occurred_at": "2026-12-09T10:30", "description": "x" * 5000})
    assert ok.status_code == 201 and ok.json()["occurred_at"] == "2026-12-09T10:30:00"


def test_edit_mark_done_and_delete(client, make):
    person = make.contact()
    note = make.activity(contact_id=person["id"], follow_up_date="2026-12-12")
    assert note["done"] is False
    r = client.patch(f"/api/activities/{note['id']}", json={"done": True, "description": "Called back"})
    assert r.json()["done"] is True and r.json()["description"] == "Called back"
    assert client.delete(f"/api/activities/{note['id']}").status_code == 204
    assert client.delete(f"/api/activities/{note['id']}").status_code == 404


def test_done_forced_false_without_follow_up(client, make):
    person = make.contact()
    note = make.activity(contact_id=person["id"], done=True)
    assert note["done"] is False
    note = make.activity(contact_id=person["id"], follow_up_date="2026-12-01", done=True)
    r = client.patch(f"/api/activities/{note['id']}", json={"follow_up_date": None})
    assert r.json()["done"] is False


def test_overdue_flag(client, make):
    person = make.contact()
    assert make.activity(contact_id=person["id"], follow_up_date="2026-12-08")["overdue"] is True
    assert make.activity(contact_id=person["id"], follow_up_date="2026-12-09")["overdue"] is False
    late = make.activity(contact_id=person["id"], follow_up_date="2026-12-01")
    assert client.patch(f"/api/activities/{late['id']}", json={"done": True}).json()["overdue"] is False
