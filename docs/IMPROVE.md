# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected, what the checks caught, and what had to be redone while building. Then read the earlier changes' sections in `docs/STATUS.md` and their commits, to see which of these happened before. Check each review finding against the code before counting it, since a finding can be wrong.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date, and repair any text that was written wrongly. Check `docs/STATUS.md` for statements the git history has overtaken, such as "nothing is committed yet".
4. Note in this change's section of `docs/STATUS.md` what went wrong and what was added, so the next round can tell what has happened before.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.

Note from the mobile-responsive change: a layout check that measures sideways page scroll must not use `documentElement.scrollWidth` on pages with inner scroll areas (tables, the pipeline board), since their content counts toward it. Measure the body width, and check phone and desktop widths on every layout change (`docs/REVIEW.md`).
