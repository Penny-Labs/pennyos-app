# Your first workspace

Use a private test installation with a new user. This walkthrough uses the running API and fictional records. It needs no provider credentials. If you still need to start the app, see [the Docker instructions](../README.md#try-the-whole-app) or [the Helm guide](../chart/README.md).

## Set up access

1. Open the URL configured for your installation. The local default is [http://localhost:3000](http://localhost:3000). Keep the same hostname, including when using passkeys.
2. Select **Set up account**. Enter the one-time token from the operator, a name for your private workspace and a new password of at least 15 characters.
3. Add the QR code or manual key to your authenticator. Confirm with a six-digit code. Store your recovery codes privately.
4. Wait for the next code, then sign in with the email used by the operator, your password and the new code. Under **Settings**, you can add a passkey for future sign-ins.

Use the workspace picker to create another private workspace or switch between them. Each has its own accounts and settings. Workspace names are labels. Naming one “Business” leaves both optional features off.

## Import a sample statement

Use a new, empty workspace for the numbers below. On a phone, open **Menu** for the navigation links.

1. In Overview, switch **My records** to **Sample records**. Look for the sample data notice. This selection stores fictional records separately in the database. The optional design previews at `/preview` and `/personal-preview` are separate simulations.
2. Select **Add account**. Name it “Demo checking”, leave the type as **Bank** and currency as **USD**, and enter `1250.50` as the opening balance with valuation date `2026-04-30`. Select **Create account**.
3. Choose **Import CSV**. In **CSV format**, select **Download sample USD transactions**. You can also get [the same file](../public/checking-example.csv) from this repository.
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

## Review a large statement

Choose one file in **Imports**. The browser reads large files in parts and shows progress. **Cancel** stops the transfer. A quoted description can cross lines, and a transaction can span two upload parts. Leave the file intact so the importer can use dates, amount formats and repeated IDs from the entire statement.

The API keeps a temporary copy of large uploads while you review the mapping. **Change file or account** discards it. Saving a preview replaces the temporary copy with the selected transactions and their mapped source values. An unused upload expires after an hour. If it expires or a transfer fails, select the original file again. Use a separate preview for each account in a combined export.

Check the total above the sample. If there are problems, expand the full error list and use **Next errors** to see later lines. Correct the mapping or original file before applying. Saved previews show 20 decisions per page, with errors first. **Last** jumps to the end. **Apply import** processes every page together. An interruption can leave the outcome uncertain in the browser. Reopen the saved job to check its status before retrying.

## Trace a balance

- **Accounts** shows dated balances and the source for each field. A second statement for an existing account belongs under **Sources**. Confirm the match and choose which fields it supplies.
- **Portfolio** includes brokerage, retirement and HSA accounts. Use **Reported equity** for a statement balance, or **Sum of holdings including cash** for complete dated holdings. Enter total market value per position. Leave unknown basis blank.
- **Net worth** explains the contribution or omission of each account. Enter debts as positive amounts owed. Choose **Already deducted from** only when the selected asset value already reflects that debt. A separate debt still appears in gross debt.
- **View history as a table** gives exact recorded dates and identifies gaps. Add valuations on the same dates for all included accounts to see a complete series. An observed zero differs from an unknown amount. Non-USD records remain visible without currency conversion.

## Try optional views

Enable **Household** or **Business** independently in **Settings**. Use **Financial views** to select Personal, Household or specific businesses. Create a business there with **Add business**. These features organize a single manager's records. They do not grant another user access.

A joint account appears once in a combined Personal and Household view. A Personal **Ownership stake** uses the value you enter directly. Selecting its business includes the underlying business accounts in place of the stake. A percentage alone does not establish value. Disabling a feature hides its records, including linked joint accounts or stakes. Re-enabling it restores access.

See the [reporting rules](https://github.com/Penny-Labs/pennyos-api/blob/main/docs/reports.md) for movement matching, unknown amounts, inclusion and dated changes.
