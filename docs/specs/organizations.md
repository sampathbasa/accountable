# Spec: Organizations

Part of the Accountable spec. The index is in `docs/spec.md`. Shared rules are in `docs/specs/data.md`: the general field rules (1.3), the delete dialog and transaction (1.5), and how data is stored and sent (2.6 and 2.7).

## Decisions

13. **Deleting an organization can reach another organization's deal.** An activity keeps the contact it was logged with (decision 8), so one can link this organization's contact to another organization's deal.
    - **Decision:** the activity stays on the other organization's deal, with no contact. That deal's history stays complete, and it matches the rule for deleting a contact. The delete dialog says how many activities stay (R4.1).
    - **Turned down:** deleting every activity linked to the organization's contacts, which removes history from a deal that's being kept.

## 1. Requirements

### 1.3 Records

**Organization**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Website | Up to 200 characters. Shown as a link; `https://` is added if missing. A website with a scheme other than `http` or `https`, such as `javascript:`, links nowhere |
| Industry | Up to 100 characters. The form suggests industries already used |
| Notes | Up to 5,000 characters |

### 1.5 Deleting

- **R4.1 Organization.** Deletes its contacts, its deals, their stage changes, and the activities linked only to them. An activity also linked to another organization's deal stays on that deal, with no contact; one also linked to a contact outside the organization stays on that contact, with no deal (decision 13). Blocked while one of its contacts is the main contact on a deal of another organization. The dialog names those contacts and deals.

### 1.6 Screens

#### Organizations (`/organizations`, `/organizations/:id`)

- **R7.1** Table columns: name, industry, website, contacts (count), open deals (count), open pipeline value. Search covers name, industry and website.
- **R7.2** An organization's page shows its details with Edit and Delete, its contacts, and its deals with stage, value and close date. Contacts and deals can be added from the page, already linked to the organization. Under the details, it shows who added the organization and who last changed it (R14.8).

## 2. Design

### 2.6 Database

| Table | Columns |
|---|---|
| `organizations` | `id`, `name`, `website`, `industry`, `notes`, `created_at`, `updated_at`, `created_by`, `updated_by` |

### 2.7 API

| Method and path | Does |
|---|---|
| `GET /organizations` | All organizations with contact count, open deal count and open pipeline value |
| `POST /organizations` | Adds one |
| `GET /organizations/{id}` | One, with its contacts and deals |
| `PATCH /organizations/{id}` | Edits one |
| `GET /organizations/{id}/delete-check` | What a delete would remove, or what blocks it |
| `DELETE /organizations/{id}` | Deletes it, following R4.1 |
| `GET /organizations/industries` | The industries already used, for the form's suggestions |
