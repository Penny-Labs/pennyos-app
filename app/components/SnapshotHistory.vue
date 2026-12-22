<script setup lang="ts">
import type { BalanceSheet, Snapshot } from '~/utils/reports'

const props = defineProps<{ report: BalanceSheet, portfolio: boolean }>()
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

const observationsForChart = history.map(point => ({ date: point.date, value: valueOf(point) }))
</script>

<template>
  <section class="panel stack" aria-labelledby="history-title">
    <div class="row">
      <h2 id="history-title">{{ title }}</h2>
      <small>USD · Exact dates only</small>
    </div>
    <p v-if="!history.length">No valuation dates in this period. Choose a wider date range or record a valuation.</p>
    <template v-else>
      <LazyMoneyChart
        v-if="points.length > 1" :points="observationsForChart"
        :label="title + ' in USD. Exact amounts are available in the history table.'"
      />
      <p v-else-if="points.length === 1">One complete snapshot · {{ points[0]!.date }} · {{ cash(valueOf(points[0]!)) }}</p>
      <p v-else>No complete snapshots in this period.</p>
      <small v-if="missing">Incomplete dates · {{ missing }}. A gap means some balances are unavailable on that date.</small>
      <details v-if="change">
        <summary>
          Change from {{ change.from }} to {{ change.through }} · <span :class="{ positive: isPositive(change.amount) }">{{ signedCash(change.amount) }}</span>
        </summary>
        <p class="muted">Difference between complete snapshots, including any deposits or withdrawals.</p>
        <div v-for="row in change.components" :key="row.accountId" class="row entry">
          <WorkspaceLink :to="book.link('accounts', { record: row.accountId })">{{ book.accountName(row.accountId) }}</WorkspaceLink>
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
                    <WorkspaceLink :to="book.link('accounts', { record: item.accountId })">{{ book.accountName(item.accountId) }}</WorkspaceLink>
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
th[scope=row] { border-top: 1px solid var(--line); }
</style>
