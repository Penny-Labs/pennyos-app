<script setup lang="ts">
defineProps<{ workspaceId: string }>()
const route = useRoute()
const topics = [
  ['How do I start?', 'Add a bank account or card. Record a dated balance for net worth, then import transactions to see spending. Use Sample records to experiment separately.', 'accounts', 'Manage accounts'],
  ['How do I fix a statement?', 'Open a saved preview to review its errors or discard it. Applied statements stay in history. Open an individual transaction to edit its details or classification.', 'imports', 'Review statements'],
  ['Why is spending missing?', 'Choose the correct dates and accounts. Check pending, ignored and unclassified entries. Transfers, loan payments and purchases of investments stay separate from spending.', 'activity', 'Check cash flow'],
  ['How do I categorize repeat purchases?', 'Create a rule from a transaction. Test it against the account and review matches before applying it to existing activity. Manual corrections take priority.', 'rules', 'Review rules'],
  ['How do I plan a month?', 'Choose a budget and date range. Set a spending target, then assign category amounts. Subcategories draw from their parent’s amount.', 'budgets', 'Plan spending'],
  ['Why is net worth partial?', 'Review missing valuations, stale dates and currencies without conversion. A liability already included in equity is deducted only once.', 'net-worth', 'Check the breakdown'],
  ['How do I secure my workspace?', 'Manage your sign-in methods, generate recovery codes or sign out of all sessions in Settings. Store recovery codes somewhere safe.', 'settings', 'Open security settings'],
] as const
</script>

<template>
  <section class="panel stack">
    <h2>Using PennyOS</h2>
    <details v-for="[title, text, page, label] in topics" :key="page" class="entry">
      <summary>{{ title }}</summary>
      <div class="stack"><p>{{ text }}</p><WorkspaceLink :to="bookLink(workspaceId, route.query, page)">{{ label }}</WorkspaceLink></div>
    </details>
  </section>
</template>
