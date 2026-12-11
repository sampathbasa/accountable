# Spec: Accountable

This spec describes Accountable as it stands today: the problem it solves, what it does and how it's built. Each change to the product has its own folder in `docs/changes/<branch name>/`, with the change's `intent.md` and `plan.md`. When a change is done, this spec is updated to describe the product with the change in it.

The look follows the brand skill in `.kiro/skills/brand/SKILL.md`, which takes priority over general design guidance, and the chosen mockup, direction 2 "Stage colors" in `docs/mockups/2-stage-colors/` (section 2.12).

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one salesperson selling B2B software, running on their own computer: a private Salesforce that does the everyday CRM essentials well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections: a dashboard of how sales are going, organizations, contacts, deals, and a pipeline board of the deals by stage. It works with four kinds of record (organizations, contacts, deals and activities) and keeps a history of each deal's stage changes. No other systems are involved.

**Not in Accountable yet:** sign-in, user accounts or several users sharing the data; an owner on each record or a record of who did what; use from anywhere other than the computer it runs on; following the device's own dark mode setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Decisions

These decisions shape the requirements and design below. Each says what was chosen and, where it helps, what was turned down.

1. **Node.js version.** `docs/TECH_STACK.md` asks for Node.js 24 or later.
   - **Decision:** use the current Node.js LTS.

2. **The one command needs a one-time setup first.** `npm run dev` can't work until Node.js and uv are installed and `npm install` has run. The first `uv sync` also downloads Python 3.12, which needs an internet connection once.
   - **Decision:** `docs/STATUS.md` documents the setup: install Node.js and uv, then run `npm install` once (it runs `uv sync` too). After that, `npm run dev` is the one command, and it works offline.

3. **Google Fonts needs the internet.** The brand names Google Fonts, but the app must work offline.
   - **Decision:** install the same three fonts as npm packages (Fontsource) and serve them with the app.

4. **Cerulean and Raspberry are too light behind small white text.** White on Cerulean is 3.96:1 and white on Raspberry is 3.62:1, below the 4.5:1 that small text needs.
   - **Decision:** buttons, badges and small text use darker shades: Cerulean `#0E789A` (5.03:1) and Raspberry `#C63A5C` (5.05:1). Large shapes such as chart series and stage stripes keep the brand colors. Section 2.1 lists every shade.

5. **"How much value reaches each stage" can be read two ways.** It could mean the value sitting in each stage now, or the value of every deal that ever got as far as that stage.
   - **Decision:** the second reading, which is what a funnel shows. Each deal counts at every stage up to the furthest one it reached, taken from its stage history. A won deal counts at every stage and at Won. A lost deal counts up to the stage it was in when it was lost. The funnel covers deals added in the last 12 months.
   - **Turned down:** showing the value in each open stage now, matching the pipeline's column totals. It's simpler, but it isn't a funnel.

6. **The Won and Lost columns would fill up.** The sample data has about 40 won and 15 lost deals over the past year, and the board would keep every one of them.
   - **Decision:** the Won and Lost columns show deals closed in the last 90 days (R10.8 has the exact window), with a link to the rest in Deals. Their totals cover those 90 days and say so. The board's own totals count open deals only, as the intent says.

7. **The close date of a won or lost deal.** A deal has an "expected or actual close date", and something has to say when it becomes the actual one.
   - **Decision:** when a deal moves to Won or Lost, its close date becomes today. It can still be edited. When a won or lost deal moves back to an open stage, its close date stays as it was and can be edited.

8. **A deal's main contact can change after activities are logged.**
   - **Decision:** an activity keeps the contact it was linked to when it was logged. Changing a deal's main contact doesn't move its past activities.

9. **Stage-change entries.** Activities can be edited and deleted, but a stage-change entry is a record of what happened.
   - **Decision:** stage-change entries are kept apart from activities. They show in the timelines and in recent activity, and they can't be edited or deleted by hand. A new deal gets an entry such as "Added at Qualified", so the funnel knows where each deal started.

10. **A contact's status when their deal is won.** A salesperson might expect a contact to become a customer when their deal is won.
    - **Decision:** when a deal moves to Won and its main contact isn't a customer yet, the app offers to make them one. A message appears with a "Make {name} a customer" button, so a drag on the board isn't interrupted. Nothing changes unless the user clicks it (R3.9).
    - **Turned down:** changing status only by editing the contact, and changing it to customer by itself.

11. **The main contact can work for a different organization from the deal.** The delete rules allow it.
    - **Decision:** allow it. The deal form lists the deal's organization's contacts first, then everyone else.

12. **Six stages, five brand colors.** The brand gives five colors for things side by side, and Raspberry means alert.
    - **Decision:** New is Sea Green, Qualified is Marigold, Proposal is Coral and Negotiation is Cerulean. Won is Midnight and Lost is a grey taken from Sea Mist. Raspberry is kept for late deals and overdue follow-ups.

