"""R16.6: serving the built frontend."""

import pytest
from fastapi.testclient import TestClient

from backend.app import main

from . import tokens


@pytest.fixture
def dist(tmp_path, monkeypatch):
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text("<html>app</html>", encoding="utf-8")
    (folder / "assets" / "index-abc123.js").write_text("console.log(1)", encoding="utf-8")
    monkeypatch.setattr(main, "FRONTEND_DIST", folder)
    return folder


def test_the_app_page_comes_back_for_any_address(app_with_dist):
    for path in ("/", "/deals/12"):
        r = app_with_dist.get(path)
        assert r.status_code == 200
        assert "app" in r.text
        assert r.headers["cache-control"] == "no-cache"


@pytest.fixture
def app_with_dist(dist, db_path, settings):
    app = main.create_app(db_path, settings)
    tokens.use_test_keys(app)
    yield TestClient(app)
    app.state.engine.dispose()


def test_hashed_assets_are_cached_for_a_year(app_with_dist):
    r = app_with_dist.get("/assets/index-abc123.js")
    assert r.status_code == 200
    assert "max-age=31536000" in r.headers["cache-control"]


def test_unknown_api_path_is_json_404(app_with_dist):
    r = app_with_dist.get("/api/nope")
    assert r.status_code == 404
    assert r.headers["content-type"] == "application/json"


def test_the_api_still_works_beside_the_app(app_with_dist):
    assert app_with_dist.get("/api/health").json() == {"ok": True}
    assert app_with_dist.get("/api/deals", headers=tokens.bearer()).status_code == 200


def test_paths_outside_dist_are_not_served(app_with_dist):
    r = app_with_dist.get("/..%2f..%2fpyproject.toml")
    assert "accountable" not in r.text


@pytest.fixture
def no_dist(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "FRONTEND_DIST", tmp_path / "missing")


def test_without_dist_the_api_still_works(no_dist, client):
    assert client.get("/api/deals").status_code == 200
    assert client.get("/").status_code == 404
