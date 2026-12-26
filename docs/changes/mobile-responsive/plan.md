# Plan: mobile responsive layout

This plan builds what `intent.md` asks for. It is layout only: CSS media
queries at `max-width: 820px` in the existing CSS Modules, plus the spec and
harness doc updates the change touches. No component behavior, API or backend
code changes, and no new dependencies.

## Files that change

| File | Change |
|---|---|
| `frontend/src/components/Layout.module.css` | Phone: smaller main padding, room at the bottom for the navigation bar |
| `frontend/src/components/Sidebar.module.css` | Phone: the sidebar becomes a fixed bottom bar; logo and tagline hidden; five equal icon-and-label links, 56px tall |
| `frontend/src/components/TopBar.module.css`, `TopSearch.module.css` | Phone: search flexes to the available width; results popup fits the screen |
| `frontend/src/pages/dashboard/Dashboard.module.css` | Phone: halves/thirds stack, figures wrap, stage ribbon becomes a 2-column grid, funnel stacks, panel padding shrinks |
| `frontend/src/components/DataTable.module.css` | Phone: table keeps a minimum width and scrolls inside its panel; taller rows; toolbar search full width |
| `frontend/src/components/SearchBox.module.css`, `FilterTabs.module.css` | Phone: search full width; filter tabs scroll sideways without wrapping, taller touch targets |
| `frontend/src/pages/pipeline/Pipeline.module.css` | Phone: totals wrap; board columns are 78vw with scroll snapping; taller Add buttons |
| `frontend/src/components/Details.module.css`, `frontend/src/pages/RecordPage.module.css` | Phone: record layout stacks; related-record rows wrap |
| `frontend/src/components/Timeline.module.css` | Phone: larger follow-up checkbox; text keeps a readable width |
| `frontend/src/components/Dialog.module.css`, `Field.module.css`, `StageControl.module.css`, `ActivityForm.module.css` | Phone: dialog fits within the screen and scrolls; form rows stack; inputs 44px tall; actions wrap |
| `frontend/src/components/Button.module.css`, `RowMenu.module.css`, `UserMenu.module.css`, `Toaster.module.css` | Phone: 44px touch targets; messages sit above the bottom bar |
| `frontend/src/components/PageHeader.module.css` | Phone: title and actions stack and wrap |
| `frontend/src/pages/SignIn.module.css` | Phone: card padding fits small screens |
| `frontend/src/styles/global.css` | Phone: form controls at 16px so iOS does not zoom on focus; no sideways page scroll |
| `e2e/mobile.spec.ts` | New: phone-width checks (no sideways scroll, bottom navigation, pipeline columns, dialog fits) and desktop-width check that the sidebar is back |
| `docs/spec.md`, `docs/specs/look.md`, `docs/specs/tables.md`, `docs/specs/dashboard.md`, `docs/specs/pipeline.md` | Describe the phone layout; remove "a layout for phones" from not-yet list |
| `docs/STANDARDS.md`, `docs/REVIEW.md` | Responsive rules and a phone-width review check |
| `docs/STATUS.md`, `docs/IMPROVE.md` | Record the change, its tests, and the lesson |

## Order of work

1. Intent and plan (this folder), committed first.
2. Shell: layout, bottom navigation, top bar and search.
3. Screens: dashboard, tables, pipeline, record pages, dialogs and forms.
4. Touch targets and the remaining components.
5. `e2e/mobile.spec.ts`, then screenshots at 390px and 1440px in test mode.
6. Spec and harness docs, `npm run check:quick`, end-to-end where possible.

## Risks

| Risk | How the plan handles it |
|---|---|
| A media query changes the desktop layout | Every rule sits inside `max-width: 820px`; desktop screenshots at 1440px are compared by eye and the e2e desktop check asserts the sidebar layout |
| The fixed bottom bar covers content or messages | Main gets bottom padding; toasts are lifted above the bar on phones |
| Tables become unreadable if squeezed | They keep a minimum width and scroll inside their panel (decision 3) |
| Pipeline drag and drop fights column scrolling on touch | Preview feedback (26 Dec 2026): dragging selected card text and clipped at the right edge. Cards now refuse text selection/callout, sideways card moves drag (`touch-action: pan-y`), a grip handle with `touch-action: none` starts a drag the browser can't take over, columns are 72vw so the next stage peeks in, snapping is proximity and off while dragging, and the board auto-scrolls. Keyboard moves unchanged |
| iOS zooms when a small-font input is focused | Form controls are 16px at phone width |

## Preview feedback fixes (26 Dec 2026)

The user's phone test of the Render preview found three things, fixed on this
branch before merge: the sales funnel figures sat in a list under the chart
(they now stay beside it, one row per stage band, as on desktop); dragging a
pipeline card selected its text and clipped at the right screen edge (grip
handle, no text selection, drag auto-scroll, gentler snapping); and the screen
flickered in Safari (proximity snapping, `overflow-x: clip`, `100dvh`, and a
compositor layer for the fixed bottom bar). The re-test then found the
"Negotiation" label spilling outside its narrow funnel band: stage labels
now shrink to fit their band's middle width (wide bands keep 14px, so
desktop is unchanged) and the chart takes a larger share of the phone
panel beside the figures. The same re-test found Light still looking dark on the phone: the page now declares a `color-scheme` meta tag naming the chosen theme (both for System), so a phone browser's forced-dark cannot darken an explicit Light choice.
