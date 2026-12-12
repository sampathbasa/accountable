"""The settings (R16.1, R16.2): from the environment, then from `.env`, which never overrides it.

In test mode (ACCOUNTABLE_TEST_AUTH=1) neither `.env` nor DATABASE_URL is read, so a test run
can't reach the team's database (decision 19).
"""

import os
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = "data/accountable.db"
REQUIRED = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "TEAM_TIMEZONE")


class SettingsError(Exception):
    """A setting is missing or wrong. The message never includes DATABASE_URL's value."""


@dataclass(frozen=True)
class Settings:
    # A Postgres URL, or in test mode the path of a SQLite file. It holds the password, so no repr.
    database: str = field(repr=False)
    supabase_url: str
    supabase_publishable_key: str
    team_timezone: str
    test_auth: bool = False


def local_database_path(environ: Mapping[str, str] | None = None) -> Path:
    """The local SQLite file: for test mode and `npm run seed`, which never touch DATABASE_URL."""
    environ = os.environ if environ is None else environ
    return Path(environ.get("ACCOUNTABLE_DB") or DEFAULT_DB)


def load_settings(environ: Mapping[str, str] | None = None, env_file: Path | None = None) -> Settings:
    environ = os.environ if environ is None else environ
    if environ.get("ACCOUNTABLE_TEST_AUTH") == "1":
        return _test_settings(environ)
    values = _read(environ, ROOT / ".env" if env_file is None else env_file)
    missing = [name for name in REQUIRED if not values.get(name)]
    if missing:
        raise SettingsError(
            f"Missing setting {missing[0]}. Set it in .env at the repo root, or in Render's environment."
        )
    return Settings(
        database=_postgres_url(values["DATABASE_URL"]),
        supabase_url=values["SUPABASE_URL"].rstrip("/"),
        supabase_publishable_key=values["SUPABASE_PUBLISHABLE_KEY"],
        team_timezone=_check_timezone(values["TEAM_TIMEZONE"]),
    )


def _read(environ: Mapping[str, str], env_file: Path) -> dict[str, str]:
    from_file = {k: v for k, v in dotenv_values(env_file).items() if v} if env_file.exists() else {}
    return {name: environ.get(name) or from_file.get(name) or "" for name in REQUIRED}


def _test_settings(environ: Mapping[str, str]) -> Settings:
    if "://" in (environ.get("ACCOUNTABLE_DB") or ""):
        raise SettingsError("ACCOUNTABLE_DB must be the path of a SQLite file in test mode.")
    path = local_database_path(environ)
    if not environ.get("TEAM_TIMEZONE"):
        raise SettingsError("Missing setting TEAM_TIMEZONE. Set it in the environment, since test mode skips .env.")
    return Settings(
        database=str(path),
        supabase_url="",
        supabase_publishable_key="test-publishable-key",
        team_timezone=_check_timezone(environ["TEAM_TIMEZONE"]),
        test_auth=True,
    )


def _postgres_url(url: str) -> str:
    """SQLAlchemy needs the driver named. Supabase's string starts with postgresql:// or postgres://."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix) :]
    return url


def _check_timezone(name: str) -> str:
    try:
        ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError, OSError):
        raise SettingsError(f"TEAM_TIMEZONE {name!r} isn't a time zone name such as Europe/London.") from None
    return name
