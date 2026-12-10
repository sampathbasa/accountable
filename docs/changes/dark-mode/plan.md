# Plan: dark mode

This plan builds what `intent.md` asks for and what `docs/spec.md` now describes: decisions 14 to 17, section 1.8 (R13.1 to R13.8), and the dark mode columns in section 2.1. Section numbers below refer to the spec.

The work has two halves. The first moves every color into `styles/tokens.css` without changing light mode by a pixel. The second adds the dark values, the toggle and the tests. Light mode is checked against screenshots taken before any change.

No new dependencies. CSS variables, a small inline script and `localStorage` cover everything.

## Files that change

### New files

| File | What it holds |
|---|---|
| `frontend/src/lib/mode.ts` | `readMode()`, `saveMode()` and `applyMode()`. The `accountable-mode` key and the `light` and `dark` values. Reading returns `light` for a missing or unknown value, or when `localStorage` throws. Saving ignores a `localStorage` that throws (R13.2) |
| `frontend/src/lib/mode.test.ts` | Unit tests for `mode.ts` |
| `frontend/src/components/ModeToggle.tsx` | The sidebar button (R13.1): a moon and "Dark mode" in light mode, a sun and "Light mode" in dark mode, using Lucide's `Moon` and `Sun` |
| `frontend/src/components/ModeToggle.test.tsx` | Unit tests for the toggle |
| `frontend/src/styles/tokens.test.ts` | Reads `tokens.css` and checks the contrast of every text color pair in section 2.1, in both modes (R13.6) |
| `frontend/src/styles/no-color-literals.test.ts` | Scans `frontend/src` and fails if a color value (`#…`, `rgb(`, `rgba(`, `hsl(`) appears anywhere except `tokens.css` and test files. This keeps colors in one place (intent constraint 3) |
| `e2e/dark-mode.spec.ts` | End-to-end tests for the toggle, reload, no flash and coverage |
| `e2e/light-unchanged.spec.ts` | Temporary. Compares light mode against the screenshots taken in phase 0. It's skipped unless `LIGHT_BASELINE` is set, and it's deleted in phase 6 |
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` | The screenshots for success criterion 3, at 1440×900 |

### Changed files

| File | Change |
|---|---|
| `frontend/index.html` | An inline script in `<head>`, before the app's script. It reads `accountable-mode`, sets `data-mode="dark"` on `<html>` when that's the value, and is wrapped in `try` so a failing `localStorage` leaves light mode (R13.3) |
| `frontend/src/styles/tokens.css` | Semantic tokens for every use in section 2.1, such as `--button-primary-bg`, `--toast-bg`, `--field-border`, `--backdrop`, `--column-bg`, `--stage-won-solid` and `--stage-new-badge-text`. The light values stay on `:root`, equal to today's. The dark values go under `:root[data-mode="dark"]`, with `color-scheme: dark`. `:root` gets `color-scheme: light` |
| `frontend/src/styles/global.css` | Nothing, unless phase 1 finds a literal there |
| `frontend/src/lib/stages.ts` | `STAGE_COLORS` holds `var(--stage-…)` references instead of hex values, so badges, pills, the ribbon, the funnel and column headers follow the mode |
| `frontend/src/lib/stages.test.ts` | Checks that each stage maps to its own tokens, instead of pinning hex values. The values themselves are covered by `tokens.test.ts` |
| `frontend/src/components/Sidebar.tsx`, `Sidebar.module.css` | The sidebar becomes a flex column, and `ModeToggle` sits at the bottom with `margin-top: auto`, styled like the menu links |
| `frontend/src/components/Logo.tsx` | The ring's four strokes use the stage tokens |
| `frontend/src/components/Button.module.css` | Primary, secondary, danger and quiet buttons, and their hover shades, use tokens (today `#fff`, `#0a4d63` and `#ad2f4e` are literals) |
| `frontend/src/components/Toaster.module.css` | Message, error message and close-button hover use tokens |
| `frontend/src/components/Dialog.module.css` | The backdrop uses `--backdrop` |
| `frontend/src/components/Field.module.css`, `ActivityForm.module.css`, `SearchBox.module.css` | Field background and outline use tokens |
| `frontend/src/components/RowMenu.module.css` | Menu background uses `--panel` |
| `frontend/src/components/FilterTabs.module.css` | The active tab uses `--tab-active-bg` and `--tab-active-text` |
| `frontend/src/components/StageControl.module.css` | The white ring becomes `--panel` |
| `frontend/src/components/Timeline.module.css` | The Lost icon background uses a token |
| `frontend/src/pages/pipeline/Pipeline.module.css` | Column background, cards, card shadow, the lifted card and the dashed drop outline use tokens |
| `frontend/src/pages/dashboard/RevenueChart.tsx` | The line, gradient stops, gridlines, axis labels, this month's marker and the tooltip use tokens |
| `frontend/src/pages/dashboard/WonLostChart.tsx` | The bars, legend swatches, gridlines, tooltip cursor and tooltip use tokens |
| `frontend/src/pages/dashboard/SalesFunnel.tsx` | The lines between bands use `--panel`, and the tooltip uses tokens if it has one |
| `frontend/src/pages/dashboard/RecentActivity.tsx` | The stage-change icon backgrounds move from inline literals to tokens |
| `frontend/src/components/Layout.test.tsx` | Checks that the toggle is in the sidebar |
| `e2e/screenshots.spec.ts` | Also saves the dashboard and the pipeline in dark mode |
| `.gitignore` | Temporary: ignores `e2e/light-unchanged.spec.ts-snapshots/` from phase 0 to phase 6 |
| `docs/spec.md` | Corrections found while building, if any (see the risks) |
| `docs/STATUS.md` | The dark mode change and its tests |

