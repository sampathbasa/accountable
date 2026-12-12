# Spec: Deals

Part of the Accountable spec. The index is in `docs/spec.md`. Shared rules are in `docs/specs/data.md`: the general field rules (1.3), the delete dialog and transaction (1.5), and how data is stored and sent (2.6 and 2.7). The board is in `docs/specs/pipeline.md`.

## Decisions

7. **The close date of a won or lost deal.** A deal has an "expected or actual close date", and something has to say when it becomes the actual one.
   - **Decision:** when a deal moves to Won or Lost, its close date becomes today. It can still be edited. When a won or lost deal moves back to an open stage, its close date stays as it was and can be edited.

9. **Stage-change entries.** Activities can be edited and deleted, but a stage-change entry is a record of what happened.
   - **Decision:** stage-change entries are kept apart from activities. They show in the timelines and in recent activity, and they can't be edited or deleted by hand. A new deal gets an entry such as "Added at Qualified", so the funnel knows where each deal started.

10. **A contact's status when their deal is won.** A salesperson might expect a contact to become a customer when their deal is won.
    - **Decision:** when a deal moves to Won and its main contact isn't a customer yet, the app offers to make them one. A message appears with a "Make {name} a customer" button, so a drag on the board isn't interrupted. Nothing changes unless the user clicks it (R3.9).
    - **Turned down:** changing status only by editing the contact, and changing it to customer by itself.

11. **The main contact can work for a different organization from the deal.** The delete rules allow it.
    - **Decision:** allow it. The deal form lists the deal's organization's contacts first, then everyone else.

## 1. Requirements

### 1.3 Records

**Deal**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Organization | Required |
| Main contact | One contact, or none (decision 11) |
| Stage | Required: New, Qualified, Proposal, Negotiation, Won or Lost. Defaults to New |
| Value | Required, US dollars, whole cents, 0 or more, up to 1,000,000,000 |
| Probability of close | Whole percent, 0 to 100. Defaults to the stage's usual probability |
| Close date | A date. Expected while open, actual once won or lost (decision 7) |

Usual probability by stage: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.

**Stage change** (kept by the app, decision 9)

| Field | Rules |
|---|---|
| Deal | The deal that moved |
| From stage | The stage before, or none when the deal was added |
| To stage | The stage after |
| When | The date and time of the move |

### 1.4 Rules

- **R3.1 Probability.** When a deal's stage changes, its probability becomes the new stage's usual probability, unless a probability is saved in the same change, which is then kept. A probability set by hand is kept until the stage next changes. In the deal form, changing the stage fills in the usual probability, and the user can change it before saving.
- **R3.2 Stage history.** Adding a deal records "Added at {stage}". Every stage change, from the board or the form, records "Moved from {from} to {to}". Moving a card within its own column records nothing.
- **R3.3 Close date.** Moving a deal to Won or Lost sets its close date to today (decision 7), even when another date is saved in the same change. It can be edited afterwards. A deal added at Won or Lost with no close date gets today.
- **R3.4 Late deal.** A deal is late when its stage is open (New to Negotiation) and its close date is before today. A deal with no close date is never late.
- **R3.7 Expected revenue.** A deal's expected revenue is its value times its probability. Totals add up the deals' expected revenue.
- **R3.8 Open deals.** A deal is open when its stage is New, Qualified, Proposal or Negotiation.
- **R3.9 Offer to make a customer.** When a deal moves to Won, from the board, the deal's page or the form, and its main contact's status isn't Customer, a message offers "Make {name} a customer". It stays for 10 seconds, or until it's closed. Clicking the button sets the contact's status to Customer. Status never changes without the click.

### 1.5 Deleting

- **R4.3 Deal.** Deletes its stage changes and the activities linked only to that deal. An activity also linked to a contact stays, with no deal.

### 1.6 Screens

#### Deals (`/deals`, `/deals/:id`)

- **R9.1** Table columns: name, organization, main contact, stage, value, probability, expected revenue, close date. Search covers name, organization and main contact.
- **R9.2** Stage filter above the table: All, Open, each stage, and Late.
- **R9.3** A late deal's close date is shown in Raspberry with a "Late" badge.
- **R9.4** A deal's page shows its details with Edit and Delete, its organization and main contact as links, a stage control that moves the deal like the board does, and its timeline. Under the details, it shows who added the deal and who last changed it (R14.8).

## 2. Design

### 2.6 Database

| Table | Columns |
|---|---|
| `deals` | `id`, `name`, `organization_id` → organizations (not null), `main_contact_id` → contacts, `stage`, `value_cents` (integer), `probability` (integer), `close_date`, `position` (integer), `created_at`, `updated_at`, `created_by`, `updated_by` |
| `stage_changes` | `id`, `deal_id` → deals, `from_stage` (nullable), `to_stage`, `changed_at` |

### 2.7 API

| Method and path | Does |
|---|---|
| `GET /deals`, `POST /deals` | List (with organization and main contact names, and whether late) and add (records "Added at") |
| `GET /deals/{id}` | One, with its timeline |
| `PATCH /deals/{id}` | Edits one. A stage change follows R3.1 to R3.3 |
| `GET /deals/{id}/delete-check`, `DELETE /deals/{id}` | Check and delete (R4.3) |

- Adding, editing or moving a deal replies with the deal and `offer_customer`: its main contact when the change has just moved the deal to Won and they aren't a customer yet, otherwise null (R3.9).
