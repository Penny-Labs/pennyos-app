<script setup lang="ts">
import type { BalanceSheet, Snapshot } from '~/utils/reports'

const props = defineProps<{ history: Snapshot[], portfolio: boolean, change: NonNullable<BalanceSheet['netChange']> }>()
const path = computed(() => balanceTrend(props.history, props.portfolio, props.change.from, props.change.through))
function showHistory() {
  document.getElementById('history-title')?.focus()
}
</script>

<template>
  <button type="button" class="link trend" aria-controls="history-title" @click="showHistory">
    <svg aria-hidden="true" viewBox="0 0 140 40" :class="{ positive: isPositive(change.amount), error: change.amount.startsWith('-') }">
      <path :d="path" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" />
    </svg>
    <span>
      History · {{ signedCash(change.amount) }}
      <small>{{ change.from }} – {{ change.through }}</small>
    </span>
  </button>
</template>

<style scoped>
.penny .trend { display: grid; align-items: center; justify-items: center; gap: 3px; max-width: 175px; }
.trend svg { width: 136px; max-width: 100%; }
.trend small { font-size: 12px; }
@container (max-width: 445px) {
  .penny .trend { grid-template-columns: minmax(0, 1fr) 165px; width: min(100%, 285px); max-width: 100%; justify-items: start; gap: 10px; padding: 0; text-align: left; }
}
</style>
