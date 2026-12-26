# Spec: Dashboard

Part of the Accountable spec. The index is in `docs/spec.md`.

## Decisions

5. **"How much value reaches each stage" can be read two ways.** It could mean the value sitting in each stage now, or the value of every deal that ever got as far as that stage.
   - **Decision:** the second reading, which is what a funnel shows. Each deal counts at every stage up to the furthest one it reached, taken from its stage history. A won deal counts at every stage and at Won. A lost deal counts up to the stage it was in when it was lost. The funnel covers deals added in the last 12 months.
   - **Turned down:** showing the value in each open stage now, matching the pipeline's column totals. It's simpler, but it isn't a funnel.

## 1. Requirements

### 1.6 Screens

#### Dashboard (`/`)

- **R6.1** Four figures across the top:
  - Open pipeline: total value of open deals, and how many.
  - Expected revenue: total expected revenue of open deals.
  - Won this month: revenue won this calendar month, and how many deals.
  - Follow-ups due: how many are overdue, and how many are due in the next 7 days.
- **R6.2** Revenue won, a line chart: revenue from deals won in each of the last 12 calendar months, including this one, by close date.
- **R6.3** Deals won and lost, a bar chart: the number of deals won and lost in each of the same 12 months, side by side.
- **R6.4** Sales funnel: value and number of deals reaching each stage from New to Won, as decision 5 describes, with the percentage carried from one stage to the next.
- **R6.5** Pipeline by stage: a ribbon in the top panel with one block per open stage, sized by its value and filled with its stage color. Each block shows the stage and its value, and under it the number of deals and the expected revenue. Clicking a block opens the pipeline.
- **R6.6** Follow-ups: overdue ones first, oldest first, then upcoming ones, soonest first. Each shows the date as a small tile, the description and the contact or deal it's for. Overdue tiles are in Raspberry. The panel's header has two counts, "4 overdue" and "6 this week", that filter the list. A checkbox marks a follow-up done, and it leaves the list.
- **R6.7** Recent activity: the 10 newest activities and stage changes, newest first, each linking to its contact or deal.
- **R6.8** Every figure links to the screen behind it.

## 2. Design

### 2.3 Layout

**Dashboard grid**, top to bottom, as in `docs/mockups/2-stage-colors/dashboard.png`:

1. One wide panel. Open pipeline is the largest figure, 40px, with its deal count. Expected revenue sits beside it. Won this month and Follow-ups due ("4 / 6", overdue in Raspberry) are on the right. The pipeline-by-stage ribbon (R6.5) runs under them across the full width.
2. Revenue won (half) beside the Sales funnel (half).
3. Deals won and lost, Follow-ups and Recent activity, a third each.

On a phone (820px wide and below) the halves and thirds stack in one column in the same order, the top figures wrap, the pipeline-by-stage ribbon becomes a two-column grid of stage blocks, and the funnel's figures stay beside its chart, one row per stage band, and each stage label shrinks to fit inside its band. The follow-up and recent activity lists show in full instead of scrolling inside their panels.

### 2.7 API

| Method and path | Does |
|---|---|
| `GET /dashboard` | Every figure in R6.1 to R6.7 in one reply |
