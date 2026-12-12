"""R15.2, R15.3: matching names."""

from backend.app.search import match


def rows(*names):
    return [{"id": i, "name": name} for i, name in enumerate(names)]


def names(result):
    return [row["name"] for row in result[0]]


def test_case_is_ignored_including_accents_and_sharp_s():
    assert names(match(rows("École Polytechnique", "Straße Works"), "éCOLE")) == ["École Polytechnique"]
    assert names(match(rows("Straße Works"), "SS")) == ["Straße Works"]


def test_surrounding_spaces_are_trimmed():
    assert names(match(rows("Acme Corp"), "  acme ")) == ["Acme Corp"]


def test_names_starting_with_the_text_come_first_then_alphabetical():
    result = match(rows("Zed Acme", "Acme Zulu", "Beta Acme", "Acme Alpha"), "acme")
    assert names(result) == ["Acme Alpha", "Acme Zulu", "Beta Acme", "Zed Acme"]


def test_at_most_five_come_back_with_the_true_total():
    items, total = match(rows(*[f"Acme {n}" for n in range(8)]), "acme")
    assert len(items) == 5
    assert total == 8


def test_under_two_characters_gives_nothing():
    assert match(rows("Acme"), "a") == ([], 0)
    assert match(rows("Acme"), "  a ") == ([], 0)