13. **Deleting an organization can reach another organization's deal.** An activity keeps the contact it was logged with (decision 8), so one can link this organization's contact to another organization's deal.
    - **Decision:** the activity stays on the other organization's deal, with no contact. That deal's history stays complete, and it matches the rule for deleting a contact. The delete dialog says how many activities stay (R4.1).
    - **Turned down:** deleting every activity linked to the organization's contacts, which removes history from a deal that's being kept.

14. **Where the dark mode toggle sits.** The toggle has to be on every page.
    - **Decision:** a small icon button at the bottom of the sidebar, which is on every page. It names the mode it switches to (R13.1).
    - **Turned down:** the top of the sidebar, between the logo and the menu, and the title row of each page, which would change every page's header and crowd the pipeline's.

15. **Where the choice is remembered.** R1.4 keeps data in the database, but the mode is a setting of the screen, not business data.
    - **Decision:** the browser's localStorage (R13.2). It needs no backend change, `npm run seed` doesn't reset it, and the page can open in the right mode from the first paint.
    - **Turned down:** the backend database, which needs a settings table and an API route, is wiped by a reseed, and shows light mode until the setting arrives. Keeping it in both places was turned down as the most work for no gain on one computer.

16. **Midnight disappears in dark mode.** The brand's dark surfaces are a `#04232E` page and black panels. Midnight `#073B4C` is close to both, and light mode uses it for the Won stage, primary buttons, the active filter and messages.
    - **Decision:** in dark mode these become Sea Mist `#CDD8DB`, the brand's ink on dark backgrounds, with Midnight text. Won stays the neutral closed stage and stands apart from the four open stage colors. Lost moves to a darker grey, `#5F7680`, so Won and Lost don't look alike. White text is used on it, since Sea Mist on that grey is only 3.29:1.
    - **Turned down:** Sea Green primary buttons, which would look like the New stage.

17. **Small colored text on dark surfaces.** The darker shades in section 2.1 are made for white and the light page. On the dark page, Cerulean `#118AB2` is 4.13:1 and Raspberry `#EF476F` is 4.51:1, and the brand asks for lighter shades of Sea Green and Marigold on dark backgrounds.
    - **Decision:** dark mode uses a lighter shade of each of the five colors for text and small shapes (section 2.1). Large shapes such as chart series, stage blocks and the logo ring keep the brand colors in both modes.

---

## 1. Requirements

Each requirement has an ID so plans, code and tests can refer to it.

### 1.1 Who and where

- **R1.1** One salesperson uses the app in Google Chrome on their own computer.
- **R1.2** Screens are designed for 1440×900 and work down to 1280×800. Light mode is the default, with a dark mode the user can switch to (section 1.8).
- **R1.3** The app needs no internet connection once it's set up (decision 2).
- **R1.4** Every change is saved as it's made, with no Save-all button. Changes survive a refresh and a restart.
- **R1.5** Every screen loads and responds within half a second with 100 organizations, 300 contacts, 200 deals and 1,000 activities.
- **R1.6** "Today" is the computer's local date. The frontend and backend run on the same computer, so they agree.

### 1.2 Commands

- **R2.1** `npm install` is the one-time setup. It installs the frontend's packages and runs `uv sync` for the backend.
- **R2.2** `npm run dev` starts the backend and the frontend together and opens the dashboard in the default browser.
- **R2.3** `npm run seed` deletes all the data and loads the sample data. It works whether or not the app is running, and the app shows the new data on the next page load.
- **R2.4** `npm test` runs the frontend unit tests, the backend unit tests and the end-to-end tests, and fails if any fail. The tests use a database of their own.
- **R2.5** When the database file doesn't exist, or exists with no tables in it, the backend creates the tables and loads the sample data. A database that already has its tables is left as it is.

### 1.3 Records

Fields not marked required are optional. Text fields are trimmed, and a required text field can't be blank.

**Organization**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Website | Up to 200 characters. Shown as a link; `https://` is added if missing. A website with a scheme other than `http` or `https`, such as `javascript:`, links nowhere |
| Industry | Up to 100 characters. The form suggests industries already used |
| Notes | Up to 5,000 characters |

