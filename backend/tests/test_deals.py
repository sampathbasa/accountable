"""Plan 2.3.2, 2.3.3 and 2.3.6: deals, stage changes and positions."""

import pytest
from sqlalchemy import select

from backend.app.db import deals, stage_changes


def changes(engine, deal_id):
    with engine.connect() as conn:
        return [
            (r.from_stage, r.to_stage)
            for r in conn.execute(
                select(stage_changes).where(stage_changes.c.deal_id == deal_id).order_by(stage_changes.c.id)
            )
        ]


def column(engine, stage):
    with engine.connect() as conn:
        return [
            (r.id, r.position)
            for r in conn.execute(select(deals).where(deals.c.stage == stage).order_by(deals.c.position))
        ]


def test_add_needs_name_organization_and_value(client):
    r = client.post("/api/deals", json={})
    assert r.status_code == 422
    assert r.json()["errors"] == {
        "name": "Enter a name for the deal",
        "organization_id": "Choose the organization for this deal",
        "value_cents": "Enter the deal's value in US dollars",
    }
    r = client.post("/api/deals", json={"name": "X", "organization_id": 5, "value_cents": 1})
    assert r.json() == {"errors": {"organization_id": "Choose the organization for this deal"}}


def test_defaults(make):
    org = make.org()
    deal = make.deal(org["id"])
    assert deal["stage"] == "new" and deal["probability"] == 10
    assert deal["close_date"] is None and deal["offer_customer"] is None
    assert deal["expected_cents"] == 10000


@pytest.mark.parametrize(
    "value, message",
    [
        (-1, "Keep the value to US$1,000,000,000"),
        (100_000_000_001, "Keep the value to US$1,000,000,000"),
        (12.5, "Enter the deal's value in US dollars"),
        (12.0, "Enter the deal's value in US dollars"),
        ("1200", "Enter the deal's value in US dollars"),
        (None, "Enter the deal's value in US dollars"),
    ],
)
def test_value_must_be_whole_cents_in_range(client, make, value, message):
    org = make.org()
    r = client.post("/api/deals", json={"name": "X", "organization_id": org["id"], "value_cents": value})
    assert r.status_code == 422
    assert r.json() == {"errors": {"value_cents": message}}


def test_value_limits_accepted(client, make):
    org = make.org()
    for value in (0, 100_000_000_000):
        assert (
            client.post(
                "/api/deals", json={"name": "X", "organization_id": org["id"], "value_cents": value}
            ).status_code
            == 201
        )


def test_probability_and_date_checks(client, make):
    org = make.org()
    body = {"name": "X", "organization_id": org["id"], "value_cents": 1}
    for probability in (101, -1, 50.0, "50"):
        r = client.post("/api/deals", json={**body, "probability": probability})
        assert r.json() == {"errors": {"probability": "Enter a probability from 0 to 100"}}
    for close in ("2026-02-30", "9 Dec 2026", "2026-12-9"):
        r = client.post("/api/deals", json={**body, "close_date": close})
        assert r.json() == {"errors": {"close_date": "Enter a date like 9 Dec 2026"}}
    r = client.post("/api/deals", json={**body, "stage": "pending"})
    assert r.json() == {"errors": {"stage": "Choose a stage"}}
    r = client.post("/api/deals", json={**body, "main_contact_id": 99})
    assert r.json() == {"errors": {"main_contact_id": "Choose a contact from the list"}}


def test_add_writes_added_at_and_goes_to_top(engine, make):
    org = make.org()
    first = make.deal(org["id"], stage="proposal")
    second = make.deal(org["id"], stage="proposal")
    assert changes(engine, second["id"]) == [(None, "proposal")]
    assert second["probability"] == 50
    assert column(engine, "proposal") == [(second["id"], 0), (first["id"], 1)]


def test_add_with_probability_keeps_it(make):
    org = make.org()
    assert make.deal(org["id"], stage="proposal", probability=35)["probability"] == 35


def test_add_at_won_sets_close_date_today(make):
    org = make.org()
    assert make.deal(org["id"], stage="won")["close_date"] == "2026-12-09"
    assert make.deal(org["id"], stage="lost", close_date="2026-12-01")["close_date"] == "2026-12-01"


def test_stage_change_by_patch(client, engine, make):
    org = make.org()
    a = make.deal(org["id"])
    b = make.deal(org["id"])
    c = make.deal(org["id"])  # new column: c, b, a
    target = make.deal(org["id"], stage="qualified")
    r = client.patch(f"/api/deals/{b['id']}", json={"stage": "qualified"})
    assert r.status_code == 200
    assert r.json()["probability"] == 25  # the usual one, none was sent
    assert changes(engine, b["id"]) == [(None, "new"), ("new", "qualified")]
    assert column(engine, "qualified") == [(b["id"], 0), (target["id"], 1)]
    assert column(engine, "new") == [(c["id"], 0), (a["id"], 1)]


