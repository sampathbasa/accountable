"""Decision 19: the test mode's stand-in for Supabase Auth."""

import pytest
from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.app.settings import load_settings

BASE = "/api/test-auth/auth/v1"
KEY = {"apikey": "test-publishable-key"}


@pytest.fixture
def test_mode_client(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_AUTH", "1")
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "t.db"))
    app = create_app(settings=load_settings())
    yield TestClient(app)
    app.state.engine.dispose()


def sign_in(client, email="test@example.com", password="test-password"):
    return client.post(f"{BASE}/token?grant_type=password", json={"email": email, "password": password}, headers=KEY)


@pytest.mark.parametrize("email", ["test@example.com", "alex@example.com"])
def test_each_test_user_gets_a_token_the_backend_accepts(test_mode_client, email):
    reply = sign_in(test_mode_client, email)
    assert reply.status_code == 200
    body = reply.json()
    assert body["user"]["email"] == email
    assert body["token_type"] == "bearer"
    bearer = {"Authorization": f"Bearer {body['access_token']}"}
    assert test_mode_client.get("/api/deals", headers=bearer).status_code == 200


def test_a_wrong_password_gets_400(test_mode_client):
    assert sign_in(test_mode_client, password="nope").status_code == 400


def test_a_refresh_gives_a_new_token_and_each_refresh_token_works_once(test_mode_client):
    first = sign_in(test_mode_client).json()
    url = f"{BASE}/token?grant_type=refresh_token"
    again = test_mode_client.post(url, json={"refresh_token": first["refresh_token"]}, headers=KEY)
    assert again.status_code == 200
    assert again.json()["refresh_token"] != first["refresh_token"]
    used = test_mode_client.post(url, json={"refresh_token": first["refresh_token"]}, headers=KEY)
    assert used.status_code == 400


def test_logout_answers_204(test_mode_client):
    assert test_mode_client.post(f"{BASE}/logout").status_code == 204


def test_config_points_at_the_stand_in(test_mode_client):
    config = test_mode_client.get("/api/config").json()
    assert config["supabase_url"] == "/api/test-auth"
    assert config["team_timezone"] == "Europe/London"
    assert test_mode_client.get(f"{BASE}/.well-known/jwks.json").json()["keys"][0]["kid"]


def test_without_test_mode_the_routes_do_not_exist(client):
    assert client.post(f"{BASE}/token?grant_type=password", json={}, headers=KEY).status_code == 404