Recharts draws SVG, and Chrome accepts `var(--…)` in SVG `fill`, `stroke` and `stop-color`. That lets the charts use the same tokens as the CSS, with no JavaScript reading of colors. Recharts' default tooltip draws a white box with inline styles, so each chart passes `contentStyle`, `labelStyle` and `itemStyle` that use the tokens.

The favicon (`frontend/public/favicon.svg`) stays as it is. It's drawn by the browser's tab bar, not the page.

## Order of work

Each phase ends with `npm run check:quick` passing. Phases 1 and 3 also end with the light mode comparison passing.

### Phase 0: light mode baseline

1. On the unchanged code, write `e2e/light-unchanged.spec.ts`. In light mode, it takes `toHaveScreenshot` images of:
   - the dashboard and the pipeline
   - each table page
   - one organization, contact and deal page
   - an open deal form and an open delete dialog
   - an open row menu
   - a message after a save
   - a card being dragged
2. Run it with `LIGHT_BASELINE=1` and `--update-snapshots` to save the baseline images. Playwright keeps them in `e2e/light-unchanged.spec.ts-snapshots/`. Add that folder to `.gitignore` for the length of the change, and take the line out again in phase 6. They depend on today's date through the sample data, so they're only valid for comparisons made on the same day. Retake them on the unchanged code if a later comparison runs on another day.
3. The sidebar is masked in every image, since phase 3 adds the toggle to it. A separate image of the sidebar's logo and menu, without the bottom part, keeps the rest of the sidebar checked.

### Phase 1: every color into tokens, light mode only

1. Add the semantic tokens to `tokens.css`, with today's light values.
2. Replace every color literal in the files listed above with its token: the 26 in CSS Modules, plus `stages.ts`, the charts, `Logo.tsx` and `RecentActivity.tsx`.
3. Rewrite `stages.test.ts`.
4. Add `no-color-literals.test.ts`. It should fail before step 2 is finished and pass after.
5. Run the light comparison. Every image must match the baseline exactly, with Playwright's `maxDiffPixels: 0`.

### Phase 2: dark values

1. Add the `:root[data-mode="dark"]` block to `tokens.css` with every dark value in section 2.1, and `color-scheme` for both modes.
2. Add `tokens.test.ts`. It parses both blocks, blends semi-transparent colors over the surface they sit on, and checks every text pair in section 2.1 at 4.5:1 or more.
3. Check by eye by setting the attribute in DevTools. The toggle doesn't exist yet.

### Phase 3: mode logic and the toggle

1. Write `lib/mode.ts` with its tests first.
2. Add the inline script to `index.html`. It can't import `mode.ts`, so it repeats the key and the values. A test in `mode.test.ts` reads `index.html` and checks that it uses the same key and values, so the two can't drift apart.
3. Write `ModeToggle.tsx` with its tests, and put it at the bottom of the sidebar.
4. Run the light comparison again, with the sidebar's bottom part masked.

