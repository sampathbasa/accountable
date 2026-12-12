"""R16.1, R16.2 and decision 19: the settings."""

import pytest

from backend.app.settings import SettingsError, load_settings

GOOD = {
    "DATABASE_URL": "postgresql://user:hunter2@db.example.test:5432/postgres",
    "SUPABASE_URL": "https://project.supabase.test/",
    "SUPABASE_PUBLISHABLE_KEY": "publishable",
    "TEAM_TIMEZONE": "Europe/London",
}


def load(environ, tmp_path, env_text=None):
    env_file = tmp_path / ".env"
    if env_text is not None:
        env_file.write_text(env_text, encoding="utf-8")
    return load_settings(environ, env_file)


def test_reads_the_environment(tmp_path):
    settings = load(GOOD, tmp_path)
    assert settings.supabase_url == "https://project.supabase.test"
    assert settings.database.startswith("postgresql+psycopg://user:hunter2@")
    assert not settings.test_auth


@pytest.mark.parametrize("name", list(GOOD))
def test_a_missing_setting_is_named(name, tmp_path):
    environ = {k: v for k, v in GOOD.items() if k != name}
    with pytest.raises(SettingsError) as error:
        load(environ, tmp_path)
    assert name in str(error.value)
    assert ".env" in str(error.value)


def test_messages_never_show_the_database_url(tmp_path):
    environ = {**GOOD, "TEAM_TIMEZONE": "Mars/Base"}
    with pytest.raises(SettingsError) as error:
        load(environ, tmp_path)
    assert "hunter2" not in str(error.value)
    assert "hunter2" not in repr(load(GOOD, tmp_path))


def test_a_wrong_time_zone_is_refused(tmp_path):
    with pytest.raises(SettingsError, match="TEAM_TIMEZONE"):
        load({**GOOD, "TEAM_TIMEZONE": "Nowhere/Land"}, tmp_path)


def test_env_file_fills_gaps_and_the_environment_wins(tmp_path):
    env_text = "SUPABASE_URL=https://from-file.test\nTEAM_TIMEZONE=Asia/Tokyo\n"
    environ = {k: v for k, v in GOOD.items() if k != "SUPABASE_URL"}
    settings = load({**environ, "TEAM_TIMEZONE": "Europe/London"}, tmp_path, env_text)
    assert settings.supabase_url == "https://from-file.test"
    assert settings.team_timezone == "Europe/London"


def test_test_mode_ignores_env_file_and_database_url(tmp_path):
    env_text = "DATABASE_URL=postgresql://x:y@db.example.test/z\nTEAM_TIMEZONE=Asia/Tokyo\n"
    environ = {**GOOD, "ACCOUNTABLE_TEST_AUTH": "1", "ACCOUNTABLE_DB": str(tmp_path / "t.db")}
    settings = load(environ, tmp_path, env_text)
    assert settings.test_auth
    assert settings.database == str(tmp_path / "t.db")
    assert settings.team_timezone == "Europe/London"


def test_test_mode_defaults_to_the_local_file(tmp_path):
    settings = load({"ACCOUNTABLE_TEST_AUTH": "1", "TEAM_TIMEZONE": "Europe/London"}, tmp_path)
    assert settings.database.replace("\\", "/") == "data/accountable.db"


def test_test_mode_refuses_a_postgres_url(tmp_path):
    environ = {"ACCOUNTABLE_TEST_AUTH": "1", "TEAM_TIMEZONE": "Europe/London", "ACCOUNTABLE_DB": GOOD["DATABASE_URL"]}
    with pytest.raises(SettingsError) as error:
        load(environ, tmp_path)
    assert "hunter2" not in str(error.value)
