# Spec: Activities and timelines

Part of the Accountable spec. The index is in `docs/spec.md`. Shared rules are in `docs/specs/data.md`: the general field rules (1.3), the delete dialog and transaction (1.5), and how data is stored and sent (2.6 and 2.7).

## Decisions

8. **A deal's main contact can change after activities are logged.**
   - **Decision:** an activity keeps the contact it was linked to when it was logged. Changing a deal's main contact doesn't move its past activities.

## 1. Requirements

### 1.3 Records

**Activity**

| Field | Rules |
|---|---|
| Type | Required: Note, Call or Email |
| Contact | A contact, or none |
| Deal | A deal, or none. At least one of contact and deal is required |
| Description | Required, up to 5,000 characters |
| When | Required, a date and time. Defaults to now |
| Follow-up date | A date, or none |
| Done | Yes or no. Only shown when there's a follow-up date. Defaults to no |

### 1.4 Rules

- **R3.5 Overdue follow-up.** A follow-up is overdue when it isn't done and its date is before today. It is upcoming when it isn't done and its date is from today to 7 days after today.
- **R3.6 Activity links.** An activity logged from a deal is linked to the deal and to its main contact, if it has one. An activity logged from a contact is linked to the contact, and the user can pick one of that contact's deals too. Links are kept as they were when logged (decision 8).

### 1.5 Deleting

- **R4.4 Activity.** Deletes only the activity.

### 1.6 Screens

#### Timelines

- **R11.1** A contact's or deal's timeline lists its activities and stage changes, newest first.
- **R11.2** A Log activity button opens the activity form, already linked as R3.6 says.
- **R11.3** Each activity shows its type icon, when it happened, the description, and the follow-up date with a Done checkbox if it has one. Overdue follow-ups are shown in Raspberry. Each activity shows who added it (R14.8), and has Edit and Delete.
- **R11.4** Stage changes show as a short line, such as "Moved from Proposal to Negotiation", with no Edit or Delete.

## 2. Design

### 2.6 Database

| Table | Columns |
|---|---|
| `activities` | `id`, `type`, `contact_id` → contacts, `deal_id` → deals, `description`, `occurred_at`, `follow_up_date`, `done`, `created_at`, `updated_at`, `created_by`, `updated_by`; check that `contact_id` or `deal_id` is set |

### 2.7 API

| Method and path | Does |
|---|---|
| `POST /activities`, `PATCH /activities/{id}`, `DELETE /activities/{id}` | Add, edit (including marking done), delete |
