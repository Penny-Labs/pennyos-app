<script setup lang="ts">
import type { FlowRecord } from '~/utils/reports'
const props = defineProps<{ records: FlowRecord[], monthly: boolean, currency?: string }>()
const values = computed(() => spendingBy(props.records, r => props.monthly ? r.entry.date.slice(0, 7) : r.entry.date)
  .sort((a, b) => a.name.localeCompare(b.name)))
const points = computed(() => values.value.map(row => ({ date: row.name + (props.monthly ? '-01' : ''), value: fromCents(row.amount) })))
</script>

<template>
  <section v-if="values.length" class="panel stack">
    <h2>Spending over time</h2>
    <LazyMoneyChart v-if="points.length > 1" spending :points="points" :monthly="monthly" :currency="currency" label="Spending after refunds. Values are listed below." />
    <details :open="points.length === 1">
      <summary>Spending by {{ monthly ? 'month' : 'day' }}</summary>
      <table>
        <thead><tr><th>Date</th><th class="number">Transactions</th><th class="number">Spent</th></tr></thead>
        <tbody><tr v-for="row in values" :key="row.name"><td>{{ row.name }}</td><td class="number">{{ row.count }}</td><td class="number">{{ cash(fromCents(row.amount), currency) }}</td></tr></tbody>
      </table>
    </details>
    <small>Recorded {{ currency ?? 'USD' }} expenses less refunds. Only dates with activity appear.</small>
  </section>
</template>
