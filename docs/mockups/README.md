# Mockups of the dashboard and pipeline

There are three design directions, each with a dashboard and a pipeline. They all use the same sample data, `shared/data.js`, with today as Wednesday 9 December 2026, so the figures match from screen to screen. Each HTML file has a screenshot beside it, taken with Playwright at 1440×900.

To open them, serve this folder (for example `python -m http.server` from `docs/mockups/`) and visit `1-ledger/dashboard.html` and the other files. The mockups load the fonts from Google Fonts. The app itself will bundle them (spec concern 3).

## 1. Ledger (`1-ledger/`)

This direction follows spec section 2.3 exactly: a 240px Midnight sidebar, and the dashboard grid in the spec's order.

- **Dashboard:** the four figures share one strip. Below them sit revenue won beside the follow-ups, then the funnel beside deals won and lost, then pipeline by stage beside recent activity. The funnel is a set of centred bars.
- **Pipeline:** soft grey-green columns with white cards. Each card shows the organization, deal, value, probability and close date. One card is shown mid-drag over Negotiation.

## 2. Stage colors (`2-stage-colors/`), chosen on 2026-12-09

The stage colors do most of the work here, on a white floating sidebar.

- **Dashboard:** it opens with the open pipeline as a ribbon of colored blocks sized by value. This ribbon also serves as the pipeline-by-stage visual. The funnel is drawn as a real funnel shape. Follow-ups show date tiles.
- **Pipeline:** each column header is a solid block in its stage color with large totals. The value leads each card. A lifted card shows the drop place.
- **Differences from the spec:** the sidebar is white instead of Midnight, and pipeline by stage has no chart of its own.

## 3. Today first (`3-today-first/`)

This direction is built around a salesperson's day, with a narrow Midnight icon rail.

- **Dashboard:** the page title is the date. A dark Midnight panel holds the follow-ups list (overdue first) beside the four figures and the revenue chart. The funnel, the charts and a timeline of recent activity sit below it.
- **Pipeline:** a dense board. Each deal takes two lines, so long columns fit on one screen. A dark bar shows the board totals with a stacked stage bar. One card shows keyboard focus (R10.9). A message shows the "Make Tomás Reyes a customer" offer from R3.9.
- **Differences from the spec:** a 76px icon rail replaces the 240px sidebar, and the tagline isn't shown.
