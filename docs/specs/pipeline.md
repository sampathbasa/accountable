# Spec: Pipeline

Part of the Accountable spec. The index is in `docs/spec.md`. Deals themselves are in `docs/specs/deals.md`.

## Decisions

6. **The Won and Lost columns would fill up.** The sample data has about 40 won and 15 lost deals over the past year, and the board would keep every one of them.
   - **Decision:** the Won and Lost columns show deals closed in the last 90 days (R10.8 has the exact window), with a link to the rest in Deals. Their totals cover those 90 days and say so. The board's own totals count open deals only, as the intent says.

## 1. Requirements

### 1.6 Screens

#### Pipeline (`/pipeline`)

- **R10.1** One column per stage, left to right from New to Lost. Each column header shows the stage, the number of cards, total value and expected revenue.
- **R10.2** The board's header shows the total value and expected revenue of all open deals.
- **R10.3** Cards show the deal name, organization, value, probability and close date. A late card shows its close date in Raspberry with a "Late" badge.
- **R10.4** Dragging a card to another column moves the deal to that stage (R3.1 to R3.3). Dragging it within a column changes its place. A card can be dropped at any place in any column and stays there after a refresh.
- **R10.5** All totals change as soon as the card is dropped, before the server replies. If the server refuses the move, the card goes back and a message says why.
- **R10.6** Each column has an Add deal button that opens the deal form with that stage chosen. The new card goes to the top of the column.
- **R10.7** Clicking a card opens the deal's page.
- **R10.8** Won and Lost show deals with a close date from 90 days before today to 365 days after it (decision 6), with a link to the rest in Deals. A won or lost deal with no close date isn't shown. Each column reports how many of its deals are hidden.
- **R10.9** Cards can be moved with the keyboard too: focus a card, press Space, move with the arrow keys, press Space again. Up and down move the card within its column; left and right move it to the next column.

## 2. Design

### 2.3 Layout

**Pipeline board**, as in `docs/mockups/2-stage-colors/pipeline.png`:

- The header row has the page title, a small panel with the board's open value and expected revenue, the search box and Add deal.
- Six columns: the four open ones share the width equally, and Won and Lost are a little narrower, so all six fit at 1280px. Below that, the board scrolls sideways. On a phone (820px wide and below) each column is most of the screen width with the next column peeking in, and the board snaps gently column by column, so one stage is read at a time. Cards carry a grip handle there: dragging by the grip (or sideways on the card) moves the card without selecting its text, the board auto-scrolls while dragging, and a hint says so.
- Each column starts with a solid stage-colored header block. It shows the stage name, the card count, the total value in large JetBrains Mono, and the expected revenue. Won and Lost say "Last 90 days" instead.
- Open columns have an Add deal button straight under the header. Won and Lost end with a note linking to older deals in Deals.
- Cards are the panel color, white or black by mode, with the value and a probability pill in the stage's badge colors on the first line, then the deal name, the organization and the close date.
- While dragging, the card tilts slightly and lifts with a deeper shadow, and a dashed outline shows where it will drop.

### 2.6 Database

- `position` orders cards within a stage, starting at 0 at the top. A move renumbers the cards in the columns it touches.

### 2.7 API

| Method and path | Does |
|---|---|
| `POST /deals/{id}/move` | Body `{stage, index}`. Moves the deal to that stage and place on the board |
| `GET /pipeline` | Every column's cards in order, with column and board totals, and how many of each column's deals are hidden (R10.8) |

- A move's `index` counts the cards the board shows in that column, so hidden won and lost deals stay below them. A missing or negative `index` returns 422 with "Choose a place in the column".
