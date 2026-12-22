<script setup lang="ts">
import type { BalanceSheet, Overview } from '~/utils/reports'

const props = defineProps<{ report: Overview | BalanceSheet, page: string }>()
defineEmits<{ saved: [message?: string] }>()
const overview = 'flow' in props.report ? props.report : undefined
function amounts(treatment: 'income' | 'spending') {
  return (overview?.categories ?? []).filter(item => item.treatment === treatment)
    .map(item => ({ name: item.category, amount: cents(item.amount) }))
    .sort((a, b) => Number(b.amount - a.amount) || a.name.localeCompare(b.name))
}
const spending = computed(() => amounts('spending'))
const links = computed(() => categoryFlow(amounts('income'), spending.value))
const book = useBook()
const { netWorth, assets, deductions, portfolio, composition } = props.report
const isPortfolio = props.page === 'portfolio'
const value = isPortfolio ? portfolio : netWorth
const change = isPortfolio ? props.report.portfolioChange : props.report.netChange
const history = computed(() => isPortfolio
  ? props.report.history.filter(point => point.observations.some(row => book.byId.value.get(row.accountId)?.capabilities.holdings))
  : props.report.history)
const parts = [
  { name: 'Assets', amount: assets },
  { name: 'Debt deducted', amount: deductions },
].filter(part => part.amount.expected)
const snapshot = computed(() => composition.filter(line => line.treatment === 'asset' || line.treatment === 'debt'))
const mix = computed(() => balanceMix(composition))
const investments = computed(() => composition.filter(line => line.account.capabilities.holdings))
const route = useRoute()
const statement = computed(() => !overview && route.query.section === 'statement' && (!isPortfolio || investments.value.length > 0))
const omitted = computed(() => composition.filter(line => ['excluded', 'underlying_business', 'embedded'].includes(line.treatment)))
const coverage = computed(() => {
  const messages = [value.known + ' of ' + value.expected + ' values known in USD.']
  if (value.unsupportedFx) messages.push('No FX conversion for ' + countLabel(value.unsupportedFx, 'account') + '.')
  if (value.known + value.unsupportedFx < value.expected) messages.push('Some valuations are missing.')
  return messages.join(' ')
})
</script>

