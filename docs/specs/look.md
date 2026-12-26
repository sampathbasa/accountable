# Spec: Look, words and layout

Part of the Accountable spec. The index is in `docs/spec.md`. The page-level layout of the dashboard and the pipeline is in their own files, the sign-in screen and your menu are in `docs/specs/accounts.md`, and the search results are in `docs/specs/search.md`.

The look follows the brand skill in `.kiro/skills/brand/SKILL.md`, which takes priority over general design guidance, and the chosen mockup, direction 2 "Stage colors" in `docs/mockups/2-stage-colors/` (section 2.12).

## Decisions

3. **Google Fonts is another site to depend on.** The brand names Google Fonts, but the tests and `npm run dev:test` must work offline, and the app shouldn't wait on another site for its text.
   - **Decision:** install the same three fonts as npm packages (Fontsource) and serve them with the app.

4. **Cerulean and Raspberry are too light behind small white text.** White on Cerulean is 3.96:1 and white on Raspberry is 3.62:1, below the 4.5:1 that small text needs.
   - **Decision:** buttons, badges and small text use darker shades: Cerulean `#0E789A` (5.03:1) and Raspberry `#C63A5C` (5.05:1). Large shapes such as chart series and stage stripes keep the brand colors. Section 2.1 lists every shade.

12. **Six stages, five brand colors.** The brand gives five colors for things side by side, and Raspberry means alert.
    - **Decision:** New is Sea Green, Qualified is Marigold, Proposal is Coral and Negotiation is Cerulean. Won is Midnight and Lost is a grey taken from Sea Mist. Raspberry is kept for late deals and overdue follow-ups.

## 2. Design

### 2.1 Look

**Fonts** (installed with Fontsource, decision 3)

- Instrument Sans for headings and body. Page titles 28px semibold, section titles 18px semibold, body 14px, table text 14px, labels 12px.
- Instrument Serif for the one line of tagline under the logo in the sidebar: "Every customer, every deal."
- JetBrains Mono for money, percentages, counts, dates in tables and IDs. Numbers in tables are right-aligned.

**Colors**

Each color is a token, defined once per mode (section 2.5). Light mode is the default. Dark mode follows the brand's dark surfaces: a `#04232E` page, black panels and Sea Mist `#CDD8DB` ink.

| Use | Light mode | Dark mode |
|---|---|---|
| Page background | `#F0F4F5` | `#04232E` |
| Panels and dialogs | White, 18px rounded corners, no outline, a soft shadow (`0 1px 3px rgba(7,59,76,0.08)`) | Black, the same corners, no outline, shadow `0 1px 3px rgba(0,0,0,0.4)` |
| Cards and column headers | 14px rounded corners | The same |
| Text | Midnight `#073B4C` | Sea Mist `#CDD8DB` (11.24:1 on the page, 14.44:1 on panels) |
| Secondary text | Midnight at 65% | Sea Mist at 65% (5.51:1 on the page, 6.14:1 on panels) |
| Primary button | Midnight `#073B4C`, white text, fully rounded | Sea Mist, Midnight text (8.30:1) (decision 16) |
| Secondary button | White, Midnight text, fully rounded | Sea Mist at 12%, Sea Mist text (8.42:1 or more) |
| Danger button (Delete) | Raspberry dark `#C63A5C`, white text | The same (5.05:1) |
| Active filter tab | Midnight, white text | Sea Mist, Midnight text |
| Links and focus rings | Cerulean dark `#0E789A` | Cerulean light `#5CB8D8` (7.24:1 on the page) |
| Late and overdue | Raspberry dark `#C63A5C` text, Raspberry `#EF476F` at 12% behind badges and date tiles | Raspberry light `#F47D99` text, Raspberry at 20% behind badges and date tiles (5.37:1 or more) |
| Table row hover | `#F0F4F5` | `#04232E` |
| Form fields | White, outlined in Midnight at 18% | Black, outlined in Sea Mist at 25% |
| Menus | White | Black, with a Sea Mist ring at 25% so a menu stands out from the black panel under it |
| Dialog backdrop | Midnight at 35% | Black at 60% |
| Messages | Midnight, white text. Errors are white with Midnight text and a Raspberry ring | Sea Mist, Midnight text. Errors are black with Sea Mist text and a Raspberry ring |
| Pipeline columns and cards | Columns white at 70% over the page, white cards | Columns black at 40% over the page, black cards |
| Lifted card and drop outline | Shadow `0 12px 28px rgba(7,59,76,0.18)`, dashed outline in Midnight at 25% | Shadow `0 12px 28px rgba(0,0,0,0.6)`, dashed outline in Sea Mist at 30% |
| Sidebar | A white panel that floats 16px from the page edges. Menu text in Midnight at 65%. The current page is a Sea Green block with Midnight text | A black panel in the same place. Menu text in Sea Mist at 65%. The current page is the same Sea Green block with Midnight text |
| Logo | A ring in the four open stage colors, with "Accountable" beside it | The same ring, with "Accountable" in Sea Mist |
| Top bar (section 2.3) | No panel and no line under it: the search box and the initials button sit straight on the page background | The same |
| Search box | Styled like a form field, fully rounded, with a search icon in secondary text | The same, in the dark form field style |
| Search results | The menu style, with the table row hover shade behind the chosen result | The same, in the dark menu style |
| Initials button (R14.9) | Sea Green circle, Midnight initials, 14px semibold (6.40:1) | The same (6.40:1) |
| Theme choice (R13.1) | In your menu, styled like the other menu items, with a check beside the current option | The same |
| Sign-in screen | A white panel in the middle of the light page | A black panel in the middle of the dark page |
| "Added by" lines (R14.8) | 12px, secondary text | The same |

