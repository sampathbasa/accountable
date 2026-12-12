# Spec: Tables

Part of the Accountable spec. The index is in `docs/spec.md`. Every table in the app: organizations, contacts and deals.

## 1. Requirements

### 1.6 Screens

#### Every table

- **R5.1** A search box filters rows as you type, ignoring case, across the columns listed for each table.
- **R5.2** Clicking a column heading sorts by it. Clicking again reverses the order. An arrow shows the current sort.
- **R5.3** An Add button opens a form in a dialog. Saving adds the row and opens nothing else.
- **R5.4** Each row has Edit and Delete in a menu at the end of the row. Clicking anywhere else on the row opens the record's page.
- **R5.5** When nothing matches, the table says "No {records} match "{search}"" and offers to clear the search.
- **R5.6** Search, sort and filters are kept in the URL, so a refresh keeps them.
