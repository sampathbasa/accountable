"""Matching names for the top bar's search (R15.2, R15.3, decision 21). Pure Python, no database,
so SQLite and Postgres give the same results."""

MIN_LENGTH = 2
MAX_LENGTH = 200
LIMIT = 5


def match(rows: list[dict], text: str) -> tuple[list[dict], int]:
    """The first 5 rows whose "name" contains the text, and how many matched in all.

    Case is folded the Unicode way ("ß" matches "SS"). Names that start with the text come first.
    """
    needle = text.strip().casefold()
    if len(needle) < MIN_LENGTH:
        return [], 0
    found = [(row["name"].casefold(), row) for row in rows if needle in row["name"].casefold()]
    found.sort(key=lambda item: (not item[0].startswith(needle), item[0]))
    return [row for _, row in found[:LIMIT]], len(found)
