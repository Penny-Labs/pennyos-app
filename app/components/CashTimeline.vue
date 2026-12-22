<script setup lang="ts">
import type { CashFlowInterval, FlowTotals } from '~/utils/reports'
import type { TimelineSeries } from '~/utils/timeline'

const props = defineProps<{ history: CashFlowInterval[], totals?: FlowTotals }>()
defineEmits<{ show: [group: string], range: [from: string, through: string] }>()
const cumulative = ref(true)
const table = ref(false)
const unit = computed(() => cashGranularity(props.history))
const points = computed(() => cashTimeline(props.history, cumulative.value))
const keys = ['income', 'spending', 'net'] as const
const series = computed<TimelineSeries[]>(() => [
  { name: 'Income', color: incomeColor, style: cumulative.value ? 'step' : 'bar' },
  { name: 'Spending', color: expenseColor, style: cumulative.value ? 'step' : 'bar' },
  { name: 'Net flow', color: chartColors[0]!, style: 'dashed' },
])
const summary = computed(() => {
  if (!props.totals) return ''
  const income = cents(props.totals.income)
  const spent = cents(props.totals.spending)
  if (spent < 0n) return 'Refunds exceeded expenses.'
  if (!income) return 'No income recorded in this period.'
  return ratio(spent, income) + '% of income spent after refunds.'
})
function clickable(group: typeof keys[number]) {
  return props.totals && (group === 'net' || (group === 'income' ? props.totals.incomeCount : props.totals.spendingCount))
}
</script>

<template>
  <div class="timeline">
    <div class="legend">
      <div v-for="(key, i) in keys" :key="key" :style="{ '--series': series[i]!.color }">
        <button v-if="clickable(key)" type="button" class="link" @click="$emit('show', key)">{{ series[i]!.name }}</button>
        <span v-else>{{ series[i]!.name }}</span>
        <strong v-if="totals" :class="{ positive: key === 'net' && isPositive(totals.net), error: key === 'net' && totals.net.startsWith('-') }">
          {{ key === 'net' ? signedCash(totals.net) : cash(totals[key]) }}
        </strong>
      </div>
    </div>
    <div class="row controls">
      <div class="actions switch-view" role="group" aria-label="Cash flow interval">
        <button type="button" class="secondary" :aria-pressed="cumulative" @click="cumulative = true">Running total</button>
        <button type="button" class="secondary" :aria-pressed="!cumulative" @click="cumulative = false">{{ unit }}</button>
      </div>
      <small v-if="summary">{{ summary }}</small>
    </div>
    <LazyTimelinePlot
      :points="points" :series="series" currency="USD"
      :label="(cumulative ? 'Cumulative' : unit) + ' income, spending and net cash flow in USD. Exact amounts in the table below.'"
    />
    <details @toggle="table = ($event.target as HTMLDetailsElement).open">
      <summary>View cash flow as a table</summary>
      <template v-if="table">
        <small v-if="totals">Select a date to see the activity included in that row.</small>
        <table aria-label="Cash flow over time">
          <thead><tr><th>{{ cumulative ? 'Through' : 'Period' }}</th><th class="number">Income</th><th class="number">Spent</th><th class="number">Net</th></tr></thead>
          <tbody>
            <tr v-for="(point, index) in points" :key="point.range">
              <td>
                <button
                  v-if="totals && point.values.some(v => v)" class="link" type="button"
                  :aria-label="'Activity for ' + point.range"
                  @click="$emit('range', history[cumulative ? 0 : index]!.from, history[index]!.through)"
                >{{ cumulative ? history[index]!.through : point.range }}</button>
                <span v-else>{{ cumulative ? history[index]!.through : point.range }}</span>
              </td>
              <td v-for="(n, i) in point.values" :key="i" class="number">{{ cash(fromCents(n!)) }}</td>
            </tr>
          </tbody>
        </table>
      </template>
    </details>
  </div>
</template>

<style scoped>
.timeline { min-width: 0; container-type: inline-size; }
.legend { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); column-gap: 12px; }
.legend > div { min-width: 0; container-type: inline-size; }
.legend :is(span,button)::before { content: ''; width: 9px; height: 9px; display: inline-block; border-radius: 50%; margin-right: 6px; background: var(--series); }
.legend :is(span,button) { font-size: 14px; color: var(--muted); }
.penny .legend button.link { min-height: 34px; padding: 0; }
.legend strong { display: block; font-size: clamp(17px, 14cqi, 23px); letter-spacing: -.025em; }
.controls { margin-block: 15px 10px; }
.penny .controls .switch-view button { min-height: 34px; font-size: 13px; }
.timeline details { font-size: 14px; }
.timeline summary { padding-bottom: 0; min-height: 32px; }
.timeline td .link { padding: 0; min-height: 26px; text-align: left; }
@container (max-width: 440px) {
  .legend { column-gap: 6px; }
  .legend :is(span,button) { font-size: 12px; }
  .legend strong { font-size: clamp(12px, 14cqi, 17px); }
  .legend :is(span,button)::before { width: 7px; height: 7px; margin-right: 4px; }
  .timeline table, .timeline th, .timeline td .link { font-size: 12px; }
  .timeline :is(td, th) { padding-inline: 2px; }
}
</style>
