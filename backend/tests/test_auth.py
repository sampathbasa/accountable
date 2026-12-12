"""R14.6, decision 18: every route refuses a missing or wrong token."""

import jwt
import pytest
from fastapi.testclient import TestClient
from jwt import PyJWKClient
from jwt.algorithms import ECAlgorithm
from jwt.exceptions import PyJWKClientConnectionError

from backend.app.auth import JwksKeys

from . import tokens

OPEN_PATHS = {"/api/health", "/api/config"}


def protected_operations(app):
    """(method, path) of every operation under /api but the open ones, from the app's own list."""
    return [
        (method.upper(), path)
        for path, methods in app.openapi()["paths"].items()
        if path.startswith("/api") and path not in OPEN_PATHS
        for method in methods
    ]


def test_every_api_route_refuses_a_missing_token(app):
    anonymous = TestClient(app)
    operations = protected_operations(app)
    assert len(operations) > 20
    for method, path in operations:
        r = anonymous.request(method, path.replace("{", "").replace("}", ""))
        assert r.status_code == 401, (method, path)
        assert r.json() == {"detail": "Sign in to continue"}


def test_open_routes_need_no_token(app):
    anonymous = TestClient(app)
    assert anonymous.get("/api/health").status_code == 200
    assert anonymous.get("/api/config").status_code == 200


def bad_tokens():
    return {
        "malformed": "not-a-token",
        "expired": tokens.make_token(expires_in=-10),
        "other key": tokens.make_token(key=tokens.other_private_key()),
        "unknown key id": tokens.make_token(key_id="someone-else"),
        "other issuer": tokens.make_token(issuer="https://evil.test/auth/v1"),
        "other audience": tokens.make_token(audience="anon"),
        "no email": tokens.make_token(email=None),
    }


@pytest.mark.parametrize("name", list(bad_tokens()))
def test_a_bad_token_is_refused(app, name):
    r = TestClient(app, headers={"Authorization": f"Bearer {bad_tokens()[name]}"}).get("/api/deals")
    assert r.status_code == 401
    assert r.json() == {"detail": "Sign in to continue"}


def test_a_wrong_scheme_is_refused(app):
    r = TestClient(app, headers={"Authorization": f"Basic {tokens.make_token()}"}).get("/api/deals")
    assert r.status_code == 401


def test_a_good_token_is_accepted(client):
    assert client.get("/api/deals").status_code == 200


class FakeJwks(PyJWKClient):
    """A key client that reads a given key set, and counts the reads."""

    def __init__(self, keys_by_read):
        super().__init__("https://project.supabase.test/auth/v1/.well-known/jwks.json", lifespan=600)
        self.keys_by_read = keys_by_read
        self.reads = 0

    def fetch_data(self):
        if self.keys_by_read is None:
            raise PyJWKClientConnectionError("no network")
        data = {"keys": [self._jwk(k) for k in self.keys_by_read[min(self.reads, len(self.keys_by_read) - 1)]]}
        self.reads += 1
        assert self.jwk_set_cache is not None
        self.jwk_set_cache.put(data)
        return data

    @staticmethod
    def _jwk(key_id):
        key = tokens.private_key() if key_id == tokens.KEY_ID else tokens.other_private_key()
        return {**ECAlgorithm.to_jwk(key.public_key(), as_dict=True), "kid": key_id, "use": "sig", "alg": "ES256"}


def test_jwks_keys_are_kept_between_requests():
    client = FakeJwks([[tokens.KEY_ID]])
    keys = JwksKeys("https://project.supabase.test", client)
    token = tokens.make_token()
    keys.key_for(token)
    keys.key_for(token)
    assert client.reads == 1
    assert client.jwk_set_cache is not None
    assert client.jwk_set_cache.lifespan == 600


def test_jwks_keys_are_read_again_for_an_unknown_key_id():
    client = FakeJwks([["old"], ["old", tokens.KEY_ID]])
    client.cooldown_duration = 0
    keys = JwksKeys("https://project.supabase.test", client)
    assert keys.key_for(tokens.make_token()) is not None
    assert client.reads == 2


def test_unknown_key_after_a_read_is_refused():
    client = FakeJwks([["old"]])
    client.cooldown_duration = 0
    with pytest.raises(jwt.InvalidTokenError):
        JwksKeys("https://project.supabase.test", client).key_for(tokens.make_token())


def test_no_keys_and_no_connection_gives_503(app):
    app.state.token_keys = JwksKeys("https://project.supabase.test", FakeJwks(None))
    r = TestClient(app, headers=tokens.bearer()).get("/api/deals")
    assert r.status_code == 503
    assert r.json() == {"detail": "Can't check your sign-in right now. Try again in a minute."}