**Contact**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Email | Must look like an email address if given |
| Phone | Up to 50 characters, any format |
| Job title | Up to 200 characters |
| Organization | One organization, or none |
| Status | Lead, Qualified or Customer. Defaults to Lead |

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
- **R3.5 Overdue follow-up.** A follow-up is overdue when it isn't done and its date is before today. It is upcoming when it isn't done and its date is from today to 7 days after today.
- **R3.6 Activity links.** An activity logged from a deal is linked to the deal and to its main contact, if it has one. An activity logged from a contact is linked to the contact, and the user can pick one of that contact's deals too. Links are kept as they were when logged (decision 8).
- **R3.7 Expected revenue.** A deal's expected revenue is its value times its probability. Totals add up the deals' expected revenue.
- **R3.8 Open deals.** A deal is open when its stage is New, Qualified, Proposal or Negotiation.
- **R3.9 Offer to make a customer.** When a deal moves to Won, from the board, the deal's page or the form, and its main contact's status isn't Customer, a message offers "Make {name} a customer". It stays for 10 seconds, or until it's closed. Clicking the button sets the contact's status to Customer. Status never changes without the click.

### 1.5 Deleting

Every delete opens a dialog first. It names the record, says what else will be deleted, with counts, and has Cancel and Delete buttons. If the delete is blocked, the dialog says why, lists the blocking deals as links, and has only a Close button. The backend checks the same rules, so a blocked delete can't happen through the API either.

- **R4.1 Organization.** Deletes its contacts, its deals, their stage changes, and the activities linked only to them. An activity also linked to another organization's deal stays on that deal, with no contact; one also linked to a contact outside the organization stays on that contact, with no deal (decision 13). Blocked while one of its contacts is the main contact on a deal of another organization. The dialog names those contacts and deals.
- **R4.2 Contact.** Blocked while the contact is the main contact on any deal. The dialog names those deals. Otherwise deletes the activities linked only to that contact. An activity also linked to a deal stays, with no contact.
- **R4.3 Deal.** Deletes its stage changes and the activities linked only to that deal. An activity also linked to a contact stays, with no deal.
- **R4.4 Activity.** Deletes only the activity.
- **R4.5** Deletes happen in one database transaction, so a failure leaves nothing half-deleted.

### 1.6 Screens

#### Every table

- **R5.1** A search box filters rows as you type, ignoring case, across the columns listed for each table.
- **R5.2** Clicking a column heading sorts by it. Clicking again reverses the order. An arrow shows the current sort.
- **R5.3** An Add button opens a form in a dialog. Saving adds the row and opens nothing else.
- **R5.4** Each row has Edit and Delete in a menu at the end of the row. Clicking anywhere else on the row opens the record's page.
- **R5.5** When nothing matches, the table says "No {records} match "{search}"" and offers to clear the search.
- **R5.6** Search, sort and filters are kept in the URL, so a refresh keeps them.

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

#### Organizations (`/organizations`, `/organizations/:id`)

- **R7.1** Table columns: name, industry, website, contacts (count), open deals (count), open pipeline value. Search covers name, industry and website.
- **R7.2** An organization's page shows its details with Edit and Delete, its contacts, and its deals with stage, value and close date. Contacts and deals can be added from the page, already linked to the organization.

#### Contacts (`/contacts`, `/contacts/:id`)

- **R8.1** Table columns: name, organization, job title, email, phone, status. Search covers name, organization, job title, email and phone.
- **R8.2** Status filter above the table: All, Lead, Qualified, Customer, each with its count.
- **R8.3** A contact's page shows their details with Edit and Delete, their organization as a link, the deals they're main contact on, and their timeline.

#### Deals (`/deals`, `/deals/:id`)

- **R9.1** Table columns: name, organization, main contact, stage, value, probability, expected revenue, close date. Search covers name, organization and main contact.
- **R9.2** Stage filter above the table: All, Open, each stage, and Late.
- **R9.3** A late deal's close date is shown in Raspberry with a "Late" badge.
- **R9.4** A deal's page shows its details with Edit and Delete, its organization and main contact as links, a stage control that moves the deal like the board does, and its timeline.

#### Pipeline (`/pipeline`)

- **R10.1** One column per stage, left to right from New to Lost. Each column header shows the stage, the number of cards, total value and expected revenue.
- **R10.2** The board's header shows the total value and expected revenue of all open deals.
- **R10.3** Cards show the deal name, organization, value, probability and close date. A late card shows its close date in Raspberry with a "Late" badge.
- **R10.4** Dragging a card to another column moves the deal to that stage (R3.1 to R3.3). Dragging it within a column changes its place. A card can be dropped at any place in any column and stays there after a refresh.
- **R10.5** All totals change as soon as the card is dropped, before the server replies. If the server refuses the move, the card goes back and a message says why.
- **R10.6** Each column has an Add deal button that opens the deal form with that stage chosen. The new card goes to the top of the column.
- **R10.7** Clicking a card opens the deal's page.
- **R10.8** Won and Lost show deals with a close date from 90 days before today to 365 days after it (decision 6), with a link to the rest in Deals. A won or lost deal with no close date isn't shown. Each column reports how many of its deals are hidden.
- **R10.9** Cards can be moved with the keyboard too: focus a card, press Space, move with the arrow keys, press Space again. Up and down move the card within its column; left and right move it to the next column.

