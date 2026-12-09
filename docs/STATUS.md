The project has not yet started building.

- `docs/intent.md` has been clarified through an interview: target user, data size, deletion rules, required fields, stage probabilities, activity links, date handling, the dashboard's follow-up window and sign-off. Deleting an organization is blocked while one of its contacts is the main contact on another organization's deal.
- `docs/spec.md` has the requirements and design for the MVP, following the brand skill. Its 12 concerns have been decided. When a deal is won, the app offers to make its main contact a customer.
- `docs/mockups/` has three design directions for the dashboard and pipeline, each with HTML and Playwright screenshots. The user chose direction 2, "Stage colors", and `docs/spec.md` (sections 2.1, 2.3 and 2.12) now follows it.

- `docs/plan.md` has the build plan, written to be buildable on its own: files that change, ten phases (0 to 9) with the database, API, rules, screens and seed data each phase needs, risks (what it could break, the riskiest step, options decided against) and the unit and end-to-end tests. Two reviews that read only the plan found gaps, which have been fixed. Deleting an organization keeps an activity that links one of its contacts to another organization's deal on that deal, with no contact (spec concern 13). No code has been written yet.
