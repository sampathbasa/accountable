"""Plan 3.3: with the large dataset, every list, /dashboard and /pipeline reply in under 200 ms."""

import time

import pytest
from fastapi.testclient import TestClient

from backend.app import seed
from backend.app.clock import today
from backend.app.main import create_app

from . import tokens

pytestmark = pytest.mark.performance

PATHS = ["/api/organizations", "/api/contacts", "/api/deals", "/api/dashboard", "/api/pipeline"]


@pytest.fixture
def large_client(tmp_path, settings):
    path = tmp_path / "large.db"
    path.touch()
    app = create_app(path, settings)
    tokens.use_test_keys(app)
    seed.reset(app.state.engine, today(), size="large")
    yield TestClient(app, headers=tokens.bearer())
    app.state.engine.dispose()


@pytest.mark.parametrize("path", PATHS)
def test_replies_within_200_ms(large_client, path):
    large_client.get(path)  # warm up
    started = time.perf_counter()
    r = large_client.get(path)
    elapsed = time.perf_counter() - started
    assert r.status_code == 200
    assert elapsed < 0.2, f"{path} took {elapsed * 1000:.0f} ms"