def test_probability_sent_with_a_stage_change_is_kept(client, make):
    org = make.org()
    deal = make.deal(org["id"])
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified", "probability": 90})
    assert r.json()["stage"] == "qualified" and r.json()["probability"] == 90
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"})
    assert r.json()["probability"] == 50


def test_hand_set_probability_survives_edit_without_stage_change(client, make):
    org = make.org()
    deal = make.deal(org["id"], stage="proposal")
    client.patch(f"/api/deals/{deal['id']}", json={"probability": 65})
    r = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed", "stage": "proposal"})
    assert r.json()["probability"] == 65 and r.json()["name"] == "Renamed"


def test_won_and_lost_set_close_date_and_reopening_keeps_it(client, make):
    org = make.org()
    deal = make.deal(org["id"], close_date="2027-03-01")
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won", "close_date": "2027-05-05"})
    assert r.json()["close_date"] == "2026-12-09" and r.json()["probability"] == 100
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"})
    assert r.json()["close_date"] == "2026-12-09" and r.json()["probability"] == 75
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "lost"})
    assert r.json()["close_date"] == "2026-12-09" and r.json()["probability"] == 0


def test_patch_with_same_stage_writes_no_stage_change(client, engine, make):
    org = make.org()
    deal = make.deal(org["id"], stage="proposal")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"})
    assert changes(engine, deal["id"]) == [(None, "proposal")]


def test_won_offers_customer(client, make):
    org = make.org()
    lead = make.contact(organization_id=org["id"])
    customer = make.contact(organization_id=org["id"], status="customer")

    deal = make.deal(org["id"], main_contact_id=lead["id"])
    offer = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()["offer_customer"]
    assert offer["id"] == lead["id"] and offer["status"] == "lead"
    # Still won: an ordinary edit doesn't offer again.
    assert client.patch(f"/api/deals/{deal['id']}", json={"name": "Again"}).json()["offer_customer"] is None

    deal = make.deal(org["id"], main_contact_id=customer["id"])
    assert client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()["offer_customer"] is None

    deal = make.deal(org["id"])
    assert client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()["offer_customer"] is None

    assert make.deal(org["id"], stage="won", main_contact_id=lead["id"])["offer_customer"]["id"] == lead["id"]
    # Nothing changes without the click.
    assert client.get(f"/api/contacts/{lead['id']}").json()["status"] == "lead"


def test_list_has_names_expected_and_late(client, make):
    org = make.org(name="Kestrel Logistics")
    person = make.contact(name="Ada Moss", organization_id=org["id"])
    make.deal(org["id"], main_contact_id=person["id"], value_cents=1999, probability=25, close_date="2026-12-08")
    make.deal(org["id"], stage="won", close_date="2026-11-01")
    rows = client.get("/api/deals").json()
    assert rows[0]["organization_name"] == "Kestrel Logistics"
    assert rows[0]["main_contact_name"] == "Ada Moss"
    assert rows[0]["expected_cents"] == 500
    assert rows[0]["late"] is True
    assert rows[1]["late"] is False and rows[1]["main_contact_name"] is None


def test_main_contact_from_another_organization_accepted(make):
    one, two = make.org(), make.org()
    outsider = make.contact(organization_id=two["id"])
    assert make.deal(one["id"], main_contact_id=outsider["id"])["main_contact_id"] == outsider["id"]


def test_changing_main_contact_leaves_past_activity_links(client, make):
    org = make.org()
    first, second = make.contact(organization_id=org["id"]), make.contact(organization_id=org["id"])
    deal = make.deal(org["id"], main_contact_id=first["id"])
    note = make.activity(deal_id=deal["id"])
    client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": second["id"]})
    timeline = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    activity = next(i["activity"] for i in timeline if i["kind"] == "activity")
    assert activity["id"] == note["id"] and activity["contact_id"] == first["id"]


def test_get_deal_timeline_and_404(client, make):
    org = make.org()
    deal = make.deal(org["id"])
    make.activity(deal_id=deal["id"], occurred_at="2026-12-01T10:00:00")
    timeline = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    assert [i["kind"] for i in timeline] == ["stage_change", "activity"]
    assert client.get("/api/deals/999").json() == {"message": "Deal 999 doesn't exist"}
