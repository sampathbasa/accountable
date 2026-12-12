"""Serves the built frontend from the same address as the API (R16.4, R16.6)."""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse

YEAR_SECONDS = 365 * 24 * 60 * 60
# Vite puts a hash in the name of everything under assets/, so those files never change.
IMMUTABLE = f"public, max-age={YEAR_SECONDS}, immutable"
NO_CACHE = "no-cache"


def _file_for(dist: Path, path: str) -> Path | None:
    candidate = (dist / path).resolve()
    inside = candidate.is_relative_to(dist.resolve())
    return candidate if inside and candidate.is_file() else None


def mount_frontend(app: FastAPI, dist: Path) -> None:
    """Call last: the catch-all route must come after every API route."""
    if not (dist / "index.html").is_file():
        return

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str) -> FileResponse:
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404, "Not Found")
        file = _file_for(dist, path)
        if file is None:
            return FileResponse(dist / "index.html", headers={"Cache-Control": NO_CACHE})
        cache = IMMUTABLE if file.relative_to(dist.resolve()).parts[0] == "assets" else NO_CACHE
        return FileResponse(file, headers={"Cache-Control": cache})