Shades for small text and small shapes (decision 17). In light mode they're darker, for white and the light page. In dark mode they're lighter, for black and the dark page. Each is at least 4.5:1 on its mode's page background, which is the harder of the two surfaces:

| Brand color | Light mode | Dark mode |
|---|---|---|
| Sea Green `#06D6A0` | `#037E5E` | `#5CE5BF` (10.44:1) |
| Marigold `#FFC145` | `#8C6A25` | `#FFD47F` (11.65:1) |
| Coral `#F78C6B` | `#A35C46` | `#F9A68C` (8.45:1) |
| Cerulean `#118AB2` | `#0E789A` | `#5CB8D8` (7.24:1) |
| Raspberry `#EF476F` | `#C63A5C` | `#F47D99` (6.41:1) |

**Stage colors** (decisions 12 and 16)

| Stage | Color | Badge, light mode | Color, dark mode | Badge, dark mode |
|---|---|---|---|---|
| New | Sea Green | Sea Green at 20%, `#037E5E` text | Sea Green | Sea Green at 20%, `#5CE5BF` text (6.73:1) |
| Qualified | Marigold | Marigold at 25%, `#8C6A25` text | Marigold | Marigold at 25%, `#FFD47F` text (6.53:1) |
| Proposal | Coral | Coral at 20%, `#A35C46` text | Coral | Coral at 20%, `#F9A68C` text (6.11:1) |
| Negotiation | Cerulean | Cerulean at 15%, `#0E789A` text | Cerulean | Cerulean at 25%, `#5CB8D8` text (5.20:1) |
| Won | Midnight | Midnight, white text | Sea Mist `#CDD8DB` | Sea Mist, Midnight text (8.30:1) |
| Lost | Grey `#9DB0B6` | Grey at 25%, Midnight text | Dark grey `#5F7680` | Dark grey at 35%, Sea Mist text (7.56:1) |

The dark mode badge ratios are measured over the page background. Over black panels and cards, they're higher.

Light mode had a few pairs under 4.5:1 before dark mode was added, and R13.7 keeps them as they were: secondary text (4.09:1 on the page, 4.28:1 on white), the late badge (3.94:1 over the page), and the New, Qualified, Proposal and Negotiation badges (3.82:1 to 4.42:1). `styles/tokens.test.ts` lists them, so a new shortfall still fails.

**Contact status badges:** Lead in Marigold, Qualified in Cerulean, Customer in Sea Green, using the badge shades above for the mode.

**Solid stage blocks:** the ribbon, the funnel and the pipeline's column headers are filled with the stage color. Text on New, Qualified and Proposal is Midnight in both modes (6.40:1 or more). Negotiation blocks use the darker Cerulean `#0E789A` with white text (5.03:1) in both modes. In light mode, Won blocks are Midnight with white text and Lost blocks are grey with Midnight text (5.36:1). In dark mode, Won blocks are Sea Mist with Midnight text (8.30:1), and Lost blocks are dark grey `#5F7680` with white text (4.78:1). All text keeps at least 4.5:1.

**Charts:** revenue won line in Sea Green with a light Sea Green fill under it (the one gradient on the dashboard), in both modes. Won bars in Sea Green, lost bars in the mode's Lost grey. The funnel is drawn as a funnel: one band per stage from New to Won, each wider at the top than the bottom, with its value, deal count and percentage carried on beside it. The funnel's bands use the mode's stage colors, and the lines between them are the panel color. Gridlines in the text color at 8% in light mode and 10% in dark mode. Axis labels in JetBrains Mono, 12px, in secondary text. The marker for this month on the revenue line is in the text color. Chart tooltips use the mode's panel, text and shadow. In light mode they keep Recharts' grey outline and each line in its series color, as before. In dark mode they have a Sea Mist ring at 25%, like menus, and every line is in the text color, since the dark Lost grey is 4.39:1 on black.

