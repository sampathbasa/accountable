"""The FastAPI app. Start it with `uvicorn --factory backend.app.main:create_app`."""

from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI
from fastapi.exceptions import RequestValidationError
from sqlalchemy import inspect

from . import clock, seed, stand_in_auth, static
from .auth import JwksKeys, current_person
from .db import make_engine
from .migrations import migrate
from .routers import activities, config, contacts, dashboard, deals, organizations, pipeline, search
from .schemas import (
    ApiError,
    ApiValidationError,
    api_error_handler,
    api_validation_error_handler,
    validation_error_handler,
)
from .settings import ROOT, Settings, load_settings

FRONTEND_DIST = ROOT / "frontend" / "dist"

# Every router that holds data. Each is mounted behind the sign-in check, so a new route can't miss it.
PROTECTED_ROUTERS = (organizations, contacts, deals, activities, dashboard, pipeline, search)


def _prepare_database(database: str | Path):
    engine = make_engine(database)
    # New when the tables are missing, for example on first start or after a crash on it (R2.5).
    is_new = not inspect(engine).has_table("organizations")
    migrate(engine)
    if is_new:
        seed.reset(engine, clock.today())
    return engine


def _use_token_check(app: FastAPI, settings: Settings) -> None:
    if settings.test_auth:
        app.state.stand_in = stand_in_auth.StandIn()
        app.state.token_keys = app.state.stand_in.keys
        app.state.issuer = stand_in_auth.TEST_ISSUER
    else:
        app.state.token_keys = JwksKeys(settings.supabase_url)
        app.state.issuer = f"{settings.supabase_url}/auth/v1"


def create_app(database: str | Path | None = None, settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    clock.use_zone(settings.team_timezone)
    engine = _prepare_database(settings.database if database is None else database)

    app = FastAPI(
        title="Accountable",
        exception_handlers={
            RequestValidationError: validation_error_handler,
            ApiValidationError: api_validation_error_handler,
            ApiError: api_error_handler,
        },
    )
    app.state.engine = engine
    app.state.settings = settings
    _use_token_check(app, settings)

    api = APIRouter(prefix="/api")

    @api.get("/health")
    def health() -> dict:
        return {"ok": True}

    api.include_router(config.router)
    if settings.test_auth:
        api.include_router(stand_in_auth.router)
    for module in PROTECTED_ROUTERS:
        api.include_router(module.router, dependencies=[Depends(current_person)])
    app.include_router(api)
    static.mount_frontend(app, FRONTEND_DIST)
    return app
