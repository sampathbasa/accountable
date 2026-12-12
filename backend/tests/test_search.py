"""R15: GET /search."""

from fastapi.testclient import TestClient


def test_groups_and_their_extra_fields(client, make):
    org = make.org(name="Acme Corp", industry="Retail")
    contact = make.contact(name="Wile Acme", organization_id=org["id"])
    deal = make.deal(org["id"], name="Acme renewal", stage="proposal")
    body = client.get("/api/search", params={"q": "acme"}).json()
    assert body["organizations"] == {
        "total": 1,
        "items": [{"id": org["id"], "name": "Acme Corp", "industry": "Retail"}],
    }
    assert body["contacts"]["items"] == [{"id": contact["id"], "name": "Wile Acme", "organization_name": "Acme Corp"}]
    assert body["deals"]["items"] == [
        {"id": deal["id"], "name": "Acme renewal", "organization_name": "Acme Corp", "stage": "proposal"}
    ]


def test_a_contact_without_an_organization_has_no_organization_name(client, make):
    make.contact(name="Solo Person")
    item = client.get("/api/search", params={"q": "solo"}).json()["contacts"]["items"][0]
    assert item["organization_name"] is None


def test_short_text_gives_empty_groups(client, make):
    make.org(name="Acme")
    body = client.get("/api/search", params={"q": " a "}).json()
    assert body == {name: {"total": 0, "items": []} for name in ("organizations", "contacts", "deals")}


def test_201_characters_gets_422_with_the_message(client):
    r = client.get("/api/search", params={"q": "a" * 201})
    assert r.status_code == 422
    assert r.json()["message"] == "Search for 200 characters or fewer"


def test_200_characters_is_fine(client):
    assert client.get("/api/search", params={"q": "a" * 200}).status_code == 200


def test_without_a_token_it_is_401(app):
    assert TestClient(app).get("/api/search", params={"q": "acme"}).status_code == 401
