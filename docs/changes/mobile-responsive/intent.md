# Intent: mobile responsive layout

## Problem

Accountable is a desktop layout. On a phone-width screen the sidebar stays
224px wide, dashboard panels squeeze and overlap, table columns truncate,
timeline text wraps into a narrow column, and dialogs are hard to reach.
`docs/spec.md` lists "a layout for phones" as not in Accountable yet. A sales
rep checking a deal or a follow-up away from their desk cannot use the app
comfortably.

## Proposed outcome

Every screen is usable at phone width (about 390px): navigation collapses to
a thumb-reachable bar, dashboard panels stack, tables scroll sideways inside
their panel instead of breaking the page, the pipeline board scrolls one
column at a time, record pages stack, and dialogs fit and scroll within the
screen. Touch targets are at least about 44px where the layout allows.

## Constraints

- The desktop experience is retained: above the mobile breakpoint the layout
  is the one described in `docs/specs/look.md` section 2.3 today.
- No behavior, data, API or backend changes. This is layout only.
- No new dependencies. CSS media queries in the existing CSS Modules cover it.
- Colors stay in `styles/tokens.css`; no new color literals.
- The existing checks keep passing, and the phone layout is proven by tests
  and screenshots, not only by eye.

## Decisions

1. **One breakpoint.** At 820px and below the phone layout applies; above it
   the desktop layout is unchanged. 820px is where the 224px sidebar plus a
   readable content column stops fitting.
2. **Navigation moves to the bottom.** On a phone the sidebar becomes a fixed
   bottom bar with the five sections as icon-and-label links. The logo and
   tagline are hidden there; the top bar keeps search and the user menu.
3. **Tables scroll, they don't shrink.** A table keeps a readable minimum
   width and scrolls sideways inside its panel, so no column is truncated
   and the page itself never scrolls sideways.
4. **The pipeline scrolls by column.** Each stage column is most of the
   screen width and the board snaps column by column, so one stage is read
   at a time and the next is a swipe away.

## Not in this change

- A native app, offline support or push notifications.
- New mobile-only features or a different information architecture.
- Deploying or merging: that waits for the user's review and a preview.

## Success criteria

1. `npm run check:quick` passes, and the end-to-end tests pass where the
   environment allows running them.
2. At 390px wide, no page scrolls sideways, navigation is reachable, and
   every section, a record page, a form dialog and the pipeline are usable.
3. At 1440px wide the desktop layout is unchanged.
4. Screenshots at phone and desktop widths are saved for the user's review.
