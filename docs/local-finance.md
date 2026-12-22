# What you can test locally

Use this guide to find the PennyOS equivalent of a familiar task. It compares the personal finance workflows in [Rocket Money](https://www.rocketmoney.com/) with the earlier PennyOS finance screens and the current self-hosted app. The comparison covers the browser experience and the published features linked below. Some features in the reference products depend on mobile apps, specific plans or outside services.

Start with the [first workspace walkthrough](first-workspace.md). You can complete every task in the tables below with your own API, PostgreSQL and the UI.

- **Demo mode** at [localhost:3000/demo](http://localhost:3000/demo) is a short tour. Edits to fictional records disappear when you leave or reload.
- **Sample records** in a signed-in workspace exercise the same API, rules, reports and database as your own records. Use fictional data here. The records persist across sign-ins and stay separate from **My records**.
- **My records** is for your data. Start with Personal. Household and Business can be enabled independently under Settings. Each workspace has one manager.

## Everyday money

| Familiar task | Where to try it | Check the result |
| --- | --- | --- |
| Review balances, cash flow and upcoming bills | **Overview** | [Read the charts](first-workspace.md#read-the-charts). Switch from a running total to individual days. Open a date or spending category to check the records. A statement balance keeps its own date when you add a transaction. |
| [Add a purchase](https://help.rocketmoney.com/en/articles/4402227-adding-transactions-manually) or import a statement | **Accounts** and **Imports** | Map a file, save its mapping and test it again. Correct categories before applying. Delete a failed preview, or import the same file twice and check that duplicates leave totals unchanged. |
| [Search](https://help.rocketmoney.com/en/articles/10770688-searching-my-transactions) and [export](https://help.rocketmoney.com/en/articles/10296106-exporting-transactions) | **Transactions** | Choose dates and accounts, filter by amount, merchant, tag or review status, then export CSV or JSON. A selection can span several pages. Downloads may contain personal notes. |
| [Split a transaction](https://help.rocketmoney.com/en/articles/4363893-how-to-split-transactions) | **Transactions → Split transaction** | Assign amounts, percentages or equal shares. Mark one share ignored. The posted amount stays intact. The budget excludes the ignored share. A category-filtered export includes just the matching allocations. |
| [Automate repeat edits](https://help.rocketmoney.com/en/articles/10328100-creating-transaction-rules) | **Transaction rules** or **Create rule** on a purchase | Combine conditions, preview matches and apply a classification, category, tags, merchant name or reporting exclusion. Personal overrides survive a changed statement. |
| Track subscriptions and bills | **Recurring** | Track a transaction, check suggested matches or enter a bill manually. Compare the calendar with upcoming payments. A cancellation note records your follow-up. You still need to contact the provider. |
| [Build a budget](https://help.rocketmoney.com/en/articles/2649810-creating-a-budget) | **Budgets** and **Categories & Tags** | Estimate from prior months and set a target. Compare recorded spending with the daily pace and projection. Child limits draw from their parent. |
| See where spending changed | **Insights** | Compare two periods and select an amount to open the underlying transactions. Exclude bills and compare the **Cash flow** and **By merchant** Sankey diagrams. Check the difference between net spending and purchases before refunds. |
| Track savings, reminders and credit | **Savings goals**, **Alerts** and **Credit score** | Link a goal to a recorded bank balance or enter progress manually. Add a score with its date, source and model in Personal. Set thresholds, snooze and restore alerts inside PennyOS. |

## Earlier PennyOS tools

| Task | Local workflow |
| --- | --- |
| Check a statement balance | In **Accounts**, compare two dated balances with posted transactions. Review differences, missing entries and pending items. A transfer counts in the balance check even when it stays outside spending. |
| Inspect changes in net worth | In **Net worth**, review liabilities, embedded debt and any omitted accounts. Open **Statement** to print or export the selected balances and dated history. Partial totals and missing observations are labeled. |
| Review investments | In **Portfolio**, compare account values, positions grouped by symbol, target weights and recorded payouts. Choose a holding to chart the unit values in your statements. Export holdings, payouts, balances or dated history. |
| Explore cash scenarios | In **Forecast**, adjust income, spending and the safety buffer. Compare the baseline with the simulated range. Changing an assumption leaves posted records alone. |
| Recover from a mistake | Restore a removed manual transaction or archived account. A changed import returns a transaction to review. Use the original values to inspect or reset an edit. Applied imports retain their audit history. |

## What stays outside the local app

The [bank picker](first-workspace.md#distinguish-accounts-at-different-banks) searches local names. For a recognized institution, the server can fetch a public website icon over HTTPS. The website sees a request from the server. No account details or credentials accompany it. PennyOS keeps no copy of the image. Initials work when a site is unknown or unavailable.

A statement or manual entry supplies the financial data. PennyOS does not sync banks, pull bureau reports, fetch market prices, convert currencies, negotiate bills, transfer savings, pay bills or place trades. These limits matter when comparing with [Rocket Money's service features](https://help.rocketmoney.com/en/articles/2677184-premium-membership-features). Reminders appear in the app. A Personal, Household or Business view is a way to organize records within a private workspace. It does not invite other users.

Portfolio changes include deposits and withdrawals. No market benchmark, investment return, predicted payout or tax calculation is inferred. The research, trading and live market screens from earlier prototypes are outside this local finance workflow.

## Finish a test

From the API checkout, run `make app-backup` before an upgrade. The command prints the path to the unencrypted database dump. Protect a separate copy of `.pennyos-local/app.env` for the matching key. See [local backup and recovery](https://github.com/Penny-Labs/pennyos-api/blob/main/docs/deploy-and-test.md#back-up-the-local-compose-app) for a stopped stack and restore checks.

Run `make app-down` to stop the stack and keep the PostgreSQL volume and credentials. Run `make app-up` to resume.
