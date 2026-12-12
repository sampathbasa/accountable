"""Test helpers: one signing key per test run, and tokens signed with chosen claims, including wrong ones."""

import time
from functools import cache
from typing import Any

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

from backend.app.auth import AUDIENCE, StaticKeys

ISSUER = "https://project.supabase.test/auth/v1"
KEY_ID = "test-run-key"
DEFAULT_EMAIL = "test@example.com"


@cache
def private_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


@cache
def other_private_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


def keys() -> StaticKeys:
    return StaticKeys({KEY_ID: private_key().public_key()})


def make_token(
    email: str | None = DEFAULT_EMAIL,
    issuer: str = ISSUER,
    audience: str = AUDIENCE,
    expires_in: int = 3600,
    key: ec.EllipticCurvePrivateKey | None = None,
    key_id: str = KEY_ID,
) -> str:
    claims: dict[str, Any] = {"iss": issuer, "aud": audience, "sub": "user-1", "exp": int(time.time()) + expires_in}
    if email is not None:
        claims["email"] = email
    return jwt.encode(claims, key or private_key(), algorithm="ES256", headers={"kid": key_id})


def use_test_keys(app) -> None:
    """Makes the app accept tokens from `make_token`, in place of the project's keys."""
    app.state.token_keys = keys()
    app.state.issuer = ISSUER


def bearer(email: str | None = DEFAULT_EMAIL, **kw) -> dict[str, str]:
    return {"Authorization": f"Bearer {make_token(email, **kw)}"}
