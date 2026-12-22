<script setup lang="ts">
defineProps<{ name: string }>()
const paths: Record<string, string> = {
  overview: 'M3 3h7v8H3z M14 3h7v5h-7z M3 15h7v6H3z M14 12h7v9h-7z',
  accounts: 'M3 9h18L12 3 3 9z M5 12v6m5-6v6m4-6v6m5-6v6M3 21h18',
  transactions: 'M3 7h17l-4-4m5 14H4l4 4',
  activity: 'M2 12h5l3-8 4 16 3-8h5',
  budgets: 'M5 4h14v16H5z M8 8h8m-8 4h2m4 0h2m-8 4h2m4 0h2',
  categories: 'M3 3h9l9 9-9 9-9-9z M8 7a1 1 0 1 1-.1 0',
  portfolio: 'M3 7h18v13H3z M8 7V4h8v3 M3 12h18m-11 0v2h4v-2',
  'net-worth': 'M3 4v16h18 M6 15l4-5 4 2 6-8 M16 4h4v4',
  imports: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  rules: 'M4 6h9m4 0h3M4 12h3m4 0h9M4 18h7m4 0h5 M13 4h4v4h-4z M7 10h4v4H7z M11 16h4v4h-4z',
  settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6 M10 3h4l1 2 3 1 2 3-1 3 1 3-2 3-3 1-1 2h-4l-1-2-3-1-2-3 1-3-1-3 2-3 3-1z',
  runtime: 'M3 4h18v6H3z M3 14h18v6H3z M6 7h1m-1 10h1',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',
  insights: 'M11 3a9 9 0 1 0 10 10H11z M15 3v6h6a8 8 0 0 0-6-6z',
  forecast: 'M3 17l5-6 4 3 4-7 M16 7l5-3 M16 7l5 11 M16 7l5 4',
  recurring: 'M4 12a8 8 0 0 1 14-5l2 2V4m0 5h-5 M20 12a8 8 0 0 1-14 5l-2-2v5m0-5h5',
  goals: 'M12 3a9 9 0 1 0 9 9 M12 7a5 5 0 1 0 5 5 M12 12l8-8m-4 0v4h4',
  alerts: 'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4z M10 20q2 2 4 0',
  credit: 'M3 5h18v14H3z M3 10h18 M7 15h4',
  signout: 'M11 4H4v16h7 M9 12h12l-4-4m4 4-4 4',
}
</script>

<template>
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
    <path :d="paths[name]" />
  </svg>
</template>
