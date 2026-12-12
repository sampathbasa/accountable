# Spec: Search

Part of the Accountable spec. The index is in `docs/spec.md`. The search box in the top bar, which finds any organization, contact or deal. The search boxes on each table and on the pipeline are in `docs/specs/tables.md` and `docs/specs/pipeline.md`, and stay as they are.

## Decisions

21. **Where search matches.** Search has to ignore case and give the same results on SQLite in the tests as on Postgres on Supabase. SQLite's `lower()` and `LIKE` ignore case only for the letters A to Z, while Postgres also handles letters such as É and Ü.
    - **Decision:** the backend reads the names of the organizations, contacts and deals and matches them in Python, with Unicode case folding, so both databases give the same results. With a few hundred records, reading the names takes a few milliseconds.
    - **Turned down:** matching in the database with `lower()` or `ILIKE`, which gives different results for accented names. Matching in the browser, which would need all three lists loaded on every page just to use the top bar.

## 1. Requirements

### 1.10 Search

- **R15.1 The box.** The top bar on every page has a search box that says "Search organizations, contacts and deals". It's empty when a page opens.
- **R15.2 What matches.** From 2 characters on, the search finds every organization, contact and deal whose name contains what's typed, anywhere in the name, ignoring case, including in letters such as É and Ü (decision 21). Spaces at either end are ignored. Only names are searched.
- **R15.3 Results.** As you type, a list drops down under the box, with up to 5 results under each of Organizations, Contacts and Deals, in that order. A group with no results isn't shown. Within a group, names that start with the search come first, then the rest, each part in alphabetical order. The part of each name that matches is in semibold.
- **R15.4 What a result shows.** An organization shows its industry. A contact shows their organization. A deal shows its organization and its stage badge. A line that would be empty is left out.
- **R15.5 More results.** A group with more than 5 results ends with "Show all {count} in {Organizations, Contacts or Deals}". It opens that table with the same search (R5.6), which can show a few more rows, since table search covers more columns than the name.
- **R15.6 Opening a result.** Clicking a result, or pressing Enter on it, opens that record's page, closes the list and empties the box.
- **R15.7 Keyboard.** The up and down arrows move through the results and the "Show all" links, Enter opens the one chosen, and Escape closes the list. A screen reader hears the box as a search with a list of suggestions.
- **R15.8 No results.** When nothing matches, the list says "No organizations, contacts or deals match "{search}"".
- **R15.9 Speed.** The list shows within half a second of the last key pressed, with the data in R1.5. A reply that comes back after a newer search started is thrown away, so the list always matches what's in the box.

## 2. Design

### 2.3 Layout

- The search box is 400px wide, at the left of the top bar, with a search icon inside it on the left.
- The list opens under the box, 480px wide, in the menu style (section 2.1). It's at most 480px tall and scrolls beyond that.
- Group names are labels, 12px semibold in secondary text. Each result is 44px high, the name on the first line and the industry, organization or stage on the second, in secondary text. The result chosen with the keyboard or the mouse has the table row hover shade.
- The list closes when the box loses focus or a page opens.

### 2.7 API

| Method and path | Does |
|---|---|
| `GET /search?q={text}` | Up to 5 organizations, 5 contacts and 5 deals whose names contain the text (R15.2), in the order R15.3 gives, with how many each group has in all. Each organization comes with its industry, each contact with their organization's name, and each deal with its organization's name and its stage. Text shorter than 2 characters after trimming gives empty groups. Text longer than 200 characters gets 422 with "Search for 200 characters or fewer" |
