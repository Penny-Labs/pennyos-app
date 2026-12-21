<script setup lang="ts">
import Button from 'primevue/button'
import type { ActivityReport } from '~/utils/reports'

const props = defineProps<{ report: ActivityReport }>()
const emit = defineEmits<{ select: [bucket: string] }>()
const { from, through } = props.report.period
const monthly = Date.parse(through) - Date.parse(from) >= 62 * 86400000
const points = computed(() => activityPoints(props.report, monthly))
const label = (date: string) => monthly ? date.slice(0, 7) : date
const incoming = computed(() => points.value.some(p => p.value !== '0.00'))
const outgoing = computed(() => points.value.some(p => p.out !== '0.00'))
const title = monthly ? 'Monthly activity' : 'Daily activity'
</script>

<template>
  <section v-if="points.length && (incoming || outgoing)" class="panel stack" aria-labelledby="chart-title">
    <div class="row">
      <h2 id="chart-title">{{ title }}</h2>
      <div class="actions key">
        <small v-if="incoming" class="incoming">Money in</small>
        <small v-if="outgoing">Money out</small>
      </div>
    </div>
    <LazyMoneyChart
      v-if="points.length > 1" :points="points" :monthly="monthly" activity
      :label="title + ' in USD. Select a date in the table for details.'" @select="emit('select', label($event))"
    />
    <small>Recorded USD amounts, including transfers and unclassified transactions. Select a date to see its records.</small>
    <details :open="points.length === 1">
      <summary>Activity by {{ monthly ? 'month' : 'day' }}</summary>
      <table>
        <caption class="sr-only">Recorded money in and out by date</caption>
        <thead><tr><th>Date</th><th class="number">Money in</th><th class="number">Money out</th></tr></thead>
        <tbody>
          <tr v-for="item in points" :key="item.date">
            <td><Button class="link" :label="label(item.date)" @click="emit('select', label(item.date))" /></td>
            <td class="number">{{ cash(item.value) }}</td>
            <td class="number">{{ cash(item.out!) }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </section>
</template>

<style scoped>
.key small::before { content: ''; display: inline-block; width: 9px; height: 9px; margin-right: 6px; background: var(--muted); }
.key .incoming::before { background: var(--green); }
.penny td.number { vertical-align: middle; }
</style>