### Phase 4: dark mode on every screen

1. Walk every section, record page, form, dialog, menu, message, chart tooltip and a dragged card in dark mode, at 1440×900 and 1280×800.
2. Fix what's missed: Radix portals, the dnd-kit drag overlay, Recharts tooltips and hover cursors, native date inputs and checkboxes, scrollbars, autofill backgrounds. Radix and dnd-kit render under `<body>`, so the attribute on `<html>` reaches them. Check it anyway.
3. Each fix goes through a token. `no-color-literals.test.ts` keeps it honest.

### Phase 5: end-to-end tests and screenshots

1. Write `e2e/dark-mode.spec.ts`. The Proof section lists its tests.
2. Extend `e2e/screenshots.spec.ts` to both modes.
3. Copy the four 1440×900 images into `docs/changes/dark-mode/` once, by hand. The test writes to `test-results/`, not `docs/`. The images change every day with the sample data, so writing them on every run would leave the tree dirty after each `npm run check`.

### Phase 6: finish

1. Run the light comparison a last time, then delete `e2e/light-unchanged.spec.ts`, its images and its `.gitignore` line.
2. Run `npm run check`.
3. Do the sign-off in section 2.11 in both modes, and note in `docs/STATUS.md` what was checked.
4. Update `docs/spec.md` with anything that changed while building, and `docs/STATUS.md` with the change.
5. At Deploy, follow `docs/IMPROVE.md` after the review fixes and before the merge.

## Risks

| Risk | What it would do | How the plan handles it |
|---|---|---|
| Moving colors into tokens changes light mode by mistake | Breaks intent constraint 2 and R13.7, possibly in a place nobody looks | Phase 0 baseline and a pixel-exact comparison after phases 1 and 3, covering dialogs, menus, messages and a dragged card as well as pages |
| The baseline images drift with the date | The sample data is worked out from today, so a comparison on another day fails for the wrong reason | Take the baseline and run the comparisons on the same day, or retake the baseline on the unchanged code from `git stash` or a worktree |
| A color is missed in a corner, such as an autofill background, a hover shade or a focus ring on a dark panel | Dark mode looks broken in one place | `no-color-literals.test.ts` catches literals in our code. Phase 4's walk-through catches what libraries and the browser draw. `color-scheme` handles native controls |
| `var()` in SVG attributes doesn't work for one Recharts element | That part of a chart stays in light colors | Phase 4 checks each chart in dark mode. If one element ignores `var()`, it gets its color through a CSS class instead |
| The inline script and `mode.ts` drift apart | The page opens in one mode and the toggle thinks it's in the other | The `mode.test.ts` check that reads `index.html`, and the end-to-end no-flash test |
| Flash of light mode on load | Breaks R13.3 | The script runs in `<head>` before any styles or app code. An end-to-end test blocks the app's JavaScript and checks the page is already dark |
| `localStorage` is blocked | A throw would stop the app from starting | Both the script and `mode.ts` catch it and fall back to light mode. Covered by unit tests |
| The spec asks for something that can't happen | R13.4 says an open dialog stays open while switching. Radix dialogs are modal, so the sidebar toggle can't be reached while one is open | Test what can happen: the page, URL, search, sort and filters are kept. Correct R13.4 in phase 6 to say that switching keeps the page, its search, sort and filters as they were |
| The 80% coverage floor | New code without tests lowers coverage | Every new module comes with its tests in the same phase |
| Dark values look wrong to the user, since there's no dark mockup | Rework late in the change | Phase 2 ends with a look in the browser. Show the user the dashboard and pipeline in dark mode then, before phases 3 to 5 |

## Proof

Each success criterion in `intent.md` maps to a check:

1. **`npm run check` passes.** It's run in phase 6, and CI runs it on every push.
2. **The toggle works and is remembered after a reload.** `e2e/dark-mode.spec.ts`, below.
3. **Screenshots in both modes.** Phase 5 saves them in `docs/changes/dark-mode/`.

### Unit tests (Vitest)

**`lib/mode.test.ts`**