#### Timelines

- **R11.1** A contact's or deal's timeline lists its activities and stage changes, newest first.
- **R11.2** A Log activity button opens the activity form, already linked as R3.6 says.
- **R11.3** Each activity shows its type icon, when it happened, the description, and the follow-up date with a Done checkbox if it has one. Overdue follow-ups are shown in Raspberry. Each activity has Edit and Delete.
- **R11.4** Stage changes show as a short line, such as "Moved from Proposal to Negotiation", with no Edit or Delete.

### 1.7 Sample data

- **R12.1** About 25 organizations across at least 6 industries a B2B software seller would sell to: financial services, healthcare, retail, logistics, manufacturing, education and professional services.
- **R12.2** About 80 contacts: about 30 leads, 20 qualified and 30 customers. A few have no organization.
- **R12.3** About 80 deals over the past 12 months: about 40 won, spread so every month has wins and revenue grows over the year; about 15 lost; about 25 open across every open stage, with close dates in the coming months and 3 to 5 running late. Values range from US$5,000 to US$250,000, like software licences and services.
- **R12.4** About 250 activities, with realistic descriptions. At least 4 follow-ups overdue, at least 5 due in the next 7 days, and some done.
- **R12.5** Every deal has a stage history that matches its stage. Lost deals were lost from different stages.
- **R12.6** Dates are worked out from the day the seed runs, so the data always looks current. The random choices use a fixed seed, so the same day always gives the same data.
- **R12.7** Names of people and companies are made up and don't belong to real businesses.

### 1.8 Light and dark mode

- **R13.1 Toggle.** A button at the bottom of the sidebar switches between light and dark mode on every page (decision 14). In light mode it shows a moon and says "Dark mode". In dark mode it shows a sun and says "Light mode". It can be reached and pressed with the keyboard, and shows the focus ring like any other button.
- **R13.2 Remembered.** The choice is kept in the browser's localStorage under `accountable-mode`, as `light` or `dark` (decision 15). A missing or unknown value means light mode. `npm run seed` and restarting the app don't change it. If localStorage can't be read or written, the app opens in light mode and the toggle still works until the page is reloaded.
- **R13.3 No flash.** A reload or a new tab opens in the saved mode from the first paint, with no flash of the other mode.
- **R13.4 In place.** Switching changes the whole screen at once, with no reload. The page, its search, sort and filters stay as they were. Dialogs and forms are modal, so the toggle can't be reached while one is open.
- **R13.5 Everywhere.** Dark mode covers every section and record page, tables, forms, dialogs, menus, messages, the charts and their tooltips, and the board while a card is dragged. Controls drawn by the browser, such as scrollbars, date pickers and checkboxes, follow the mode too.
- **R13.6 Contrast.** Dark mode follows the same rule as light mode: text is at least 4.5:1 against what it sits on. Section 2.1 gives the ratios.
- **R13.7 Light mode unchanged.** Light mode looks exactly as it did before dark mode was added, apart from the toggle.
- **R13.8** The app doesn't follow the device's own dark mode setting. It always starts in light mode until the user picks dark.

---

## 2. Design

### 2.1 Look

**Fonts** (installed with Fontsource, decision 3)

- Instrument Sans for headings and body. Page titles 28px semibold, section titles 18px semibold, body 14px, table text 14px, labels 12px.
- Instrument Serif for the one line of tagline under the logo in the sidebar: "Every customer, every deal."
- JetBrains Mono for money, percentages, counts, dates in tables and IDs. Numbers in tables are right-aligned.

**Colors**

Each color is a token, defined once per mode (section 2.5). Light mode is the default. Dark mode follows the brand's dark surfaces: a `#04232E` page, black panels and Sea Mist `#CDD8DB` ink.

