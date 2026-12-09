"""Plan 2.3.2 and 2.3.4: organizations."""


def test_add_list_get_and_edit(client, make):
    org = make.org(name="  Ostrander Capital  ", website="ostrander.example", industry="Financial services")
    assert org["name"] == "Ostrander Capital"
    assert org["website"] == "ostrander.example"
    assert org["notes"] is None
    assert org["created_at"] == "2026-12-09T12:00:00"

    contact = make.contact(organization_id=org["id"])
    make.deal(org["id"], value_cents=500000, stage="proposal")
    make.deal(org["id"], value_cents=250000)
    make.deal(org["id"], value_cents=999999, stage="won")

    rows = client.get("/api/organizations").json()
    assert rows == [
        {**org, "contact_count": 1, "open_deal_count": 2, "open_value_cents": 750000},
    ]

    full = client.get(f"/api/organizations/{org['id']}").json()
    assert [c["id"] for c in full["contacts"]] == [contact["id"]]
    assert full["contacts"][0]["organization_name"] == "Ostrander Capital"
    assert len(full["deals"]) == 3
    assert {"expected_cents", "late", "organization_name"} <= set(full["deals"][0])

    r = client.patch(f"/api/organizations/{org['id']}", json={"notes": "Budget in April"})
    assert r.status_code == 200
    assert r.json()["notes"] == "Budget in April"
    assert r.json()["name"] == "Ostrander Capital"  # untouched fields stay


def test_blank_and_long_names_refused(client):
    r = client.post("/api/organizations", json={"name": "   "})
    assert r.status_code == 422
    assert r.json() == {"errors": {"name": "Enter a name for the organization"}}

    r = client.post("/api/organizations", json={})
    assert r.json() == {"errors": {"name": "Enter a name for the organization"}}

    r = client.post("/api/organizations", json={"name": "x" * 201})
    assert r.json() == {"errors": {"name": "Keep the name to 200 characters"}}

    assert client.post("/api/organizations", json={"name": "x" * 200}).status_code == 201


def test_blank_optional_text_stored_as_null(make):
    org = make.org(website="  ", industry="", notes="\n")
    assert org["website"] is None and org["industry"] is None and org["notes"] is None


def test_text_limits(client):
    r = client.post(
        "/api/organizations",
        json={"name": "A", "website": "w" * 201, "industry": "i" * 101, "notes": "n" * 5001},
    )
    assert r.status_code == 422
    assert r.json()["errors"] == {
        "website": "Keep the website to 200 characters",
        "industry": "Keep the industry to 100 characters",
        "notes": "Keep the notes to 5,000 characters",
    }


def test_patch_null_name_refused_and_null_optional_clears(client, make):
    org = make.org(industry="Retail")
    r = client.patch(f"/api/organizations/{org['id']}", json={"name": None})
    assert r.json() == {"errors": {"name": "Enter a name for the organization"}}
    r = client.patch(f"/api/organizations/{org['id']}", json={"industry": None})
    assert r.json()["industry"] is None


def test_industries_distinct_and_sorted(client, make):
    for industry in ["Retail", "healthcare", "Retail", None, "Education"]:
        make.org(industry=industry)
    assert client.get("/api/organizations/industries").json() == ["Education", "healthcare", "Retail"]


def test_unknown_id_gives_404(client):
    r = client.get("/api/organizations/999")
    assert r.status_code == 404
    assert r.json() == {"message": "Organization 999 doesn't exist"}
    assert client.patch("/api/organizations/999", json={"name": "x"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404
