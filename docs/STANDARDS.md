Follow these coding guidelines:

- Be thoughtful and careful about naming things so that code is expressive and easy to read
- Don't comment out unused code; delete it
- Favor short functions and methods with one purpose
- Make code readable so that only very short comments are needed, and mostly comment the why
- Clean abstractions with clear separation of concerns, but don't abstract before it's needed
- Avoid brittle tests that are tied to implementation specifics
Responsive layout:

- One breakpoint: phone rules live inside `@media (max-width: 820px)` in the component's CSS Module, and the desktop layout above it doesn't change.
- The page never scrolls sideways on a phone. Wide content (tables, the pipeline board) scrolls inside its own area with a readable minimum width.
- Touch targets on a phone are about 44px or taller, and form controls are 16px so iOS doesn't zoom on focus.
- A layout change is checked at phone width (about 390px) and desktop width (1440px), with screenshots or an end-to-end test, before it's called done.
