# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected, what the checks caught, and what had to be redone while building. Then read the earlier changes' sections in `docs/STATUS.md` and their commits, to see which of these happened before.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date, and repair any text that was written wrongly.
4. Note in this change's section of `docs/STATUS.md` what went wrong and what was added, so the next round can tell what has happened before.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