- `readMode()` returns `light` when nothing is stored.
- `readMode()` returns `dark` when `dark` is stored, and `light` when `light` is stored.
- `readMode()` returns `light` for an unknown value such as `blue` or an empty string.
- `readMode()` returns `light` when `localStorage.getItem` throws.
- `saveMode()` stores the value under `accountable-mode`.
- `saveMode()` doesn't throw when `localStorage.setItem` throws.
- `applyMode('dark')` sets `data-mode="dark"` on `<html>`, and `applyMode('light')` removes it.
- `index.html`'s inline script uses the same key and values as `mode.ts`.

**`components/ModeToggle.test.tsx`**

- In light mode, the button is named "Dark mode" and shows the moon.
- Clicking it switches to dark mode: the button is named "Light mode", `<html>` has `data-mode="dark"`, and `dark` is stored.
- Clicking again switches back and stores `light`.
- It can be pressed with Enter and with Space.
- It starts in the mode already on `<html>`, so it agrees with the inline script.

**`components/Layout.test.tsx`** (added to)

- The sidebar contains the mode toggle.

**`styles/tokens.test.ts`**

- Every token in the light block has a matching token in the dark block, and the reverse.
- In light mode, every text pair in section 2.1 is at least 4.5:1. For example: text and secondary text on the page and on panels, primary, secondary and danger button text, links, late text on its tint, each stage badge, each solid stage block's text, and the message text.
- In dark mode, the same pairs are at least 4.5:1, with semi-transparent colors blended over the page background, the harder of the two surfaces.
- The light values equal today's values in section 2.1, as a second guard on R13.7.

**`styles/no-color-literals.test.ts`**

- No file under `frontend/src` has a color value outside `styles/tokens.css` and test files.

**`lib/stages.test.ts`** (rewritten)

- Each stage maps to its own `--stage-…` tokens for solid, solid text, badge and badge text.

The existing unit tests for Badge, StageControl, Timeline, Toaster and the forms keep passing unchanged.

### End-to-end tests (Playwright)

**`e2e/dark-mode.spec.ts`**

- **Toggle and reload (success criterion 2).** Open the dashboard and see light mode: the button is named "Dark mode" and the page background is `#F0F4F5`. Click it and see dark mode: `<html>` has `data-mode="dark"`, the page background is `#04232E`, and the button says "Light mode". Reload and see dark mode is kept. Click it, reload and see light mode is kept.
- **Kept across pages and a new tab.** Switch to dark, go to each of the five sections through the sidebar, and see dark on each. Open a new page in the same context and see it start dark.
- **No flash (R13.3).** Store `dark`, block the app's JavaScript with `page.route`, and load the page. `<html>` already has `data-mode="dark"`, and the body background is `#04232E`.
- **Switching keeps the page (R13.4).** On Deals, filter to Open, sort by value and search for a name. Switch modes, then check the URL, the search box, the sort arrow and the rows are unchanged.
- **Unknown stored value (R13.2).** Store `blue` and load. The page opens in light mode.
- **Reseed keeps the choice (R13.2).** Switch to dark, run the seed, reload, and see dark.
- **Dark mode reaches every layer (R13.5).** In dark mode, check that each of these uses the dark panel color, with no white surfaces:
  - an open deal form and its backdrop
  - a row menu
  - a delete dialog
  - a message after a save
  - a chart tooltip on the revenue chart
  - a pipeline card while dragged
  - the computed `color-scheme` of a date input
- **Keyboard.** Tab to the toggle, see the focus ring, and press Enter to switch.

Every test runs under the existing console guard in `e2e/fixtures.ts`, so a console error or warning fails it.

**`e2e/screenshots.spec.ts`** (extended)

- Saves the dashboard and the pipeline at 1440×900 and 1280×800 in both modes, and checks that neither page scrolls sideways in either mode.

**`e2e/light-unchanged.spec.ts`** (temporary, phases 0 to 6)

- Pixel-exact light mode comparison against the phase 0 baseline, with the sidebar's bottom part masked. It's deleted before the merge, because the images depend on the date.

The existing end-to-end tests run unchanged in light mode. They prove the toggle doesn't affect the rest of the app.

### By hand

- The sign-off in section 2.11, in light mode and then dark mode.
- A look at the four screenshots in `docs/changes/dark-mode/` against section 2.1.
