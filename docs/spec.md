# Spec: Accountable

This spec describes Accountable as it stands today: the problem it solves, what it does and how it's built. Each change to the product has its own folder in `docs/changes/<branch name>/`, with the change's `intent.md` and `plan.md`. When a change is done, this spec is updated to describe the product with the change in it.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next. A team needs to share that picture, and find any record quickly.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team selling B2B software: a private Salesforce that does the everyday CRM essentials well. The team shares one Accountable on the web, on Render, with its data in Postgres on Supabase. Everyone signs in with an email and password and works on the same records. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections: a dashboard of how sales are going, organizations, contacts, deals, and a pipeline board of the deals by stage. It works with four kinds of record (organizations, contacts, deals and activities) and keeps a history of each deal's stage changes. Each record shows who added it and who last changed it. A search box in the top bar finds any organization, contact or deal, and a menu under your initials holds the theme (light, dark or system) and signing out. Supabase, for sign-in and the data, and Render, which runs the app, are the only other systems involved. On a phone (820px wide and below) the layout adapts: navigation moves to a bottom bar, panels stack, and tables and the pipeline board scroll sideways inside their own area, while the desktop layout is unchanged on wider screens.

**Not in Accountable yet:** roles and permissions, since everyone can do everything; a sign-up page, signing in with Google, magic links or a password reset; display names for people; a full history of who did what beyond who added and last changed each record; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data, including moving a local SQLite database to Supabase.

## Where the detail lives

The detail is split by product area into `docs/specs/`. Section numbers (1.1 to 2.14), requirement IDs (R1.1 to R16.8) and decision numbers (1 to 25) are unique across the files, so a reference to one still works. This index says which file holds each. When a change touches an area, it updates that area's file.

| Area | File | What it holds |
|---|---|---|
| Platform | `docs/specs/platform.md` | Who and where (1.1, R1.x), including the team's time zone (R1.6), commands (1.2, R2.x), architecture (2.4), libraries (2.5), frontend and backend structure (2.8, 2.9). Decisions 1, 2, 24, 25 |
| Settings and deployment | `docs/specs/deployment.md` | Settings, migrations and the service on Render (1.11, R16.x), deployment (2.14). Decisions 22, 23 |
| Sign-in and people | `docs/specs/accounts.md` | Signing in and out, who added and changed each record, your menu and initials (1.9, R14.x), the sign-in screen and menu layout (2.3), the who columns (2.6), the token on every route (2.7), checking sign-in and the test mode (2.13). Decisions 18 to 20 |
| Search | `docs/specs/search.md` | The top bar's search (1.10, R15.x), its layout (2.3) and its route (2.7). Decision 21 |
| Look | `docs/specs/look.md` | Look, colors and fonts (2.1), words (2.2), layout, including the top bar (2.3), the chosen mockup (2.12). Decisions 3, 4, 12 |
| Light and dark mode | `docs/specs/dark-mode.md` | The theme: Light, Dark and System (1.8, R13.x). Decisions 14 to 17 |
| Shared data rules | `docs/specs/data.md` | General field rules (1.3), the delete dialog and transaction (1.5, R4.5), storage conventions (2.6) and API conventions (2.7) |
| Tables | `docs/specs/tables.md` | What every table does (1.6, R5.x) |
| Dashboard | `docs/specs/dashboard.md` | Dashboard (1.6, R6.x), its grid (2.3), its route (2.7). Decision 5 |
| Organizations | `docs/specs/organizations.md` | The organization record, page and table (R7.x), delete rule R4.1, its table and routes. Decision 13 |
| Contacts | `docs/specs/contacts.md` | The contact record, page and table (R8.x), delete rule R4.2, its table and routes |
| Deals | `docs/specs/deals.md` | The deal and stage change records, deal rules (R3.1 to R3.4, R3.7 to R3.9), delete rule R4.3, page and table (R9.x), its tables and routes. Decisions 7, 9, 10, 11 |
| Pipeline | `docs/specs/pipeline.md` | The board (R10.x), its layout (2.3), card order, the move route. Decision 6 |
| Activities | `docs/specs/activities.md` | The activity record, follow-up rules (R3.5, R3.6), delete rule R4.4, timelines (R11.x), its table and routes. Decision 8 |
| Sample data | `docs/specs/sample-data.md` | The sample data (1.7, R12.x) |
| Testing and sign-off | `docs/specs/testing.md` | Testing (2.10) and sign-off (2.11) |

Each requirement has an ID so plans, code and tests can refer to it. Where a change touches several areas, read the area files it touches and no others.

## Decisions

These decisions shape the requirements and design below. Each says what was chosen and, where it helps, what was turned down.

The decisions are kept with the area they shape. They are numbered 1 to 25 across the area files listed above.
