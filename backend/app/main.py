"""The FastAPI app. Start it with `uvicorn --factory backend.app.main:create_app`."""

import os
from pathlib import Path

from fastapi import APIRouter, FastAPI
from fastapi.exceptions import RequestValidationError
from sqlalchemy import inspect

from . import clock, seed
from .db import create_tables, make_engine
from .routers import activities, contacts, dashboard, deals, organizations, pipeline
from .schemas import (
    ApiError,
    ApiValidationError,
    api_error_handler,
    api_validation_error_handler,
    validation_error_handler,
)

DEFAULT_DB = "data/accountable.db"


def database_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_DB)


def create_app(db_path: str | Path | None = None) -> FastAPI:
    path = Path(db_path) if db_path is not None else database_path()
    engine = make_engine(path)
    # New when the file is missing or empty, for example after a crash on first start.
    is_new = not inspect(engine).has_table("organizations")
    create_tables(engine)
    if is_new:
        seed.reset(engine, clock.today())

    app = FastAPI(
        title="Accountable",
        exception_handlers={
            RequestValidationError: validation_error_handler,
            ApiValidationError: api_validation_error_handler,
            ApiError: api_error_handler,
        },
    )
    app.state.engine = engine
    app.state.db_path = path

    api = APIRouter(prefix="/api")

    @api.get("/health")
    def health() -> dict:
        return {"ok": True}

    for module in (organizations, contacts, deals, activities, dashboard, pipeline):
        api.include_router(module.router)
    app.include_router(api)
    return app
