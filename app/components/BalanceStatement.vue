<script setup lang="ts">
import type { BalanceSheet } from '~/utils/reports'

const { report, portfolio } = defineProps<{ report: BalanceSheet, portfolio: boolean }>()
const book = useBook()
const statement = balanceStatement(report, portfolio)
const { period, change, measure, mode, rows, history } = statement
const title = portfolio ? 'Portfolio' : 'Net worth'
const file = portfolio ? 'portfolio' : 'net-worth'
const partial = measure.value === null && measure.known > 0
const range = period.from === '0001-01-01' ? 'All dates through ' + period.through : period.from + ' to ' + period.through
const views = period.views.map(id => id === 'personal' ? 'Personal' : id === 'household' ? 'Household' : book.businesses.value.find(b => b.id === id)?.name).join(' + ')

function printStatement() {
  window.print()
}
</script>

<template>
  <section class="panel stack balance-statement" aria-labelledby="statement-title">
    <div class="row statement-header">
      <div>
        <small>PennyOS · {{ book.workspace.name }} · {{ views }} · {{ mode }}</small>
        <h2 id="statement-title">{{ title }} statement</h2>
        <p>{{ range }} UTC · USD</p>
      </div>
      <div class="actions">
        <button class="secondary" @click="downloadCSV(balanceCSV(statement), file + '-balances', period.through)">Export balances CSV</button>
        <button v-if="history.length" class="secondary" @click="downloadCSV(balanceHistoryCSV(statement), file + '-history', period.through)">Export history CSV</button>
        <button @click="printStatement">Print or save PDF</button>
      </div>
    </div>
    <dl class="totals">
      <div>
        <dt>{{ partial ? 'Known subtotal' : title }}</dt>
        <dd>
          {{ measureLabel(measure) }}
          <small>{{ measureDate(measure) }}</small>
        </dd>
      </div>
      <div>
        <dt>Balances known</dt>
        <dd>
          {{ measure.known }} of {{ measure.expected }}
          <small v-if="measure.stale">{{ countLabel(measure.stale, 'stale balance') }}</small>
        </dd>
      </div>
      <div v-if="change">
        <dt>Balance change</dt>
        <dd>
          {{ signedCash(change.amount) }}
          <small>{{ change.from }} to {{ change.through }}</small>
        </dd>
      </div>
    </dl>
    <p v-if="partial" class="notice">Only known USD values are included. The full total is unavailable.</p>
    <table class="account-values">
      <caption>Balances through {{ period.through }}</caption>
      <thead>
        <tr>
          <th scope="col">Account and source</th>
          <th scope="col" class="number">USD contribution</th>
          <th v-if="change" scope="col" class="number change-column">Change</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in rows" :key="item.account.id">
          <th scope="row">
            <AccountIdentity :account="item.account">
              <strong>{{ accountLabel(item.account) }}</strong>
              <small>{{ kinds[item.account.kind] }} · {{ book.ownerName(item.account) }}</small>
              <small>{{ item.source }}<span class="as-of">{{ item.account.effective || 'Undated' }}{{ item.account.stale ? ' · Stale' : '' }}</span></small>
            </AccountIdentity>
          </th>
          <td class="number">
            <strong>{{ item.counted ? signedCash(item.value) : 'Omitted' }}</strong>
            <small v-if="!item.counted">{{ cash(item.account.balance, item.account.currency) }} {{ item.account.currency }}</small>
            <small>{{ item.treatment }}</small>
            <small v-if="item.change !== undefined" class="compact">Change {{ signedCash(item.change) }}</small>
          </td>
          <td v-if="change" class="number change-column">{{ item.change === undefined ? '—' : signedCash(item.change) }}</td>
        </tr>
      </tbody>
    </table>
    <p v-if="change" class="muted">Change uses the first and last complete dates above. It includes deposits and withdrawals{{ portfolio ? ' and does not measure investment returns' : '' }}.</p>
    <p v-else class="muted">Change needs two complete dates in the selected period.</p>
    <table v-if="history.length">
      <caption>Recorded history</caption>
      <thead>
        <tr><th scope="col">Date</th><th scope="col" class="number">Valued</th><th scope="col" class="number">USD total</th></tr>
      </thead>
      <tbody>
        <tr v-for="point in history" :key="point.date">
          <th scope="row">{{ point.date }}</th>
          <td class="number">{{ point.known }} of {{ measure.expected }}</td>
          <td class="number">{{ point.value === null ? 'Unavailable' : cash(point.value) }}</td>
        </tr>
      </tbody>
    </table>
    <small>Balances use the last value recorded through {{ period.through }}. History uses exact dates only.<span class="export-note"> Unknown amounts are blank in the CSV.</span></small>
  </section>
</template>

<style scoped>
.statement-header h2 { font-size: 22px; margin-block: 4px; }
.statement-header .actions { flex-wrap: wrap; }
.totals { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 185px), 1fr)); border-block: 1px solid var(--line); padding-block: 16px; }
.totals dd { font-size: 22px; font-weight: 650; letter-spacing: -.025em; }
.totals dt { color: var(--muted); font-size: 13px; }
caption { text-align: left; font-weight: 650; }
tbody th { border-top: 1px solid var(--line); }
tbody th strong { color: var(--text); font-size: 15px; }
.as-of::before { content: ' · '; }
.balance-statement .compact { display: none; }
@media print {
  .export-note { display: none; }
}
@media screen and (max-width: 540px) {
  .balance-statement .compact { display: block; }
  .change-column, .as-of::before { display: none; }
  .as-of { display: block; }
  .statement-header .actions button { padding-inline: 6px; }
  .statement-header .actions button:first-child:nth-last-child(2) { grid-column: 1 / -1; }
  thead th:first-child { width: 36%; }
  .account-values thead th:first-child { width: 48%; }
  .totals { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .totals > div:last-child:nth-child(3) { grid-column: 1 / -1; }
  .totals dd { font-size: 18px; }
  .statement-header .actions { display: grid; grid-template-columns: 1fr 1fr; width: 100%; align-items: stretch; }
  .statement-header button:last-child { grid-column: 1 / -1; }
  table, tbody th strong { font-size: 13px; }
}
</style>
