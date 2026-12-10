# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

1. **The toggle.** A small icon button at the bottom of the sidebar, so it's on every page. It shows a moon and says "Dark mode" in light mode, and shows a sun and says "Light mode" in dark mode.
2. **Remembering the choice.** The choice is kept in the browser's localStorage, so `npm run seed` doesn't reset it, and each browser profile has its own. The page opens in the saved mode from the first paint, with no flash of light mode.
3. **Surfaces.** Dark mode follows the brand skill: page background `#04232E`, black panels and cards, Sea Mist `#CDD8DB` text. Small text in Sea Green, Marigold, Coral, Cerulean and Raspberry uses lighter shades instead of the darker ones that light mode uses.
4. **Midnight in dark mode.** Midnight is too close to the dark page and panels to see. In dark mode, Won blocks and badges and primary buttons become Sea Mist `#CDD8DB` with Midnight text. Lost gets a darker grey than `#9DB0B6`, so Won and Lost stay apart. The other stages keep their brand colors for blocks and chart series.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.
- Saving the choice in the backend database.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
