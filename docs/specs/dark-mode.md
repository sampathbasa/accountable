# Spec: Light and dark mode

Part of the Accountable spec. The index is in `docs/spec.md`. The colors for both modes are in `docs/specs/look.md` (section 2.1).

## Decisions

14. **Where the dark mode toggle sits.** The toggle has to be on every page.
    - **Decision:** a small icon button at the bottom of the sidebar, which is on every page. It names the mode it switches to (R13.1).
    - **Turned down:** the top of the sidebar, between the logo and the menu, and the title row of each page, which would change every page's header and crowd the pipeline's.

15. **Where the choice is remembered.** R1.4 keeps data in the database, but the mode is a setting of the screen, not business data.
    - **Decision:** the browser's localStorage (R13.2). It needs no backend change, `npm run seed` doesn't reset it, and the page can open in the right mode from the first paint.
    - **Turned down:** the backend database, which needs a settings table and an API route, is wiped by a reseed, and shows light mode until the setting arrives. Keeping it in both places was turned down as the most work for no gain on one computer.

16. **Midnight disappears in dark mode.** The brand's dark surfaces are a `#04232E` page and black panels. Midnight `#073B4C` is close to both, and light mode uses it for the Won stage, primary buttons, the active filter and messages.
    - **Decision:** in dark mode these become Sea Mist `#CDD8DB`, the brand's ink on dark backgrounds, with Midnight text. Won stays the neutral closed stage and stands apart from the four open stage colors. Lost moves to a darker grey, `#5F7680`, so Won and Lost don't look alike. White text is used on it, since Sea Mist on that grey is only 3.29:1.
    - **Turned down:** Sea Green primary buttons, which would look like the New stage.

17. **Small colored text on dark surfaces.** The darker shades in section 2.1 are made for white and the light page. On the dark page, Cerulean `#118AB2` is 4.13:1 and Raspberry `#EF476F` is 4.51:1, and the brand asks for lighter shades of Sea Green and Marigold on dark backgrounds.
    - **Decision:** dark mode uses a lighter shade of each of the five colors for text and small shapes (section 2.1). Large shapes such as chart series, stage blocks and the logo ring keep the brand colors in both modes.

## 1. Requirements

### 1.8 Light and dark mode

- **R13.1 Toggle.** A button at the bottom of the sidebar switches between light and dark mode on every page (decision 14). In light mode it shows a moon and says "Dark mode". In dark mode it shows a sun and says "Light mode". It can be reached and pressed with the keyboard, and shows the focus ring like any other button.
- **R13.2 Remembered.** The choice is kept in the browser's localStorage under `accountable-mode`, as `light` or `dark` (decision 15). A missing or unknown value means light mode. `npm run seed` and restarting the app don't change it. If localStorage can't be read or written, the app opens in light mode and the toggle still works until the page is reloaded.
- **R13.3 No flash.** A reload or a new tab opens in the saved mode from the first paint, with no flash of the other mode.
- **R13.4 In place.** Switching changes the whole screen at once, with no reload. The page, its search, sort and filters stay as they were. Dialogs and forms are modal, so the toggle can't be reached while one is open.
- **R13.5 Everywhere.** Dark mode covers every section and record page, tables, forms, dialogs, menus, messages, the charts and their tooltips, and the board while a card is dragged. Controls drawn by the browser, such as scrollbars, date pickers and checkboxes, follow the mode too.
- **R13.6 Contrast.** Dark mode follows the same rule as light mode: text is at least 4.5:1 against what it sits on. Section 2.1 gives the ratios.
- **R13.7 Light mode unchanged.** Light mode looks exactly as it did before dark mode was added, apart from the toggle.
- **R13.8** The app doesn't follow the device's own dark mode setting. It always starts in light mode until the user picks dark.
