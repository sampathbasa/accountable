"""Checking the sign-in token (decision 18, section 2.13).

The token is signed by Supabase Auth. The backend checks the signature against the project's
public keys, then the issuer, the audience and the expiry, and takes the person's email from it.
"""

import logging
from typing import Annotated, Any, Protocol

import jwt
from fastapi import Depends, HTTPException, Request
from jwt import PyJWKClient
from jwt.exceptions import PyJWKClientConnectionError

AUDIENCE = "authenticated"
ALGORITHMS = ["ES256", "RS256"]
KEYS_KEPT_SECONDS = 10 * 60
SIGN_IN_MESSAGE = "Sign in to continue"
KEYS_UNAVAILABLE_MESSAGE = "Can't check your sign-in right now. Try again in a minute."

log = logging.getLogger("accountable.auth")
_logged_unknown_keys: set[tuple[str | None, str | None]] = set()


class KeysUnavailable(Exception):
    """The public keys can't be fetched, and none are held."""


class TokenKeys(Protocol):
    def key_for(self, token: str) -> Any:
        """The public key that signed the token. Raises jwt.InvalidTokenError for an unknown key."""
        ...


class JwksKeys:
    """The project's public keys, from its JWKS address. Kept for 10 minutes, and read again early
    for a key ID that isn't held (with PyJWT's cooldown, so a stream of made-up IDs can't flood Supabase)."""

    def __init__(self, supabase_url: str, client: PyJWKClient | None = None):
        url = f"{supabase_url}/auth/v1/.well-known/jwks.json"
        self._client = client or PyJWKClient(url, lifespan=KEYS_KEPT_SECONDS)

    def key_for(self, token: str) -> Any:
        try:
            return self._client.get_signing_key_from_jwt(token).key
        except PyJWKClientConnectionError as error:
            raise KeysUnavailable from error
        except jwt.PyJWTError as error:
            raise jwt.InvalidTokenError(str(error)) from error


class StaticKeys:
    """Keys given at the start, for the test mode and the unit tests."""

    def __init__(self, keys: dict[str, Any]):
        self._keys = keys

    def key_for(self, token: str) -> Any:
        key_id = jwt.get_unverified_header(token).get("kid")
        if key_id not in self._keys:
            raise jwt.InvalidTokenError("Unknown key")
        return self._keys[key_id]


def refused() -> HTTPException:
    return HTTPException(401, SIGN_IN_MESSAGE, headers={"WWW-Authenticate": "Bearer"})


def _log_unknown_key_once(token: str) -> None:
    try:
        header = jwt.get_unverified_header(token)
    except jwt.InvalidTokenError:
        return  # Not a token at all, so nothing to learn about its key.
    seen = (header.get("kid"), header.get("alg"))
    if seen not in _logged_unknown_keys:
        _logged_unknown_keys.add(seen)
        log.warning("Token refused: no usable key for key ID %s, algorithm %s", *seen)


def check_token(token: str, keys: TokenKeys, issuer: str) -> str:
    """The email in a valid token. Raises 401, or 503 when the keys can't be had."""
    try:
        key = keys.key_for(token)
    except KeysUnavailable:
        raise HTTPException(503, KEYS_UNAVAILABLE_MESSAGE) from None
    except jwt.InvalidTokenError:
        _log_unknown_key_once(token)
        raise refused() from None
    try:
        claims = jwt.decode(
            token,
            key,
            algorithms=ALGORITHMS,
            audience=AUDIENCE,
            issuer=issuer,
            options={"require": ["exp", "iss", "aud"]},
        )
    except jwt.InvalidTokenError:
        raise refused() from None
    email = claims.get("email")
    if not isinstance(email, str) or not email:
        raise refused()
    return email


def current_person(request: Request) -> str:
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise refused()
    return check_token(token.strip(), request.app.state.token_keys, request.app.state.issuer)


# The route parameter type for who is signed in: their email.
Person = Annotated[str, Depends(current_person)]
