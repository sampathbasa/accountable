"""Plan 2.3.2 and 2.3.4: contacts."""


def test_add_with_and_without_organization(client, make):
    org = make.org(name="Brightwater Health")
    with_org = make.contact(name="Ada Moss", organization_id=org["id"])
    alone = make.contact(name="Ben Fry")
    assert with_org["organization_name"] == "Brightwater Health"
    assert with_org["status"] == "lead"
    assert alone["organization_id"] is None and alone["organization_name"] is None
    assert [c["id"] for c in client.get("/api/contacts").json()] == [with_org["id"], alone["id"]]


def test_unknown_organization_refused(client):
    r = client.post("/api/contacts", json={"name": "Ada", "organization_id": 42})
    assert r.status_code == 422
    assert r.json() == {"errors": {"organization_id": "Choose an organization from the list"}}


def test_bad_email_refused(client):
    for email in ["ada", "ada@example", "a da@example.com", "@example.com"]:
        r = client.post("/api/contacts", json={"name": "Ada", "email": email})
        assert r.status_code == 422, email
        assert r.json() == {"errors": {"email": "Enter an email address like name@company.com"}}
    r = client.post("/api/contacts", json={"name": "Ada", "email": " ada@example.com "})
    assert r.json()["email"] == "ada@example.com"


def test_any_phone_format_up_to_50(client):
    for phone in ["+44 20 7946 0123", "(312) 555-0101 ext. 4", "0" * 50]:
        assert client.post("/api/contacts", json={"name": "Ada", "phone": phone}).status_code == 201
    r = client.post("/api/contacts", json={"name": "Ada", "phone": "0" * 51})
    assert r.json() == {"errors": {"phone": "Keep the phone number to 50 characters"}}


def test_status_and_name_checks(client):
    r = client.post("/api/contacts", json={"name": "", "status": "vip"})
    assert r.json() == {"errors": {"name": "Enter a name for the contact", "status": "Choose a status"}}


def test_get_has_deals_and_timeline_with_stage_changes(client, make):
    org = make.org()
    person = make.contact(organization_id=org["id"])
    deal = make.deal(org["id"], main_contact_id=person["id"])
    make.deal(org["id"])  # not theirs
    note = make.activity(contact_id=person["id"], occurred_at="2026-12-08T09:00:00")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})

    full = client.get(f"/api/contacts/{person['id']}").json()
    assert full["organization_name"] == org["name"]
    assert [d["id"] for d in full["deals"]] == [deal["id"]]
    kinds = [(item["kind"], item["at"]) for item in full["timeline"]]
    # Both stage changes are at 12:00 today; the newer one first; the note from yesterday last.
    assert kinds == [
        ("stage_change", "2026-12-09T12:00:00"),
        ("stage_change", "2026-12-09T12:00:00"),
        ("activity", "2026-12-08T09:00:00"),
    ]
    assert full["timeline"][0]["stage_change"]["to_stage"] == "qualified"
    assert full["timeline"][1]["stage_change"]["from_stage"] is None
    assert full["timeline"][2]["activity"]["id"] == note["id"]


def test_edit_contact(client, make):
    person = make.contact()
    r = client.patch(f"/api/contacts/{person['id']}", json={"status": "customer", "job_title": "IT Director"})
    assert r.json()["status"] == "customer" and r.json()["job_title"] == "IT Director"
    r = client.patch(f"/api/contacts/{person['id']}", json={"organization_id": 77})
    assert r.status_code == 422