| Use | Light mode | Dark mode |
|---|---|---|
| Page background | `#F0F4F5` | `#04232E` |
| Panels and dialogs | White, 18px rounded corners, no outline, a soft shadow (`0 1px 3px rgba(7,59,76,0.08)`) | Black, the same corners, no outline, shadow `0 1px 3px rgba(0,0,0,0.4)` |
| Cards and column headers | 14px rounded corners | The same |
| Text | Midnight `#073B4C` | Sea Mist `#CDD8DB` (11.24:1 on the page, 14.44:1 on panels) |
| Secondary text | Midnight at 65% | Sea Mist at 65% (5.51:1 on the page, 6.14:1 on panels) |
| Primary button | Midnight `#073B4C`, white text, fully rounded | Sea Mist, Midnight text (8.30:1) (decision 16) |
| Secondary button | White, Midnight text, fully rounded | Sea Mist at 12%, Sea Mist text (8.42:1 or more) |
| Danger button (Delete) | Raspberry dark `#C63A5C`, white text | The same (5.05:1) |
| Active filter tab | Midnight, white text | Sea Mist, Midnight text |
| Links and focus rings | Cerulean dark `#0E789A` | Cerulean light `#5CB8D8` (7.24:1 on the page) |
| Late and overdue | Raspberry dark `#C63A5C` text, Raspberry `#EF476F` at 12% behind badges and date tiles | Raspberry light `#F47D99` text, Raspberry at 20% behind badges and date tiles (5.37:1 or more) |
| Table row hover | `#F0F4F5` | `#04232E` |
| Form fields | White, outlined in Midnight at 18% | Black, outlined in Sea Mist at 25% |
| Menus | White | Black, with a Sea Mist ring at 25% so a menu stands out from the black panel under it |
| Dialog backdrop | Midnight at 35% | Black at 60% |
| Messages | Midnight, white text. Errors are white with Midnight text and a Raspberry ring | Sea Mist, Midnight text. Errors are black with Sea Mist text and a Raspberry ring |
| Pipeline columns and cards | Columns white at 70% over the page, white cards | Columns black at 40% over the page, black cards |
| Lifted card and drop outline | Shadow `0 12px 28px rgba(7,59,76,0.18)`, dashed outline in Midnight at 25% | Shadow `0 12px 28px rgba(0,0,0,0.6)`, dashed outline in Sea Mist at 30% |
| Sidebar | A white panel that floats 16px from the page edges. Menu text in Midnight at 65%. The current page is a Sea Green block with Midnight text | A black panel in the same place. Menu text in Sea Mist at 65%. The current page is the same Sea Green block with Midnight text |
| Logo | A ring in the four open stage colors, with "Accountable" beside it | The same ring, with "Accountable" in Sea Mist |
| Mode toggle (R13.1) | At the bottom of the sidebar, styled like the menu items: a moon and "Dark mode" | The same place and style: a sun and "Light mode" |

Shades for small text and small shapes (decision 17). In light mode they're darker, for white and the light page. In dark mode they're lighter, for black and the dark page. Each is at least 4.5:1 on its mode's page background, which is the harder of the two surfaces:

| Brand color | Light mode | Dark mode |
|---|---|---|
| Sea Green `#06D6A0` | `#037E5E` | `#5CE5BF` (10.44:1) |
| Marigold `#FFC145` | `#8C6A25` | `#FFD47F` (11.65:1) |
| Coral `#F78C6B` | `#A35C46` | `#F9A68C` (8.45:1) |
| Cerulean `#118AB2` | `#0E789A` | `#5CB8D8` (7.24:1) |
| Raspberry `#EF476F` | `#C63A5C` | `#F47D99` (6.41:1) |

**Stage colors** (decisions 12 and 16)

| Stage | Color | Badge, light mode | Color, dark mode | Badge, dark mode |
|---|---|---|---|---|
| New | Sea Green | Sea Green at 20%, `#037E5E` text | Sea Green | Sea Green at 20%, `#5CE5BF` text (6.73:1) |
| Qualified | Marigold | Marigold at 25%, `#8C6A25` text | Marigold | Marigold at 25%, `#FFD47F` text (6.53:1) |
| Proposal | Coral | Coral at 20%, `#A35C46` text | Coral | Coral at 20%, `#F9A68C` text (6.11:1) |
| Negotiation | Cerulean | Cerulean at 15%, `#0E789A` text | Cerulean | Cerulean at 25%, `#5CB8D8` text (5.20:1) |
| Won | Midnight | Midnight, white text | Sea Mist `#CDD8DB` | Sea Mist, Midnight text (8.30:1) |
| Lost | Grey `#9DB0B6` | Grey at 25%, Midnight text | Dark grey `#5F7680` | Dark grey at 35%, Sea Mist text (7.56:1) |

The dark mode badge ratios are measured over the page background. Over black panels and cards, they're higher.

Light mode had a few pairs under 4.5:1 before dark mode was added, and R13.7 keeps them as they were: secondary text (4.09:1 on the page, 4.28:1 on white), the late badge (3.94:1 over the page), and the New, Qualified, Proposal and Negotiation badges (3.82:1 to 4.42:1). `styles/tokens.test.ts` lists them, so a new shortfall still fails.

**Contact status badges:** Lead in Marigold, Qualified in Cerulean, Customer in Sea Green, using the badge shades above for the mode.

**Solid stage blocks:** the ribbon, the funnel and the pipeline's column headers are filled with the stage color. Text on New, Qualified and Proposal is Midnight in both modes (6.40:1 or more). Negotiation blocks use the darker Cerulean `#0E789A` with white text (5.03:1) in both modes. In light mode, Won blocks are Midnight with white text and Lost blocks are grey with Midnight text (5.36:1). In dark mode, Won blocks are Sea Mist with Midnight text (8.30:1), and Lost blocks are dark grey `#5F7680` with white text (4.78:1). All text keeps at least 4.5:1.