<template>
  <section v-if="!composition.length" class="panel stack empty">
    <h2>Start with an account</h2>
    <p>Add a bank account, card, investment, property or debt in this view. You can enter a balance now and import a statement later.</p>
    <div><WorkspaceLink class="action-link" :to="book.link('accounts', { record: 'new' })">Add your first account</WorkspaceLink></div>
  </section>
  <template v-else>
    <section v-if="!statement && (!isPortfolio || investments.length)" class="panel stack position" aria-labelledby="position-title">
      <div class="figures" :class="{ paired: isPortfolio || parts.length === 1 }">
        <div class="balance">
          <div class="headline">
            <div>
              <h2 id="position-title">{{ isPortfolio ? 'Portfolio value' : 'Net worth' }}</h2>
              <p v-if="value.known && value.value === null" class="subtotal">Known subtotal · Partial coverage</p>
              <div class="amount" :class="{ long: measureLabel(value).length > 16 }">
                <strong>{{ measureLabel(value) }}</strong>
                <small v-if="value.expected">USD</small>
              </div>
              <small>{{ measureDate(value) }}{{ value.stale ? ' · Stale balances (' + value.stale + ')' : '' }}</small>
            </div>
            <BalanceTrend v-if="change" :history="history" :change="change" :portfolio="isPortfolio" />
          </div>
        </div>
        <template v-if="!isPortfolio">
          <div v-for="part in parts" :key="part.name" class="part">
            <p>{{ part.name }}</p>
            <strong :class="{ long: measureLabel(part.amount).length > 16 }">{{ measureLabel(part.amount) }}</strong>
            <small v-if="part.amount.known < part.amount.expected">{{ part.amount.known }} of {{ part.amount.expected }} known</small>
          </div>
        </template>
        <div v-else class="part">
          <p>Investment accounts</p>
          <strong>{{ portfolio.known }} of {{ portfolio.expected }} valued</strong>
          <small>Included in assets</small>
        </div>
      </div>
      <p v-if="value.known < value.expected" class="notice">{{ coverage }}</p>
      <div v-if="page === 'overview'" class="row">
        <WorkspaceLink :to="book.link('net-worth')">How net worth is calculated</WorkspaceLink>
        <WorkspaceLink v-if="investments.length" :to="book.link('portfolio')">Portfolio · {{ measureLabel(portfolio) }}{{ portfolio.known < portfolio.expected ? ' (partial)' : '' }}</WorkspaceLink>
        <small v-if="omitted.length">{{ countLabel(omitted.length, 'account') }} counted indirectly or excluded</small>
      </div>
    </section>
    <template v-if="overview">
      <div :class="{ 'columns highlights': spending.length }">
        <FlowSummary :totals="overview.flow" :history="overview.cashFlowHistory" @show="book.go('activity', { group: $event })">
          <BudgetSnapshot v-if="report.period.accountIds.length === book.accounts.value.length" :period="report.period" :spent="overview.flow.spending" />
        </FlowSummary>
        <DistributionRing v-if="spending.length" :items="spending" interactive title="Spending by category" @select="book.go('transactions', { category: $event, status: 'spending' })">
          <WorkspaceLink :to="book.link('insights')">View insights</WorkspaceLink>
        </DistributionRing>
      </div>
      <LazySpendingFlow v-if="links.length" :links="links" :currency="report.period.currency" />
      <CashOutlook :report="overview" />
      <div :class="{ 'columns panels': overview.recent.length }">
        <AccountList v-if="snapshot.length" :snapshot="snapshot" />
        <section v-else class="panel stack">
          <h2>Account balances</h2>
          <p>No accounts contribute to this USD total. Review inclusion and currency in the breakdown.</p>
          <WorkspaceLink :to="book.link('net-worth')">Review accounts</WorkspaceLink>
        </section>
        <RecentTransactions v-if="overview.recent.length" :records="overview.recent" :unreviewed="overview.flow.unreviewed" :period="report.period" @saved="$emit('saved', $event)" />
      </div>
    </template>
    <PortfolioAccounts v-else-if="isPortfolio" :investments="investments" :period="report.period" />
    <template v-else>
      <div class="actions switch-view" role="group" aria-label="Net worth reports">
        <button class="secondary" :aria-pressed="!statement" @click="book.go('net-worth')">Breakdown</button>
        <button class="secondary" :aria-pressed="statement" @click="book.go('net-worth', { section: 'statement' })">Statement</button>
      </div>
      <div v-if="!statement" :class="{ 'columns panels': mix.length }">
        <BalanceDistribution v-if="mix.length" :mix="mix" />
        <BalanceGroups :composition="composition" />
      </div>
      <NetWorthBreakdown v-if="!statement" :composition="composition" />
    </template>
    <BalanceStatement v-if="statement" :report="report" :portfolio="isPortfolio" />
    <SnapshotHistory v-else-if="value.expected" :history="history" :report="report" :portfolio="isPortfolio" />
  </template>
</template>

<style scoped>
@media (min-width: 1100px) {
  .penny .columns.highlights { grid-template-columns: minmax(0,1.12fr) minmax(0,1fr); }
}
.penny .position { background: var(--raised); padding: 28px 32px; }
.figures { display: grid; grid-template-columns: minmax(0,2fr) repeat(2,minmax(0,1fr)); align-items: center; }
.paired { grid-template-columns: minmax(0,2fr) minmax(0,1fr); }
.balance { container-type: inline-size; }
.headline { display: grid; grid-template-columns: minmax(0,1fr) auto; align-items: center; gap: 10px; padding-right: 12px; }
@container (max-width: 445px) {
  .headline { grid-template-columns: minmax(0,1fr); padding-right: 0; }
}
.position :is(h2,.part p) { color: var(--muted); }
.amount { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; font-size: clamp(30px, 4vw, 38px); line-height: 1.25; letter-spacing: -.035em; }
.amount.long, .part:has(.long) { container-type: inline-size; }
.amount.long strong, .part strong.long { font-size: clamp(15px, 6.75cqi, 28px); }
.amount small { font-weight: 600; letter-spacing: 0; }
.subtotal { color: #ffdb9d; }
.part { border-left: 1px solid var(--line); padding-inline: 20px; }
.part strong { font-size: 24px; }
.position .row { font-size: 14px; }
.empty { max-width: 660px; }
@media(max-width: 780px) {
  .penny .position { padding: 20px; }
  .figures { grid-template-columns: repeat(2,minmax(0,1fr)); row-gap: 18px; }
  .figures > div:first-child, .paired .part, .part:has(.long) { grid-column: 1 / -1; }
  .part { border-left: none; padding: 0; }
  .part strong { font-size: 18px; }
}
</style>
