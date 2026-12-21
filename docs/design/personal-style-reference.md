# PennyOS Personal overview design

Personal opens with the user's net worth, what they own, and what they owe. The overview uses the archived app's dark surfaces, pale blue accents, and green Penny mark. The spacious layout gives the current figures room to breathe and puts supporting balances and history within reach. This design is part of [UI Phase 1](https://github.com/Penny-Labs/pennyos-app/issues/3). The financial overview ships in [UI Phase 6](https://github.com/Penny-Labs/pennyos-app/issues/8).

## Review the mockups

- [Desktop mockup](personal-desktop.png) shows the open workspace picker in the sidebar and the Personal overview at 1440 × 900.
- [Mobile mockup](personal-mobile.png) shows the open workspace picker in the header and the full overview at 390 pixels wide. Net worth leads, with account balances directly below it.
- [Create workspace mockup](workspace-create.png) shows the form for naming a new workspace.
- [Interactive mockup](personal-overview.html) lets you switch workspaces, create one of your own, and view the net worth history as a table. The preview starts in Personal and resets on reload.

## Color

The dark reference starts with the archived app's `#121318` surface and `#1A9337` in its Penny mark and portfolio chart. The pale blue comes from the archived dashboard reference and the [PennyOS site theme](https://github.com/Penny-Labs/pennyos.com/blob/main/plugins/vuetify.js). The mark in the mockup is from the existing PennyOS favicon artwork. The light values below are the matching appearance for future use.

| Role | Dark | Light |
| --- | --- | --- |
| Page background | `#121318` | `#FAF8FF` |
| Sidebar and mobile header | `#16171D` | `#F4F3FA` |
| Card surface | `#1E1F25` | `#FFFFFF` |
| Raised snapshot and selected row | `#282A2F` | `#EEEDF4` |
| Primary text | `#F1F0F7` | `#1A1B21` |
| Secondary text | `#C5C6D0` | `#45464F` |
| Row dividers | `#393B45` | `#C5C6D0` |
| Control outline | `#777B8A` | `#757780` |
| Active navigation and focus | `#B2C5FF` | `#495D92` |
| Text on a filled blue control | `#182E60` | `#FFFFFF` |
| Brand mark | `#1A9337` | `#1A9337` |
| Financial chart mark | `#1A9337` | `#167731` |
| Positive amount text | `#83CE91` | `#176B32` |

Use blue for navigation and focus, green for the mark and selected data, and neutral ink for the net worth total. Give positive amounts an explicit plus sign where direction matters. Keep labels and values legible independently of color.

## Typography and spacing

- Use the existing system sans-serif stack. Use tabular numerals for amounts and align lists by their right edge.
- Use 28 px for the desktop page title and 24 px on mobile. Net worth is the largest figure at 34–46 px. Use 17 px for card titles, 14–16 px for rows, and 12–13 px for dates, currency, and sample data labels.
- Use a 228 px desktop sidebar, 36 px desktop content gutters, and a 20 px grid gap. Mobile has 16 px gutters and a 16 px gap. Cards use a 12 px corner radius and flat surfaces.
- Keep the desktop account and cash flow cards aligned under the lead card. Stack cards in reading order at narrow widths. The chart stays full width at each size.

## Workspace picker and navigation

Show the active workspace in the desktop sidebar and mobile header. Open the picker to see the workspaces available to the user. The sample list contains Personal, Business, and Family. Users choose their own names when they create workspaces.

**Create workspace** opens a form with a **Workspace name** field. After creation, the new workspace appears in the picker and its overview opens. In the preview, only Personal has sample financial records. Switching to another workspace shows its empty state.

Overview and Settings are available in the desktop sidebar and in the mobile Menu. Highlight the selected workspace and destination. Close the picker or menu after selection and move focus to the destination heading. Escape closes either disclosure and returns focus to its control.

## Financial cards, tables, and charts

- **Net worth.** Put the total, reporting currency, valuation date, assets, and debts together. The sample account balances sum to $86,400 USD in assets. With $26,400 in debts, the sample total is $60,000. The app will display the API's authorized aggregates.
- **Account balances.** Use a two-column table with account names on the left and amounts aligned on the right. Keep the date visible and use one row per supporting account.
- **Income and spending.** Label the period separately from the snapshot date. Direct labels and values identify the bars. The sample June totals are $5,200 income and $3,950 spending, for +$1,250 net cash flow.
- **Net worth history.** Give dated history its own card under the current figures. Plot only available snapshots, leave a gap where a snapshot is unavailable, and offer the same dates and values in a table. The mockup leaves March unplotted and labels it unavailable. Display a single known snapshot with its date when history is too sparse for a trend.

## Contrast and focus

Use at least 4.5:1 contrast for normal text and 3:1 for large text and meaningful control indicators or chart marks. The dark secondary text is 8.45:1 on the raised surface, the pale blue focus color is 8.43:1 on the same surface, and the green chart line is 4.13:1 on its card. Use the lighter green for positive text on dark cards. [W3C text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [W3C non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

Use a visible 2 px focus outline with a 3 px offset. Keep focused controls visible when a menu opens or closes. Use 44 px minimum touch heights for menu items, workspace choices, and form controls. [W3C visible focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)
