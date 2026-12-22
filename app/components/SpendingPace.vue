<script setup lang="ts">
import type { FlowRecord } from '~/utils/reports'
import type { TimelineSeries } from '~/utils/timeline'

const props = defineProps<{
  records: FlowRecord[]
  from: string
  through: string
  end: string
  currency: string
  target?: string
}>()
const table = ref(false)
const money = (amount: bigint) => cash(fromCents(amount), props.currency)
const target = computed(() => props.target === undefined ? undefined : cents(props.target))
const pace = computed(() => spendingPace(props.records, props.from, props.through, props.end, target.value))
const explanation = computed(() => [
  'Actual spending includes refunds through ' + props.through + '.',
  pace.value.projected !== null && 'The projection extends the daily average through ' + props.end + '.',
  target.value !== undefined && 'Budget pace spreads the target evenly across the period.',
].filter(Boolean).join(' '))
const difference = computed(() => target.value !== undefined ? target.value - (pace.value.projected ?? pace.value.actual) : undefined)
const series = computed<TimelineSeries[]>(() => {
  const lines: TimelineSeries[] = [{ name: 'Actual', style: 'line', color: expenseColor }]
  if (pace.value.projected !== null) lines.push({ name: 'Projected', style: 'dashed', color: '#ffd299' })
  if (target.value !== undefined) lines.push({ name: 'Budget pace', style: 'dashed', color: chartColors[0]! })
  return lines
})
</script>

<template>
  <section v-if="pace.hasActivity && series.length > 1" class="panel stack pace" aria-label="Spending pace">
    <div class="row">
      <h2>{{ pace.projected === null ? 'Actual vs. planned' : 'Actual vs. projected' }}</h2>
      <small>{{ currency }} · {{ from }} – {{ end }}</small>
    </div>
    <div class="legend">
      <div v-for="(item, i) in series" :key="item.name" :style="{ '--ink': item.color }">
        <small :class="{ dashed: item.style === 'dashed' }">{{ item.name }}</small>
        <strong>{{ money(i === 0 ? pace.actual : pace.points.at(-1)!.values[i]!) }}</strong>
      </div>
    </div>
    <LazyTimelinePlot
      v-if="pace.points.length > 1" :points="pace.points" :series="series" :currency="currency"
      label="Cumulative spending over the period. Exact amounts in the spending pace table."
    />
    <p v-if="difference !== undefined" :class="{ error: difference < 0n }">
      {{ pace.projected !== null ? 'Projected' : through < end ? 'To date' : 'Finished' }}
      <template v-if="difference === 0n">on target.</template>
      <template v-else>{{ money(magnitude(difference)) }} {{ difference < 0n ? 'over' : 'under' }} target.</template>
    </p>
    <small>{{ explanation }}</small>
    <details v-if="pace.points.length > 1" @toggle="table = ($event.target as HTMLDetailsElement).open">
      <summary>View spending pace as a table</summary>
      <table v-if="table" aria-label="Spending pace by date">
        <thead><tr><th>Through</th><th v-for="item in series" :key="item.name" class="number">{{ item.name }}</th></tr></thead>
        <tbody>
          <tr v-for="point in pace.points" :key="point.range">
            <td>{{ point.range }}</td>
            <td v-for="(value, i) in point.values" :key="i" class="number">{{ value === null ? '—' : money(value) }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </section>
</template>

<style scoped>
.pace { container-type: inline-size; }
.legend { display: flex; flex-wrap: wrap; gap: 12px 28px; }
.legend small::before { content: ''; display: inline-block; width: 16px; margin-right: 5px; vertical-align: middle; border-top: 2px solid var(--ink); }
.legend .dashed::before { border-top-style: dashed; }
.legend strong { font-size: 18px; letter-spacing: -.02em; }
.pace details { min-width: 0; overflow-x: auto; }
.pace table { table-layout: auto; }
.pace td { white-space: nowrap; }
.pace summary { padding-bottom: 0; min-height: 34px; }
@container (max-width: 460px) {
  .legend { gap: 12px; }
  .legend strong { font-size: 16px; }
  .pace table, .pace th { font-size: 12px; }
  .pace :is(th,td) { padding-inline: 2px; }
}
</style>
