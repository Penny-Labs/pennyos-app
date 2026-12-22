# Your first workspace

Use a private test installation with a new user. This walkthrough uses the running API and fictional records. It needs no provider credentials. If you still need to start the app, see [the Docker instructions](../README.md#try-the-whole-app) or [the Helm guide](../chart/README.md).

For a quick tour, go to [Demo mode](http://localhost:3000/demo) or choose the demo link on the sign-in screen. Its fictional balances, transactions, budget and recurring items reset when you leave or reload. The rest of this guide uses a signed-in workspace with real persistence.

## Set up access

1. Open the URL configured for your installation. The local default is [http://localhost:3000](http://localhost:3000). Keep the same hostname, including when using passkeys.
2. Select **Set up account**. Enter the one-time token from the operator, a name for your private workspace and a new password of at least 15 characters.
3. Add the QR code or manual key to your authenticator. Confirm with a six-digit code. Store your recovery codes privately.
4. Wait for the next code, then sign in with the email used by the operator, your password and the new code. Under **Settings**, you can add a passkey for future sign-ins.

Use the workspace picker to create another private workspace or switch between them. Each has its own accounts and settings. Workspace names are labels. Naming one “Business” leaves both optional features off.

## Distinguish accounts at different banks

On **Add account**, give the account a name such as “Checking”. The **Bank or institution** field is optional. Start typing a bank, credit union, lender or brokerage. Pick a suggestion with a click, a tap or the arrow keys and Enter. Banks already used in this view appear first when the field is empty.

If your institution is missing, type its full name and choose **Create account**. You can also select **Use “…”** to confirm what you typed. PennyOS remembers that name for future suggestions. Search stays local. For recognized results, the PennyOS server can request an icon from the bank’s public website. It sends no financial data or account credentials and does not save the image. If it cannot identify the site or load its icon, you’ll see initials. You can still create the account and import statements offline.

Two accounts named “Checking” can appear as **Checking · Wells Fargo** and **Checking · Chase**. Search by either name in **Accounts**. Check the full label when choosing the destination for a statement or a transaction rule.

For an existing account, open **Accounts**, select the account and expand **Edit account**. Enter, change or clear the institution and choose **Save account**. This keeps the balance, transaction history and rules attached to the same account.

## Import a sample statement

Use a new, empty workspace for the numbers below. On a phone, open **Menu** for the navigation links.

1. In Overview, switch **My records** to **Sample records**. Look for the sample data notice. This selection stores fictional records separately in the database. The optional design previews at `/preview` and `/personal-preview` are separate simulations.
2. Select **Add account**. Name it “Demo checking”, leave the type as **Bank** and currency as **USD**, and enter `1250.50` as the opening balance with valuation date `2026-04-30`. Select **Create account**.
3. Choose **Import CSV**. Select **Download sample USD transactions**. You can also get [the same file](../public/checking-example.csv) from this repository.
4. Confirm the destination account and activity source. Select the file and choose **Preview import**. Expect four new rows. Preview saves your decisions for review without adding any transactions.
5. Choose **Apply import**. Wait for **4 of 4 processed**. Reload to see the saved status. Use **Preview another file** with the same statement to check that four duplicates are identified. Reapplying leaves four transactions.
6. Open **Overview**, choose **Dates and accounts**, and set **From** to `2026-04-01` and **Through** to `2026-04-30`. Choose **Apply filters**. The default period is the current month in UTC, so the example activity may be outside the initial range.

| What to check | Expected result |
| --- | --- |
| Net worth | $1,250.50 from the balance dated April 30 |
| Income | $5,200.00 from Sample pay |
| Spending | $2,450.50 from rent and groceries |
| Net income after spending | +$2,749.50 |
| Transfer | $500.00 out, unmatched until the other side is recorded |

The balance is an observation on a date. Changing activity leaves that observation intact. The income and spending difference covers a period and excludes the transfer.

Open **Activity** and select a transaction description to see the imported values and change its classification. Reimporting a source revision preserves your correction. If the connection drops during an import, use **Check saved status** or **Recent imports** before starting over. A stale preview needs another review. See the [CSV guide](https://github.com/Penny-Labs/pennyos-api/blob/main/docs/imports.md) for formats, signs and retry rules.

Return to **My records** to confirm the sample account is absent. Keep fictional files in **Sample records**.

## Map a bank export

Try this in **Sample records** with a separate, empty USD bank account. Use the account filter when checking the totals if you already imported the four transactions above.

1. In **Imports**, choose **Download a sample bank export** or save the [fictional export](../public/statement-example.csv). Select the file, check the destination account and choose **Preview import**.
2. Under **Account in file**, choose **Everyday**. The Savings deposit will be left out. Look for the header on line 2 and separate debit and credit columns. In **More fields**, choose **Memo** under **Append memo**.
3. In **Classify statement labels**, set Purchase to **Expense** and Payroll to **Income**. Check for a $43.27 purchase on April 21 and $1,250.00 of pay on April 22, 2026. Choose **Save preview**.
4. Review both transactions. Expand **Source values** to compare them with the file. Apply the import and check **Activity** for April 2026. Income less spending should be $1,206.73 for this account.

For a different export, use **File options** before preview to change the text encoding. In **File layout**, adjust the separator, quotes, header and line range, then choose **Read columns again**. Use the numbered columns and sample values to identify unfamiliar fields. Check the date order, decimal mark and sign convention. A positive purchase on a card statement may need **Positive is money out**.

Choose a bank transaction ID when available. With generated IDs, changed data can appear as a new transaction, and identical purchases on overlapping statements may be indistinguishable. Review duplicates and updates carefully. Unclassified records stay out of income and spending until classified.

### Reuse a mapping

After checking the sample and fixing errors, expand **Saved column mappings**, give the mapping a name and choose **Save mapping**. This keeps your column choices for that activity source in the current workspace, data mode and financial views. It adds no transactions.

On a later export, check the layout first. If the ordered headers match, choose **Use** beside the saved name. A headerless file can match by width alone, so check every column. Select the account in a combined file again. Verify the dates, debit and credit signs and sample amounts before saving a preview. Replacing or removing a mapping leaves earlier imports intact.

## Review a large statement

Choose one file in **Imports**. The browser reads large files in parts and shows progress. **Cancel** stops the transfer. A quoted description can cross lines, and a transaction can span two upload parts. Leave the file intact so the importer can use dates, amount formats and repeated IDs from the entire statement.

The API keeps a temporary copy of large uploads while you review the mapping. **Change file or account** discards it. Saving a preview replaces the temporary copy with the selected transactions and their mapped source values. An unused upload expires after an hour. If it expires or a transfer fails, select the original file again. Use a separate preview for each account in a combined export.

Check the total above the sample. If there are problems, expand the full error list and use **Next errors** to see later lines. Correct the mapping or original file before applying. Saved previews show 20 decisions per page, with errors first. **Last** jumps to the end. **Apply import** processes every page together. An interruption can leave the outcome uncertain in the browser. Reopen the saved job to check its status before retrying.

## Fix or delete an import

Open **Imports** and choose an item under **Recent imports**. Use **Older imports** and **Newer imports** to browse the full history for your selected views. A failed import shows the lines to correct. Choose **Preview another file** to try again. **Delete import** permanently removes that preview and any edits after you confirm. You can also remove a pending or out-of-date preview directly from the list. Applied imports stay with the transaction history, even if they contained only duplicates.

## Categorize a transaction

Open a saved preview and choose **Categorize** or **Edit category**. Classification controls how the amount affects a report. Category groups similar transactions, such as groceries and dining. Choose a familiar name or enter your own. If the description suggests a transfer, check that the money moved between your own accounts before selecting **Mark as transfer**. Give both sides the same matching reference to help PennyOS pair them.

**Save to preview** changes one row. **Restore file values** removes your choice and any rule suggestion from it. Review **Source values** to see what the bank sent. Use **Show transactions** to find unclassified rows, missing categories or duplicates across all pages. **Apply import** still processes the whole file.

For an applied import, select the transaction description and choose **Save correction**. You can also open the transaction in **Activity** or its account. A manual correction survives a later source update. **Restore latest source** removes the correction or rule result and uses the most recent source values.

If someone changes the transaction while you are editing, your draft stays visible. Note any changes you want to keep before choosing **Load latest transaction**. Review the new values and make your correction again. If the latest statement supplies a cost basis for a sale you had classified differently, **Use sale and keep category** lets you retain your category. Save the correction to include the proceeds and known gain or loss in investment activity.

### Review an applied file

Choose **Review imported transactions** to see entries added or changed by this file. A duplicate keeps the review status of the earlier entry. A later update belongs to the later file and needs review again. Open **Unreviewed** to work through the remaining items. Choose **Mark reviewed** on a checked entry or **Save and mark reviewed** while correcting the category or classification.

For several entries, select rows or select the current page, then choose **Select all** for the full set of matches. **Edit selected** lets you review the list before changing classification, category, tags and flags together. Fields left unchanged keep their current values. For selections above 10,000 entries, each group saves separately. If a group fails, check the saved count and refresh before trying again.

## Automate recurring transactions

1. From a preview row, choose **Create rule for similar transactions**. From a posted transaction, choose **Create rule**. You can also start from **Transaction rules** in the navigation.
2. Give the rule a name. Keep the part of the description that repeats. For example, use **Starts with** and “RECURRING TRANSFER TO SAVINGS” to leave out changing reference numbers. Choose **Money out**, **Imports** and **Transfer**, then enter “Savings” for the category.
3. Choose **Test rule**. Check the account, number of changes and examples. Testing from a preview covers all its pages. Testing from an applied statement covers transactions whose current revision came from that statement. Testing from **Transaction rules** uses the account's full current history, even outside the selected report dates.
4. Choose **Save rule** to leave existing transactions and previews unchanged. Choose **Save and apply** after a test to also update those matching records. For a preview, you still need **Apply import** to post its transactions. Manual corrections stay protected. A saved rule persists even if you later discard that preview.

Use **Rename matches to** for a shorter merchant name. For example, a rule matching “STUDIO REF” could display “Art school” for each purchase. The original description stays available for matching and review. **Ignore matches in reports** excludes those entries from budgets and cash flow. Posted entries still count in balance checks by default.

Open **Edit details** to make an exception for one transaction. A personal display name and your choice to include or ignore a transaction survive statement updates. Choose **Use rule name** or **Follow reporting rules** to follow the rule again.

Use **Review a saved rule** on a statement to try an existing rule. Saving edits there changes that account's rule going forward. **Transaction rules** also lets you edit, test, pause, resume or delete rules. Pausing or deleting a rule keeps existing classifications. A manual application after testing uses just the selected rule.

Choose **Combine conditions** to match several fields. For example, require an amount of at least 20 and add a group that matches either of two merchant names. Amounts use positive values in the account currency. Use **Direction** to choose purchases or deposits. Mark **Case sensitive** only where capitalization matters.

Save as **Draft** to keep working without applying the rule. Active rules run from the lowest priority number up. A match normally stops the search. Turn on **Continue to later rules after a match** to let later matches add tags and fill actions that were left blank. Your own tags override suggestions, even if you clear them. Choose **Use rule tags** when editing a transaction to follow suggestions again.

## Archive an account

Open an account and expand **Edit account**. Choose **Archive account** and confirm. Its activity, rules and imports leave the active lists, including older reporting periods. Restore the account in **Accounts → Archived accounts** to bring back the same records. Unlink any attached debt, scheduled items and savings goals before archiving. To keep an account visible while omitting its totals, edit its inclusion setting instead.

## Read the charts

After importing the four April examples, return to **Overview**. Choose **Daily** to see $5,200 of income on April 1, $2,300 spent on April 2 and $150.50 spent on April 3. Switch to **Running total** and expand **View cash flow as a table**. The last row shows $2,749.50 of net flow. Choose a date to inspect the supporting activity. Daily rows open one day. Running totals open the period up to that day.

**Dates and accounts** controls the scope of the charts. Periods of up to 62 days use daily points. Longer selections group activity by month, year or blocks of years. All selected transactions contribute to the calculations, including entries beyond the five most recent.

The **Spending flow** Sankey diagram uses wider bands for larger amounts. In the April example, follow Salary through Cash flow to Housing, Groceries and Left over. The $500 transfer moves money between accounts and stays outside the diagram. A shortfall means spending exceeds recorded income after refunds. Left over is the period’s net flow and can differ from the bank balance.

- Choose a slice or name under **Spending by category** to open its transactions. Expand **Other** for the remaining categories. A refund reduces its category. A category with more refunds than expenses reduces the net total and appears under **Net refunds** in the flow diagram. Only positive categories get a slice.
- In **Accounts** and **Net worth**, compare types of assets and use **Show debt** when liabilities are available. Check the missing balance count before relying on a partial total.
- In **Portfolio → Holdings**, select a symbol in **Holdings allocation** to see which accounts hold it. The chart uses the reported positions. An account balance can also cover holdings that have no statement yet.
- **Activity** shows recorded USD money in and out by day, or by month for periods longer than 62 days. Transfers and unclassified entries are included here. **Income and spending** only includes transactions that qualify for those totals. Choose a chart column, a date in the table or a category to inspect the supporting records.
- **Overview**, **Net worth** and **Portfolio** show a trend beside the total once the selection has two complete observation dates. Choose **History** for the full series and the change between the first and last complete dates. That change includes deposits and withdrawals. Expand **View history as a table** to check the exact balances. A missing balance leaves a gap. For very large values, the vertical axis shows changes from a labeled starting amount.
- In **Portfolio**, choose a holding symbol to see its statement prices in the selected period. Record the total value and quantity on at least two dates for a chart. Prices are the total value divided by units, rounded to cents. The chart uses the current holdings source, takes the latest statement on each date and leaves gaps for unknown prices. There is no live market feed. Open the same symbol in the account to review its full statement history.

### Print a statement

In **Net worth** or **Portfolio**, choose **Dates and accounts** to set the reporting period and scope, then open **Statement**. Check the workspace, views and data mode before sharing a copy. Choose **Print or save PDF** to open your browser’s print dialog.

**Export balances CSV** includes the latest observation for each account through the end date. Look for stale balances and a known subtotal when the full USD value is unavailable. **Export history CSV** appears when there are observations in the period. It uses exact dates, so a missing value can leave a gap even if a balance is available above. Unknown amounts are blank in the file. Change uses the first and last complete dates and includes deposits and withdrawals. Keep these files private.

### Review a portfolio

In **Portfolio**, **By account** shows reported balances separately from underlying positions. Choose **Holdings** to combine equal symbols across included USD investment accounts. Expand a symbol to inspect the accounts, statement dates, quantities and cost basis. **Export holdings CSV** keeps one row per account and symbol. Empty value or basis fields mean unknown.

Choose **Target mix** to save percentages for the whole USD portfolio in the current financial views. Select all investment accounts to make that comparison. Use **Start from holdings** to prefill the form from recorded values, or **Set targets** to enter your own symbols and percentages. Add up to exactly 100%. The gap is measured in percentage points. A missing statement or unknown position value prevents the weight comparison. No orders are placed.

**Investment income** groups recorded dividends, interest and distributions by month and investment account. Only dividends and interest count toward the displayed income total. Select an amount for the underlying transactions or choose **Export payouts CSV**. The first and last month respect the selected dates.

## Trace a balance

- **Accounts** shows dated balances and the source for each field. A second statement for an existing account belongs under **Sources**. Confirm the match and choose which fields it supplies. If a proposed match belongs elsewhere, choose **Decline match** to release the reference. A verified source keeps its history. Use **Choose fields** on another source to change which values or transactions appear in reports.
- **Portfolio** includes brokerage, retirement and HSA accounts. Use **Reported equity** for a statement balance, or **Sum of holdings including cash** for complete dated holdings. Enter total market value per position. Leave unknown basis blank.
- **Net worth** explains the contribution or omission of each account. Enter debts as positive amounts owed. Choose **Already deducted from** only when the selected asset value already reflects that debt. A separate debt still appears in gross debt.
- **View history as a table** gives exact recorded dates and identifies gaps. Add valuations on the same dates for all included accounts to see a complete series. An observed zero differs from an unknown amount. Non-USD records remain visible without currency conversion.

### Compare a statement with posted transactions

In a bank or card account, record a known closing balance on a date before today. Expand **Compare balances with posted transactions**. Pick that opening date and a later through date, then choose **Check balance**. The comparison starts the day after the opening balance. It includes transfers, payments and the full posted amount of a split purchase. Pending transactions stay out. Use **Leave out fully ignored transactions** if you deliberately excluded duplicates.

The difference is the recorded closing value less the expected value. Use **View period transactions** to check signs, dates and missing entries. With no closing value on the selected date, the screen shows an estimate. **Record closing balance** selects the date and lets you enter the amount from your statement. The check itself cannot change a balance.

## Try optional views

Enable **Household** or **Business** independently in **Settings**. Use **Financial views** to select Personal, Household or specific businesses. Create a business there with **Add business**. These features organize a single manager's records. They do not grant another user access.

A joint account appears once in a combined Personal and Household view. A Personal **Ownership stake** uses the value you enter directly. Selecting its business includes the underlying business accounts in place of the stake. A percentage alone does not establish value. Disabling a feature hides its records, including linked joint accounts or stakes. Re-enabling it restores access.

See the [reporting rules](https://github.com/Penny-Labs/pennyos-api/blob/main/docs/reports.md) for movement matching, unknown amounts, inclusion and dated changes.

## Edit a transaction

Save each section before moving on. If you change a classification, details or a split and then switch sections or close the transaction, choose **Keep editing** to return to the draft or **Discard changes** to leave it. The draft lives only in the open editor. Reloading the page loses unsaved edits.

Open a transaction and choose **Edit details**. You can set a display name, posting date, signed amount, payment channel, notes, and comma-separated tags. Changed fields follow your edits across statement updates. To release the overrides, choose **Use source values** and save. Original statement revisions remain available.

Pending and ignored entries stay visible but do not count toward cash flow. Clear the pending flag when a transaction posts. Use **Tax deductible** for your own review. It does not change totals or determine eligibility. Classification changes and transaction details have separate save buttons.

### Remove or recover a manual entry

For a manual transaction, choose **Remove manual entry** and check the account, date and amount before confirming. This takes the transaction out of activity, balance checks and budgets. It leaves reported balances and scheduled reminders alone. If you recorded a bill separately, review it in **Recurring**.

To undo this, open **Removed manual entries** under the original account or in **Transactions** with the right dates and accounts selected. Choose **Restore** beside the entry. Its notes, tags, review status and splits come back with it. You only see this list when you have removed entries in the selection.

Imported entries stay with their statements. To leave an imported entry out of spending, open **Edit details** and mark it ignored.

### Divide a purchase

Open a classified expense, refund, dividend, interest payment or income entry and choose **Split transaction**. Enter the amounts as positive numbers, choose **Equal**, or use **Percentages** that add to 100%. You can add a note and ignore a portion. For a $30 purchase with $20 of Books and $10 of Supplies, ignoring Supplies leaves $20 in spending. The bank still shows one $30 charge.

The transaction list shows the full signed amount. Category totals and exports use matching parts. When the statement changes an allocated amount or type, look under **Show only → Split needs review**. Edit or remove the split before the transaction can count again.

## Review spending and set a budget

In **Transactions**, choose **Dates and accounts** to change the reporting period. Use **All dates** to find older transactions. On a phone, open **Filters & sort** for category, type, tag, amount and ordering controls. Search by name, note, reference or tag. Under **Export**, choose **CSV** for a spreadsheet or **JSON** for a list of records with amounts stored as decimal strings. Both formats include notes and tags. Keep downloads private. If you select transactions across several pages, only those entries are exported. Otherwise the download covers all matches in sort order. Changing filters clears the selection. Only matching allocations of a split appear in the export.

In **Categories & Tags**, save a name from your transactions or create a new one. Choose a top-level category to group related spending together. A tag can span multiple categories. Open a transaction and choose **Edit details** to assign tags. Click a used name in the list to see matching entries. Dependencies appear beside each name before you can delete it.

In **Budgets**, choose **Create budget** and enter expected earnings, a spending target, and dates. Use **Edit allocations** to divide the target. Allocate the parent first, then set limits for its children. A $100 Dining limit inside a $300 Food budget leaves $200 for other Food spending. Any target left unallocated covers everything else.

To estimate a new budget, choose **Suggest from past activity** and a period of 1, 3, 6 or 12 complete months. **Preview estimates** shows the monthly totals used. Months with no classified income or spending stay out of the average. A partial statement can still affect the estimate. Review the proposed amounts and choose **Use estimates** to populate the form. Check the allocations and save the budget.

Actual spending includes classified expenses less refunds in the chosen currency. Ignored and pending transactions stay out. The budget belongs to this workspace, set of views and data mode. Close a period to lock its plan. Later statement updates still affect actuals. New periods start with the previous allocations. Deleting an entire budget removes all of its periods and keeps the financial records.

## Track recurring items, savings and alerts

For a single payment, open the transaction and choose **Track as recurring**. Check the date, account, frequency and amount before saving. Open **Recurring** after importing statements. Review suggested matches and price changes, then save, adjust or dismiss each one. You can also add one-time bills, regular subscriptions or paydays by hand. **All recurring** includes paused, dismissed and cancelled items. Choose **Calendar** and select a date for the amounts. **Upcoming** covers the next 30 days.

Set a reminder and a follow-up to track a trial, cancellation or rate review. PennyOS only tracks what you record. You still need to contact the provider to change a subscription or pay a bill.

Use **Savings goals** to compare your target against a manually recorded amount or the full dated balance of a bank account. Monthly amounts are plans. PennyOS never moves the money. **Alerts** checks the selected view for scheduled items, price changes, budget progress and the balance and expense thresholds you set. Alerts refresh when you open the screen or choose **Refresh**. They are visible inside the app.

Use **Dismiss** for a specific alert or **Snooze until tomorrow** for a temporary reminder. Choose **Set aside** and **Restore** to bring back a current alert. A later occurrence of the same bill can still alert you.

In the Personal view, open **Credit score** and choose **Add score** to record a dated observation. Match the source and model when updating that series. Set a review date or drop reminder if useful. The graph and reminders use only the observations you enter.

## Understand spending changes

Open **Insights** to compare a month with the previous month. Custom date ranges use the preceding range of the same length. Click a category or merchant to inspect the matching transactions. Clear **Include bills** to set aside utilities, subscriptions, bills and matches from the recurring schedule. The merchant and category links carry that choice into the transaction totals and exports.

In **Spending changes**, the largest increases and decreases appear first. The bars share a zero line, with net refunds on the left. Select an amount under **Previous** or **Selected** to open that period’s transactions. An unlinked zero means the category had no activity during that period. Comparisons need classified income or spending in both periods.

Under **Spending flow**, choose **Cash flow** for net spending or **By merchant** to follow purchases through their categories to the stores. The merchant diagram uses purchase amounts before refunds, since a refund may refer to a different purchase. Each split follows its own category. Use **Zoom in**, **Zoom out** and **Reset zoom** to inspect the diagram. Expand **View flows as a table** for exact amounts.

Choose a budget period to compare cumulative spending with the target. The solid line stops on the last observed day. **Budget pace** spreads the target evenly over the period. **Projected** extends the daily average through the end of an active period when net spending is positive. The projection does not predict when bills will arrive. Completed periods show actual spending and the plan. Selecting a subset of accounts or excluding bills hides the full budget target.

In **Forecast**, start from known USD bank balances and the last three complete months. Only months with classified income or spending contribute to the averages. Fixed expenses use recorded bill categories and matches to your saved schedule. Variable expenses cover the rest. A negative average from refunds starts at zero. Review the number of known balances before using an estimate. Debt exposure includes debts already deducted from an asset’s value. Adjust the buffer, monthly amounts and assumptions to explore a range of outcomes. The simulation is illustrative. **Reset assumptions** restores the inputs for this view. **Refresh** reloads the underlying balances and activity. Neither action writes account values.