**Charts:** revenue won line in Sea Green with a light Sea Green fill under it (the one gradient on the dashboard), in both modes. Won bars in Sea Green, lost bars in the mode's Lost grey. The funnel is drawn as a funnel: one band per stage from New to Won, each wider at the top than the bottom, with its value, deal count and percentage carried on beside it. The funnel's bands use the mode's stage colors, and the lines between them are the panel color. Gridlines in the text color at 8% in light mode and 10% in dark mode. Axis labels in JetBrains Mono, 12px, in secondary text. The marker for this month on the revenue line is in the text color. Chart tooltips use the mode's panel, text and shadow. In light mode they keep Recharts' grey outline and each line in its series color, as before. In dark mode they have a Sea Mist ring at 25%, like menus, and every line is in the text color, since the dark Lost grey is 4.39:1 on black.

**Icons in recent activity and timelines:** the small round icon behind a stage change is Sea Green for a move to Won, the mode's Lost grey at 35% for a move to Lost, and Marigold at 30% for any other move. In light mode that grey is `#9DB0B6`, as today, and in dark mode it's `#5F7680`.
**Avoid:** borders along one edge of a panel, a line across the top of the page, and gradients beyond the one under the revenue line.

### 2.2 Words

- Plain business English, short labels, no exclamation marks.
- Money always shows its currency: `US$12,500`, or `US$12.5k` and `US$1.2M` on charts and cards. Cents are shown only in forms.
- Dates show as `9 Dec 2026`. Times as `14:30`. Recent items say "Today", "Yesterday" or the date.
- Buttons say what they do: "Add deal", "Log activity", "Delete organization", "Save", "Cancel".
- Errors say what's wrong and what to do, for example "Enter a name for the deal".
- Empty states say what's missing and offer the action, for example "No activities yet" with "Log activity".

### 2.3 Layout

- A sidebar on the left, 224px wide, as a panel 16px in from the page edges: the logo and tagline, then Dashboard, Pipeline, Deals, Contacts, Organizations, each with an icon. The mode toggle (R13.1) sits at the bottom of the sidebar, apart from the menu.
- The main area has the page title and its main buttons on one row, then the content, with 24px between panels.
- Tables sit in a panel. Rows are 48px high, with the mode's hover shade (section 2.1).
- Record pages have two columns: details on the left (360px), and linked records and the timeline on the right.
- Forms open in a dialog 520px wide. Required fields are marked "Required". Errors show under the field.
- Messages after an action (saved, deleted, move refused, the offer in R3.9) appear at the bottom right for 4 seconds, or 10 seconds for R3.9.

**Dashboard grid**, top to bottom, as in `docs/mockups/2-stage-colors/dashboard.png`:

1. One wide panel. Open pipeline is the largest figure, 40px, with its deal count. Expected revenue sits beside it. Won this month and Follow-ups due ("4 / 6", overdue in Raspberry) are on the right. The pipeline-by-stage ribbon (R6.5) runs under them across the full width.
2. Revenue won (half) beside the Sales funnel (half).
3. Deals won and lost, Follow-ups and Recent activity, a third each.

**Pipeline board**, as in `docs/mockups/2-stage-colors/pipeline.png`:

- The header row has the page title, a small panel with the board's open value and expected revenue, the search box and Add deal.
- Six columns: the four open ones share the width equally, and Won and Lost are a little narrower, so all six fit at 1280px. Below that, the board scrolls sideways.
- Each column starts with a solid stage-colored header block. It shows the stage name, the card count, the total value in large JetBrains Mono, and the expected revenue. Won and Lost say "Last 90 days" instead.
- Open columns have an Add deal button straight under the header. Won and Lost end with a note linking to older deals in Deals.
- Cards are the panel color, white or black by mode, with the value and a probability pill in the stage's badge colors on the first line, then the deal name, the organization and the close date.
- While dragging, the card tilts slightly and lifts with a deeper shadow, and a dashed outline shows where it will drop.

### 2.4 Architecture

```
Browser ── React app (Vite dev server, port 5173)
              │  /api/* proxied
              ▼
          FastAPI (uvicorn, port 8000)
              │  SQLAlchemy Core
              ▼
          SQLite file: data/accountable.db
```

