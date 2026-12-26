# Spec: Light and dark mode

Part of the Accountable spec. The index is in `docs/spec.md`. The colors for both modes are in `docs/specs/look.md` (section 2.1). The menu the theme choice sits in is in `docs/specs/accounts.md` (R14.9).

## Decisions

14. **Where the theme choice sits.** The choice has to be on every page, and it now has three options: Light, Dark and System.
    - **Decision:** in the menu under your initials, at the right of the top bar, which is on every page (R13.1). The menu has room for three options and shows which is chosen.
    - **Turned down:** the icon button at the bottom of the sidebar, used before, which switched between only two modes. The title row of each page, which would change every page's header and crowd the pipeline's.

15. **Where the choice is remembered.** R1.4 keeps data in the database, but the theme is a setting of the screen, not business data.
    - **Decision:** the browser's localStorage (R13.2), so the choice belongs to the browser, not the person. It needs no backend change, `npm run seed` doesn't reset it, and the page can open in the right mode from the first paint, even on the sign-in screen.
    - **Turned down:** keeping it with each person in the backend. It needs a settings table and an API route, and the page would show light mode until the setting arrived after sign-in.

16. **Midnight disappears in dark mode.** The brand's dark surfaces are a `#04232E` page and black panels. Midnight `#073B4C` is close to both, and light mode uses it for the Won stage, primary buttons, the active filter and messages.
    - **Decision:** in dark mode these become Sea Mist `#CDD8DB`, the brand's ink on dark backgrounds, with Midnight text. Won stays the neutral closed stage and stands apart from the four open stage colors. Lost moves to a darker grey, `#5F7680`, so Won and Lost don't look alike. White text is used on it, since Sea Mist on that grey is only 3.29:1.
    - **Turned down:** Sea Green primary buttons, which would look like the New stage.

17. **Small colored text on dark surfaces.** The darker shades in section 2.1 are made for white and the light page. On the dark page, Cerulean `#118AB2` is 4.13:1 and Raspberry `#EF476F` is 4.51:1, and the brand asks for lighter shades of Sea Green and Marigold on dark backgrounds.
    - **Decision:** dark mode uses a lighter shade of each of the five colors for text and small shapes (section 2.1). Large shapes such as chart series, stage blocks and the logo ring keep the brand colors in both modes.

## 1. Requirements

### 1.8 Light and dark mode

- **R13.1 Theme choice.** The menu under your initials (R14.9) has a Theme choice of Light, Dark and System, with a check beside the current one (decision 14). Choosing one applies it at once and leaves the menu open. Each option can be reached and chosen with the keyboard, and shows the focus ring like any other menu item.
- **R13.2 Remembered.** The choice is kept in the browser's localStorage under `accountable-mode`, as `light`, `dark` or `system` (decision 15). A missing or unknown value means light mode. It belongs to the browser: signing out, or signing in as someone else, keeps it. `npm run seed` and restarting the app don't change it. If localStorage can't be read or written, the app opens in light mode and the choice still works until the page is reloaded.
- **R13.3 No flash.** A reload or a new tab opens in the saved mode from the first paint, with no flash of the other mode. With System, that's the device's setting at the time. The sign-in screen follows the saved choice too.
- **R13.4 In place.** Switching changes the whole screen at once, with no reload. The page, its search, sort and filters stay as they were. Dialogs and forms are modal, so the menu can't be reached while one is open.
- **R13.5 Everywhere.** Dark mode covers every section and record page, the sign-in screen, the top bar, the search results, your menu, tables, forms, dialogs, menus, messages, the charts and their tooltips, and the board while a card is dragged. Controls drawn by the browser, such as scrollbars, date pickers and checkboxes, follow the mode too. The page declares a `color-scheme` meta tag naming the chosen theme (both modes for System), so a phone browser's forced-dark does not darken an explicit Light choice.
- **R13.6 Contrast.** Dark mode follows the same rule as light mode: text is at least 4.5:1 against what it sits on. Section 2.1 gives the ratios.
- **R13.7 Light mode unchanged.** Light mode looks exactly as it did before dark mode was added, apart from the top bar and your menu, which replace the sidebar's mode button, and the "Added by" lines (R14.8).
- **R13.8 System.** With System chosen, the app follows the device's light or dark setting, as the browser reports it. When the device changes, for example at sunset, the app changes with it at once, with no reload.