**Icons in recent activity and timelines:** the small round icon behind a stage change is Sea Green for a move to Won, the mode's Lost grey at 35% for a move to Lost, and Marigold at 30% for any other move. In light mode that grey is `#9DB0B6`, as today, and in dark mode it's `#5F7680`.
**Avoid:** borders along one edge of a panel, a line across the top of the page, and gradients beyond the one under the revenue line.

### 2.2 Words

- Plain business English, short labels, no exclamation marks.
- Money always shows its currency: `US$12,500`, or `US$12.5k` and `US$1.2M` on charts and cards. Cents are shown only in forms.
- Dates show as `9 Dec 2026`. Times as `14:30`. Recent items say "Today", "Yesterday" or the date. All of them are in the team's time zone (R1.6).
- People are shown by their email address, such as `sam@acme.com`, and by their initials (R14.10). There are no display names.
- Buttons say what they do: "Add deal", "Log activity", "Delete organization", "Save", "Cancel".
- Errors say what's wrong and what to do, for example "Enter a name for the deal".
- Empty states say what's missing and offer the action, for example "No activities yet" with "Log activity".

### 2.3 Layout

- A sidebar on the left, 224px wide, as a panel 16px in from the page edges: the logo and tagline, then Dashboard, Pipeline, Deals, Contacts, Organizations, each with an icon.
- The main area starts with the top bar, 48px high, level with the top of the sidebar: the search box (R15.1) at the left and the initials button (R14.9) at the right. It has no panel and no line under it. The top bar is the same on every page, and isn't shown on the sign-in screen.
- Under the top bar, 24px down, the page title and its main buttons sit on one row, then the content, with 24px between panels.
- Tables sit in a panel. Rows are 48px high, with the mode's hover shade (section 2.1).
- Record pages have two columns: details on the left (360px), and linked records and the timeline on the right.
- Forms open in a dialog 520px wide. Required fields are marked "Required". Errors show under the field.
- Messages after an action (saved, deleted, move refused, the offer in R3.9) appear at the bottom right for 4 seconds, or 10 seconds for R3.9.

**Phone layout (820px wide and below).** The desktop layout above is unchanged wider than that.

- The sidebar becomes a fixed bar at the bottom of the screen: the five sections as icon-and-label links, each about 56px tall. The logo and tagline are not shown there. Content has room at the bottom so the bar never covers it, and messages appear above the bar.
- The top bar keeps the search box and the initials button; the search box takes the width that's left, and its results fit the screen.
- Panels stack in one column with 16px page padding. The page itself never scrolls sideways; tables and the pipeline board scroll sideways inside their own area instead.
- Record pages stack: details first, then linked records and the timeline.
- Dialogs fit within the screen with a small margin and scroll inside themselves. Form fields stack in one column.
- Touch targets are about 44px or taller, and form controls are 16px so iOS doesn't zoom when a field is focused.

### 2.12 Chosen mockup

On 2026-12-09 the user chose direction 2, "Stage colors", from the three in `docs/mockups/`. Its screenshots, `docs/mockups/2-stage-colors/dashboard.png` and `pipeline.png`, are the reference for how the dashboard and the pipeline should look. Sections 2.1 and 2.3 have been updated to match it. The mockup is light mode only. Dark mode has no mockup; section 2.1 and the brand skill's dark surfaces define how it looks.

**Why:** the stage colors make the pipeline easy to read at a glance. Each stage has one color, and it's the same on the dashboard's band of blocks, in the funnel and in the board's column headers. A salesperson can see where the value sits without reading the labels.

**What it changed in this spec:**

- The sidebar is a white floating panel instead of a Midnight one, and primary buttons are Midnight instead of Sea Green.
- The dashboard opens with one wide panel. Its figures sit above a ribbon of stage-colored blocks, which is the pipeline-by-stage visual (R6.5).
- The funnel is drawn as a funnel shape.
- The pipeline's column headers are solid blocks in the stage colors.

**Turned down:**

- Direction 1, "Ledger", which followed the first draft of this spec.
- Direction 3, "Today first", which had a dark follow-ups panel and a dense board.

Both stay in `docs/mockups/` for reference. The mockups' sample figures are for illustration only. The app's figures come from its own sample data (section 1.7).