- The frontend calls only the backend's JSON API. Vite proxies `/api` to the backend, so the browser sees one address.
- The mode lives only in the browser (decision 15). A small script in `index.html` reads `accountable-mode` from localStorage and sets `data-mode="dark"` on the `html` element before the app's code and styles load, so the first paint is already in the right mode (R13.3). It also sets the CSS `color-scheme`, so the browser draws its own controls in the same mode (R13.5). The toggle changes the attribute and the stored value. The backend knows nothing about the mode.
- The backend keeps all the rules in section 1.4 and 1.5. The frontend repeats the field checks for quick feedback, but the backend decides.
- `data/` is git-ignored. Tests set `ACCOUNTABLE_DB` to a file of their own and use other ports.

### 2.5 Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Server data and optimistic updates | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts (line, bar and funnel charts) |
| Drag and drop | dnd-kit (with its keyboard sensor for R10.9) |
| Dialogs, menus, checkboxes | Radix UI primitives |
| Forms | React Hook Form with Zod |
| Dates | date-fns |
| Icons | Lucide |
| Fonts | Fontsource |
| Running both servers | concurrently |
| Backend | FastAPI, Pydantic, SQLAlchemy Core, uvicorn |
| Tests | Vitest with Testing Library, pytest with FastAPI's TestClient, Playwright Test |

All of these are popular and maintained, as `docs/TECH_STACK.md` asks. Styling uses CSS Modules with the colors and sizes in section 2.1 as CSS variables. Every color is defined once, in `styles/tokens.css`: the light values on `:root` and the dark values under `[data-mode="dark"]`. Components, stage colors, charts and the logo use only these variables, with no color values of their own. Dark mode needs no new library.

### 2.6 Database

SQLite with foreign keys turned on. Tables are defined with SQLAlchemy Core `Table` objects and created on start if missing.

| Table | Columns |
|---|---|
| `organizations` | `id`, `name`, `website`, `industry`, `notes`, `created_at`, `updated_at` |
| `contacts` | `id`, `name`, `email`, `phone`, `job_title`, `organization_id` → organizations, `status`, `created_at`, `updated_at` |
| `deals` | `id`, `name`, `organization_id` → organizations (not null), `main_contact_id` → contacts, `stage`, `value_cents` (integer), `probability` (integer), `close_date`, `position` (integer), `created_at`, `updated_at` |
| `activities` | `id`, `type`, `contact_id` → contacts, `deal_id` → deals, `description`, `occurred_at`, `follow_up_date`, `done`, `created_at`, `updated_at`; check that `contact_id` or `deal_id` is set |
| `stage_changes` | `id`, `deal_id` → deals, `from_stage` (nullable), `to_stage`, `changed_at` |

- Money is stored as whole cents, so totals don't drift.
- Dates are ISO text (`2026-12-09`), and date-times are local ISO text without a time zone (`2026-12-09T14:30:00`), since everything runs on one computer.
- `position` orders cards within a stage, starting at 0 at the top. A move renumbers the cards in the columns it touches.
- Indexes on every foreign key, on `deals(stage, position)` and on `activities(follow_up_date, done)`.
- The delete rules in 1.5 run in Python inside one transaction, rather than as `ON DELETE CASCADE`, because they depend on what else an activity is linked to.

### 2.7 API

All under `/api`. Bodies are JSON. Money is sent as cents. A failed check returns 422 with a message per field. A blocked delete returns 409 with the blocking deals. A missing record returns 404.

| Method and path | Does |
|---|---|
| `GET /organizations` | All organizations with contact count, open deal count and open pipeline value |
| `POST /organizations` | Adds one |
| `GET /organizations/{id}` | One, with its contacts and deals |
| `PATCH /organizations/{id}` | Edits one |
| `GET /organizations/{id}/delete-check` | What a delete would remove, or what blocks it |
| `DELETE /organizations/{id}` | Deletes it, following R4.1 |
| `GET /contacts`, `POST /contacts` | List (with organization name) and add |
| `GET /contacts/{id}` | One, with its organization, deals and timeline |
| `PATCH /contacts/{id}`, `GET /contacts/{id}/delete-check`, `DELETE /contacts/{id}` | Edit, check, delete (R4.2) |
| `GET /deals`, `POST /deals` | List (with organization and main contact names, and whether late) and add (records "Added at") |
| `GET /deals/{id}` | One, with its timeline |
| `PATCH /deals/{id}` | Edits one. A stage change follows R3.1 to R3.3 |
| `POST /deals/{id}/move` | Body `{stage, index}`. Moves the deal to that stage and place on the board |
| `GET /deals/{id}/delete-check`, `DELETE /deals/{id}` | Check and delete (R4.3) |
| `POST /activities`, `PATCH /activities/{id}`, `DELETE /activities/{id}` | Add, edit (including marking done), delete |
| `GET /dashboard` | Every figure in R6.1 to R6.7 in one reply |
| `GET /pipeline` | Every column's cards in order, with column and board totals, and how many of each column's deals are hidden (R10.8) |
| `GET /organizations/industries` | The industries already used, for the form's suggestions |
| `GET /health` | `{"ok": true}`, so the tests can tell the backend has started |

