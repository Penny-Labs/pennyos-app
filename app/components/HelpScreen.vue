<script setup lang="ts">
defineProps<{ workspaceId: string }>()
const route = useRoute()
const topics = [
  ['How do I start?', 'Add a bank account or card. Record a dated balance for net worth, then import transactions to see spending. Use Sample records to experiment separately.', 'accounts', 'Manage accounts'],
  ['What if my bank is missing?', 'On Add account or Edit account, type its full name in Bank or institution. You can save the name as typed or pick a suggestion. Search stays local. PennyOS fetches icons from public bank sites without sending account details or saving images. If an icon is unavailable, you’ll see initials.', 'accounts', 'Open accounts'],
  ['How do I fix a statement?', 'Open a saved preview to review its errors or discard it. Applied statements stay in history. Open an individual transaction to edit its details or classification.', 'imports', 'Review statements'],
  ['Can I reuse my CSV setup?', 'After checking the sample, open Saved column mappings and give the mapping a name. For each new file, review the layout and sample and select the account in the file again.', 'imports', 'Open imports'],
  ['How do I finish checking a statement?', 'Open an applied file and choose Review imported transactions. Select Unreviewed to find entries that need attention. You can save a correction and mark it reviewed together.', 'imports', 'Choose an import'],
  ['How do I remove a manual transaction?', 'Choose Remove manual entry in the transaction. To undo this, open Removed manual entries on the account or in Transactions for the same dates. Imported transactions stay with their statements.', 'transactions', 'Check transactions'],
  ['How do I split a purchase?', 'Choose a classified transaction, then Split transaction. Enter positive amounts, divide equally or use percentages. PennyOS keeps ignored parts on the statement and excludes them from spending.', 'transactions', 'Find a transaction'],
  ['Why is spending missing?', 'Choose the correct dates and accounts. Check pending, ignored and unclassified entries. Transfers, loan payments and purchases of investments stay separate from spending.', 'activity', 'Check cash flow'],
  ['How do I categorize repeat purchases?', 'Create a rule from a transaction. Test it against the account and review matches before applying it to existing activity. Manual corrections take priority.', 'rules', 'Review rules'],
  ['How do I plan a month?', 'Choose a budget and date range. Set a spending target, then assign category amounts. Subcategories draw from their parent’s amount.', 'budgets', 'Plan spending'],
  ['How do I compare balances?', 'Open a bank or card account with a prior dated balance. Choose Compare balances with posted transactions. Transfers count in this check. Pending entries stay out.', 'accounts', 'Check an account'],
  ['Where can I find recurring charges?', 'Review suggestions from your previous statements or open a payment and choose Track as recurring. A reminder or cancellation note only updates PennyOS.', 'recurring', 'Review recurring items'],
  ['How do I bring back an alert?', 'Choose Set aside to see snoozed or dismissed occurrences that still apply. Restore returns an occurrence to the active list.', 'alerts', 'Review alerts'],
  ['Why is net worth partial?', 'Review missing valuations, stale dates and currencies without conversion. A liability already included in equity is deducted only once.', 'net-worth', 'Check the breakdown'],
  ['Why do my holdings and portfolio totals differ?', 'Holdings use statement values. Portfolio value can use a reported account balance instead. Open By account to check the date and source. Target mix compares complete position statements and never places trades.', 'portfolio', 'Review investments'],
  ['How do I secure my workspace?', 'Manage your sign-in methods, generate recovery codes or sign out of all sessions in Settings. Store recovery codes somewhere safe.', 'settings', 'Open security settings'],
] as const
</script>

<template>
  <section class="panel stack">
    <h2>Using PennyOS</h2>
    <details v-for="[title, text, page, label] in topics" :key="title" class="entry">
      <summary>{{ title }}</summary>
      <div class="stack"><p>{{ text }}</p><WorkspaceLink :to="bookLink(workspaceId, route.query, page)">{{ label }}</WorkspaceLink></div>
    </details>
    <small><a href="/licenses/index.html" target="_blank" rel="noopener">Bank directory, logo and chart credits</a></small>
  </section>
</template>
