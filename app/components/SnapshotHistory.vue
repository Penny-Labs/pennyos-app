<script setup lang="ts">
import type { Overview, Snapshot } from '~/utils/reports'

const props = defineProps<{ report: Overview, portfolio: boolean }>()
const book = useBook()
const title = props.portfolio ? 'Portfolio history' : 'Net worth history'
const measure = props.portfolio ? props.report.portfolio : props.report.netWorth
const change = props.portfolio ? props.report.portfolioChange : props.report.netChange
const valueOf = (point: Snapshot) => props.portfolio ? point.portfolio : point.netWorth
const observed = (point: Snapshot) => props.portfolio ? point.portfolioKnown : point.known
const account = (id: string) => book.byId.value.get(id)!
const observations = (point: Snapshot) => point.observations.filter(row => !props.portfolio || account(row.accountId).capabilities.holdings)
const history = props.report.history.filter(point => !props.portfolio || observations(point).length)
const points = history.filter(point => valueOf(point) !== null)
const missing = history.length - points.length

// Use differences in cents for vertical placement so nearby large amounts
// don't collapse into one floating-point value. Labels use API strings.
const cents = (amount: string) => BigInt(amount.replace('.', ''))
const chart = computed(() => {
  if (points.length < 2) return
  const values = points.map(point => valueOf(point)!)
  const low = values.reduce((a, b) => cents(a) < cents(b) ? a : b)
  const high = values.reduce((a, b) => cents(a) > cents(b) ? a : b)
  const range = cents(high) - cents(low)
  const first = history[0]!.date
  const last = history.at(-1)!.date
  const duration = Date.parse(last) - Date.parse(first)
  return {
    low, high, first, last,
    marks: history.map((point) => {
      const value = valueOf(point)
      const x = (Date.parse(point.date) - Date.parse(first)) / duration * 100
      const y = value === null || range === 0n ? 50 : Number((cents(value) - cents(low)) * 10000n / range) / 100
      return { date: point.date, value, x, y }
    }),
  }
})
</script>

<template>
  <section class="panel stack" aria-labelledby="history-title">
    <div class="row">
      <h2 id="history-title">{{ title }}</h2>
      <small>USD · Exact dates only</small>
    </div>
    <p v-if="!history.length">No valuation dates in this period. Choose a wider date range or record a valuation.</p>
    <template v-else>
      <div v-if="chart" class="chart" aria-hidden="true">
        <div class="scale">
          <small>{{ cash(chart.high) }}</small>
          <small v-if="chart.low !== chart.high">{{ cash(chart.low) }}</small>
        </div>
        <div class="plot">
          <span v-for="i in 5" :key="i" class="guide" />
          <div
            v-for="mark in chart.marks" :key="mark.date" class="mark" :class="{ gap: mark.value === null }"
            :style="{ left: mark.x + '%', bottom: mark.value === null ? '-12px' : mark.y + '%' }"
            :title="mark.date + ' · ' + cash(mark.value)">
            <span v-if="mark.value === null">×</span>
          </div>
        </div>
        <div class="row"><small>{{ chart.first }}</small><small>{{ chart.last }}</small></div>
      </div>
      <p v-else-if="points.length === 1">One complete snapshot · {{ points[0]!.date }} · {{ cash(valueOf(points[0]!)) }}</p>
      <p v-else>No complete snapshots in this period.</p>
      <small v-if="missing">Incomplete dates · {{ missing }}. A gap means some balances are unavailable on that date.<span v-if="chart"> A × marks each gap.</span></small>
      <details v-if="change">
        <summary>
          Change from {{ change.from }} to {{ change.through }} · <span :class="{ positive: isPositive(change.amount) }">{{ signedCash(change.amount) }}</span>
        </summary>
        <p class="muted">Difference between complete snapshots, including any deposits or withdrawals.</p>
        <div v-for="row in change.components" :key="row.accountId" class="row entry">
          <WorkspaceLink :to="book.link('accounts', { record: row.accountId })">{{ account(row.accountId).name }}</WorkspaceLink>
          <span>{{ signedCash(row.amount) }}</span>
        </div>
      </details>
      <details>
        <summary>View history as a table</summary>
        <table>
          <caption class="sr-only">{{ title }} by observation date</caption>
          <thead><tr><th>Observation date</th><th class="number">USD value</th></tr></thead>
          <tbody>
            <tr v-for="point in history" :key="point.date">
              <th scope="row">
                <time :datetime="point.date">{{ point.date }}</time>
                <details>
                  <summary>Accounts<span class="sr-only"> on {{ point.date }}</span></summary>
                  <div v-for="item in observations(point)" :key="item.accountId" class="entry">
                    <WorkspaceLink :to="book.link('accounts', { record: item.accountId })">{{ account(item.accountId).name }}</WorkspaceLink>
                    <small>{{ cash(item.amount) }}</small>
                  </div>
                </details>
              </th>
              <td class="number">
                {{ valueOf(point) === null ? 'Unavailable' : cash(valueOf(point)) }}
                <small>{{ observed(point) }} of {{ measure.expected }} values known</small>
              </td>
            </tr>
          </tbody>
        </table>
      </details>
    </template>
  </section>
</template>

<style scoped>
.chart { display: grid; grid-template-columns: fit-content(32%) 1fr; gap: 12px 16px; margin: 8px 6px 0 0; }
.scale { display: flex; flex-direction: column; justify-content: space-between; margin-block: -9px; }
.scale small { font-size: 12px; }
.scale small:only-child { margin-block: auto; }
.plot { position: relative; height: 130px; display: flex; flex-direction: column; justify-content: space-between; }
.guide, th[scope=row] { border-top: 1px solid var(--line); }
.mark { position: absolute; width: 11px; height: 11px; background: var(--green); border-radius: 50%; transform: translate(-50%,50%); }
.mark.gap { background: var(--panel); color: var(--muted); font-weight: 600; line-height: 10px; }
.chart .row { grid-column: 2; gap: 4px; margin-top: 6px; }
@media (max-width: 490px) {
  .chart { grid-template-columns: 1fr; }
  .scale { flex-direction: row-reverse; margin-block: 0; }
  .scale small:first-child::before { content: 'High '; }
  .scale small:nth-child(2)::before { content: 'Low '; }
  .chart .row { grid-column: 1; }
}
</style>