- Adding, editing or moving a deal replies with the deal and `offer_customer`: its main contact when the change has just moved the deal to Won and they aren't a customer yet, otherwise null (R3.9).
- A move's `index` counts the cards the board shows in that column, so hidden won and lost deals stay below them. A missing or negative `index` returns 422 with "Choose a place in the column".

With at most a few hundred records, lists return everything at once, and searching and sorting happen in the browser. That keeps typing in the search box instant.

### 2.8 Frontend structure

```
frontend/src/
  main.tsx, App.tsx       routes and layout
  api/                    one file per resource, typed fetch calls, TanStack Query hooks
  components/             Sidebar, DataTable, Dialog, ConfirmDelete, Badge, Money, Timeline, ActivityForm
  pages/                  Dashboard, Organizations, OrganizationPage, Contacts, ContactPage, Deals, DealPage, Pipeline
  lib/                    money and date formatting, stage colors and probabilities, late and overdue rules, reading and saving the mode
  styles/                 brand variables for both modes and global styles
```

- `lib/` holds the rules the screens repeat (late, overdue, formatting), with unit tests.
- After any change, every query is marked stale and the ones on screen reload, so every screen agrees. After a delete, the deleted record's own query is left out, so it doesn't answer 404 on the way out. The board's move updates the cache first (R10.5) and rolls back if the server refuses.

### 2.9 Backend structure

```
backend/
  app/
    main.py        FastAPI app, routers, start-up (create tables, seed if new)
    db.py          engine, tables, connection per request
    schemas.py     Pydantic models for requests and replies
    rules.py       probability, late, overdue, delete checks
    routers/       organizations, contacts, deals, activities, dashboard, pipeline
    seed.py        sample data, also run by `npm run seed`
  tests/
```

### 2.10 Testing

- **Backend (pytest):** every rule in 1.4 and 1.5, each API route's success and failure cases, the dashboard figures against a small known dataset, and the seed's counts and dates.
- **Frontend (Vitest):** formatting, late and overdue rules, table search and sort, forms' checks, the delete dialog's wording, the mode toggle and how the mode is read and saved, including a missing or unknown value and a localStorage that fails, and the contrast of every text color pair in section 2.1 in both modes.
- **End to end (Playwright with installed Chrome):** start on a freshly seeded test database and walk through every section and action: add, search, sort, edit and delete in each table; the delete rules, including the blocked cases; drag a card between and within columns and refresh; log a follow-up and see it on the dashboard; mark a deal won and see the dashboard change; switch to dark mode, reload and see it kept, then switch back and reload. A screenshot test saves the dashboard and the pipeline in both modes. Each test fails if the browser console shows an error, unless the test lists that message as expected, for example after a refused move.
- **Where tests run:** the backend tests use a temporary database each. The end-to-end tests use `data/e2e.db`, the backend on port 8001 and the frontend on port 5174, so they can run beside `npm run dev`. The performance test (R1.5) runs against a production build on port 5175, since React's development mode measures the tooling rather than the app.

### 2.11 Sign-off

Passing tests is necessary but isn't enough. Before a change is called done, someone uses the app in Chrome as a salesperson would, through every section and action above, checks each screen by eye against this spec and the chosen mockup, and sees no console errors. That walk-through is done in light mode and again in dark mode, with dialogs, menus, messages, chart tooltips and a dragged card checked in both.

### 2.12 Chosen mockup

On 2026-12-09 the user chose direction 2, "Stage colors", from the three in `docs/mockups/`. Its screenshots, `docs/mockups/2-stage-colors/dashboard.png` and `pipeline.png`, are the reference for how the dashboard and the pipeline should look. Sections 2.1 and 2.3 have been updated to match it. The mockup is light mode only. Dark mode has no mockup; section 2.1 and the brand skill's dark surfaces define how it looks.

**Why:** the stage colors make the pipeline easy to read at a glance. Each stage has one color, and it's the same on the dashboard's band of blocks, in the funnel and in the board's column headers. A salesperson can see where the value sits without reading the labels.

**What it changed in this spec:**

- The sidebar is a white floating panel instead of a Midnight one, and primary buttons are Midnight instead of Sea Green.
- The dashboard opens with one wide panel. Its figures sit above a ribbon of stage-colored blocks, which is the pipeline-by-stage visual (R6.5).
- The funnel is drawn as a funnel shape.
- The pipeline's column headers are solid blocks in the stage colors.

**Turned down:**

- Direction 1, "Ledger", which followed the first draft of this spec.
- Direction 3, "Today first", which had a dark follow-ups panel and a dense board.

Both stay in `docs/mockups/` for reference. The mockups' sample figures are for illustration only. The app's figures come from its own sample data (section 1.7).
