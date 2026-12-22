<script setup lang="ts">
import type { CompositionLine, ReportPeriod } from '~/utils/reports'
import type { Account, SourceField } from '~/utils/finance'
const props = defineProps<{ investments: CompositionLine[], period: ReportPeriod }>()
const book = useBook()
const sections = { accounts: 'By account', holdings: 'Holdings', targets: 'Target mix', income: 'Investment income', statement: 'Statement' }
const route = useRoute()
const tab = computed(() => {
  const section = route.query.section
  return typeof section === 'string' && Object.hasOwn(sections, section) ? section : 'accounts'
})
const recorded = computed(() => combineHoldings(props.investments))
const allAccounts = computed(() => {
  const selected = new Set(props.period.accountIds)
  return book.accounts.value.every(a => !a.included || !a.capabilities.holdings || a.currency !== 'USD' || selected.has(a.id))
})
function authority(item: Account, field: SourceField) {
  return item.sources.find(source => source.fields.includes(field))?.label
}
</script>

<template>
  <section v-if="!investments.length" class="panel stack">
    <h2>No investment accounts in this selection</h2>
    <p>Choose a brokerage, retirement or HSA account to review holdings.</p>
    <WorkspaceLink :to="book.link('accounts', { record: 'new' })">Add an investment account</WorkspaceLink>
  </section>
  <div v-if="investments.length" class="actions switch-view" role="group" aria-label="Portfolio reports">
    <button
      v-for="(name, key) in sections" :key="key" class="secondary"
      :aria-pressed="tab === key" @click="book.go('portfolio', { section: key === 'accounts' ? undefined : key })"
    >{{ name }}</button>
  </div>
  <PortfolioHoldings v-if="investments.length && tab === 'holdings'" :recorded="recorded" :period="period" />
  <PortfolioIncome v-if="investments.length && tab === 'income'" :period="period" />
  <PortfolioTargets v-if="investments.length && tab === 'targets'" :recorded="recorded" :all-accounts="allAccounts" />
  <section v-for="line in tab === 'accounts' ? investments : []" :key="line.account.id" class="panel stack" :aria-labelledby="'holding-' + line.account.id">
    <div class="row">
      <AccountIdentity :account="line.account">
        <h2 :id="'holding-' + line.account.id">
          <WorkspaceLink :to="book.link('accounts', { record: line.account.id })">{{ accountLabel(line.account) }}</WorkspaceLink>
        </h2>
        <small>{{ kinds[line.account.kind] }} · {{ book.ownerName(line.account) }}</small>
      </AccountIdentity>
      <div class="number">
        <strong>{{ cash(line.account.balance, line.account.currency) }} {{ line.account.currency }}</strong>
        <small>{{ line.account.effective || 'No valuation' }}{{ line.account.stale ? ' · Stale' : '' }}</small>
      </div>
    </div>
    <p v-if="line.treatment === 'excluded' || line.treatment === 'unsupported_fx'" class="notice">{{ treatments[line.treatment] }} · Outside USD totals</p>
    <p>
      {{ line.account.method === 'reported' ? 'The reported account value counts once. Any holdings are shown for reference.' : 'The sum of all position values, including cash, supplies the balance.' }}
      <small>Value · {{ sourceName(line.account, line.account.valueSource) }} · Holdings · {{ authority(line.account, 'holdings') }} · Basis · {{ authority(line.account, 'basis') }}</small>
    </p>
    <p v-if="line.positionsStale" class="notice">Stale position statement</p>
    <p v-if="line.unknownBasis">Unknown cost basis · {{ countLabel(line.unknownBasis, 'position') }}</p>
    <HoldingsTable :account="line.account" :period="period" />
    <WorkspaceLink :to="book.link('activity', { accounts: line.account.id, group: 'all' })">Review activity for {{ accountLabel(line.account) }}</WorkspaceLink>
  </section>
</template>
