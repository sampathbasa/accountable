# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` that the change touches (found through the index in `docs/spec.md`) and the current change's `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra. Report any check the plan says is done by hand, such as the sign-off, that `docs/STATUS.md` doesn't record as done. Compare each claim about behavior with the code itself, not only with the plan, since the plan can be the stale one; report a plan that differs from the code as a fix to the plan.
- **Described by the spec:** flag any code that `docs/spec.md` and the area files in `docs/specs/` don't describe, so either the spec is updated or the code is removed. Also flag an area file the change affects but doesn't update, and a summary or index in `docs/spec.md` that no longer matches the area files.
- **Follows STANDARDS.md:** the change follows the coding standards in `docs/STANDARDS.md`.
- **Phone and desktop layout:** any change that touches layout or CSS is checked at phone width (about 390px: no sideways page scroll, navigation reachable, dialogs fit) and at desktop width (1440px: the desktop layout is unchanged), by test or screenshots recorded in `docs/STATUS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
