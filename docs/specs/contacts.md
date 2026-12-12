# Spec: Contacts

Part of the Accountable spec. The index is in `docs/spec.md`. Shared rules are in `docs/specs/data.md`: the general field rules (1.3), the delete dialog and transaction (1.5), and how data is stored and sent (2.6 and 2.7).

## 1. Requirements

### 1.3 Records

**Contact**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Email | Must look like an email address if given |
| Phone | Up to 50 characters, any format |
| Job title | Up to 200 characters |
| Organization | One organization, or none |
| Status | Lead, Qualified or Customer. Defaults to Lead |

### 1.5 Deleting

- **R4.2 Contact.** Blocked while the contact is the main contact on any deal. The dialog names those deals. Otherwise deletes the activities linked only to that contact. An activity also linked to a deal stays, with no contact.

### 1.6 Screens

#### Contacts (`/contacts`, `/contacts/:id`)

- **R8.1** Table columns: name, organization, job title, email, phone, status. Search covers name, organization, job title, email and phone.
- **R8.2** Status filter above the table: All, Lead, Qualified, Customer, each with its count.
- **R8.3** A contact's page shows their details with Edit and Delete, their organization as a link, the deals they're main contact on, and their timeline. Under the details, it shows who added the contact and who last changed it (R14.8).

## 2. Design

### 2.6 Database

| Table | Columns |
|---|---|
| `contacts` | `id`, `name`, `email`, `phone`, `job_title`, `organization_id` → organizations, `status`, `created_at`, `updated_at`, `created_by`, `updated_by` |

### 2.7 API

| Method and path | Does |
|---|---|
| `GET /contacts`, `POST /contacts` | List (with organization name) and add |
| `GET /contacts/{id}` | One, with its organization, deals and timeline |
| `PATCH /contacts/{id}`, `GET /contacts/{id}/delete-check`, `DELETE /contacts/{id}` | Edit, check, delete (R4.2) |
