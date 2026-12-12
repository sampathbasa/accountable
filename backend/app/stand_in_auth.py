"""The test mode's stand-in for Supabase Auth (decision 19, section 2.13).

Only mounted when ACCOUNTABLE_TEST_AUTH=1. It signs tokens with a key made at start and
answers the routes the browser uses, in the shapes Supabase uses.
"""

import secrets
import time
import uuid
from collections.abc import Callable
from typing import Any

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse
from jwt.algorithms import ECAlgorithm

from .auth import AUDIENCE, StaticKeys

# One fixed issuer, since the app's address isn't known when it starts.
TEST_ISSUER = "accountable-test-auth"
KEY_ID = "test-key"
TOKEN_SECONDS = 60 * 60
# Made up, and belonging to nobody.
TEST_PASSWORD = "test-password"
TEST_USERS = ("test@example.com", "alex@example.com")


def _supabase_error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"code": status, "error_code": code, "msg": message})


class StandIn:
    def __init__(self, now: Callable[[], float] = time.time):
        self._now = now
        self._private_key = ec.generate_private_key(ec.SECP256R1())
        self._refresh_tokens: dict[str, str] = {}

    @property
    def keys(self) -> StaticKeys:
        return StaticKeys({KEY_ID: self._private_key.public_key()})

    def jwks(self) -> dict[str, Any]:
        jwk = ECAlgorithm.to_jwk(self._private_key.public_key(), as_dict=True)
        return {"keys": [{**jwk, "kid": KEY_ID, "alg": "ES256", "use": "sig"}]}

    def session_for(self, email: str) -> dict[str, Any]:
        issued = int(self._now())
        claims = {
            "iss": TEST_ISSUER,
            "aud": AUDIENCE,
            "sub": str(uuid.uuid5(uuid.NAMESPACE_DNS, email)),
            "email": email,
            "role": "authenticated",
            "iat": issued,
            "exp": issued + TOKEN_SECONDS,
        }
        access_token = jwt.encode(claims, self._private_key, algorithm="ES256", headers={"kid": KEY_ID})
        refresh_token = secrets.token_urlsafe(24)
        self._refresh_tokens[refresh_token] = email
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "expires_in": TOKEN_SECONDS,
            "expires_at": claims["exp"],
            "refresh_token": refresh_token,
            "user": {"id": claims["sub"], "email": email},
        }

    def sign_in(self, email: str, password: str) -> dict[str, Any] | None:
        if email.strip().lower() in TEST_USERS and password == TEST_PASSWORD:
            return self.session_for(email.strip().lower())
        return None

    def refresh(self, refresh_token: str) -> dict[str, Any] | None:
        # Supabase rotates refresh tokens, so each one works once.
        email = self._refresh_tokens.pop(refresh_token, None)
        return self.session_for(email) if email else None


router = APIRouter(prefix="/test-auth/auth/v1", tags=["test-auth"])


def _stand_in(request: Request) -> StandIn:
    return request.app.state.stand_in


@router.post("/token")
async def token(request: Request, grant_type: str = "") -> Response:
    if not request.headers.get("apikey"):
        return _supabase_error(401, "no_api_key", "No API key found in request")
    body = await request.json()
    stand_in = _stand_in(request)
    if grant_type == "password":
        session = stand_in.sign_in(str(body.get("email", "")), str(body.get("password", "")))
        failure = "Invalid login credentials"
    elif grant_type == "refresh_token":
        session = stand_in.refresh(str(body.get("refresh_token", "")))
        failure = "Invalid Refresh Token: Refresh Token Not Found"
    else:
        return _supabase_error(400, "unsupported_grant_type", "unsupported_grant_type")
    if session is None:
        return _supabase_error(400, "invalid_credentials", failure)
    return JSONResponse(session)


@router.post("/logout", status_code=204)
def logout() -> Response:
    return Response(status_code=204)


@router.get("/.well-known/jwks.json")
def jwks(request: Request) -> dict[str, Any]:
    return _stand_in(request).jwks()
