<script setup lang="ts">
import Button from 'primevue/button'
import type { ActivityReport } from '~/utils/reports'

const props = defineProps<{ report: ActivityReport }>()
defineEmits<{ saved: [message?: string] }>()
const totals = computed(() => props.report.totals)
const coverage = computed(() => props.report.coverage)
const debts = computed(() => props.report.debts)
const grossDebt = computed(() => props.report.grossDebt)
const records = computed(() => props.report.records)
const categories = computed(() => props.report.categories)
const book = useBook()
const account = (id: string) => book.byId.value.get(id)!
const table = useTemplateRef('table')
const categoryMax = computed(() => categories.value.reduce((max, item) => Math.max(max, Math.abs(Number(item.amount))), 0) || 1)
const investmentTypes = computed(() => new Set(records.value.filter(r => ['investment', 'distribution', 'proceeds'].includes(r.treatment)).map(r => r.treatment)))
const hasInvestments = computed(() => investmentTypes.value.size > 0)
const missingCategories = computed(() => records.value.filter(r => !r.split && !r.entry.category).length)
function show(group: string, category?: string, ids?: string[]) {
  table.value?.show(group, category, ids)
}
</script>

<template>
  <div class="columns panels summary">
    <FlowSummary :totals="totals" @show="show" />
    <ActivityChart v-if="totals.records" :report="report" @select="table?.show('recorded', undefined, undefined, $event)" />
  </div>
  <div v-if="categories.length || debts.length || hasInvestments" class="columns panels extras">
    <section v-if="categories.length" class="panel stack" aria-labelledby="categories">
      <div class="row">
        <h2 id="categories">Categories</h2>
        <Button v-if="missingCategories" class="link" :label="'Review missing categories (' + missingCategories + ')'" @click="show('uncategorized')" />
      </div>
      <table>
        <caption class="sr-only">Category totals for the selected period</caption>
        <thead><tr><th>Category</th><th class="number">USD</th></tr></thead>
        <tbody>
          <tr v-for="item in categories" :key="item.treatment + item.category">
            <td>
              <Button class="link" :label="item.category || 'Uncategorized'" @click="show(item.treatment, item.category)" />
              <small>{{ treatments[item.treatment] }} · {{ countLabel(item.count, 'record') }}</small>
              <div aria-hidden="true" class="category-amount" :style="{ width: Math.abs(Number(item.amount)) / categoryMax * 100 + '%' }" />
            </td>
            <td class="number">{{ cash(item.amount) }}</td>
          </tr>
        </tbody>
      </table>
    </section>
    <section v-if="debts.length" class="panel stack" aria-labelledby="debt-title">
      <h2 id="debt-title">Debt and payments</h2>
      <div class="row"><p>Known gross debt</p><strong>{{ cash(grossDebt) }} USD</strong></div>
      <p v-if="debts.some(d => d.omitted || d.stale)" class="notice">Partial or stale debt coverage</p>
      <div v-for="debt in debts" :key="debt.accountId" class="entry">
        <div class="row">
          <WorkspaceLink :to="book.link('accounts', { record: debt.accountId })">{{ book.accountName(debt.accountId) }}</WorkspaceLink>
          <span>{{ cash(debt.owed, account(debt.accountId).currency) }} {{ account(debt.accountId).currency }}</span>
        </div>
        <small>{{ debt.effective || 'No valuation' }}{{ debt.stale ? ' · Stale' : '' }}</small>
        <small v-if="debt.omitted">{{ debt.omitted === 'missing' ? 'Balance unknown' : treatments[debt.omitted] }} · Omitted</small>
        <small v-if="debt.embeddedIn">Already reflected in {{ book.accountName(debt.embeddedIn) }} when included together.</small>
        <Button v-if="debt.payments.length" class="link" :label="'Show payments (' + debt.payments.length + ')'" @click="show('payments', undefined, debt.payments)" />
        <small v-else>No payment entries on this account in the period.</small>
      </div>
      <small>Gross debt includes obligations already deducted from asset values. Payments do not change reported balances.</small>
    </section>
    <section v-if="hasInvestments" class="panel stack" aria-labelledby="invest-title">
      <h2 id="invest-title">Investment activity</h2>
      <div v-if="investmentTypes.has('proceeds')" class="row">
        <Button class="link" label="Sale proceeds" @click="show('proceeds')" />
        <span>{{ cash(totals.proceeds) }}</span>
      </div>
      <div v-if="investmentTypes.has('proceeds')" class="row"><span>Known gain or loss</span><strong>{{ cash(totals.knownGain) }}</strong></div>
      <p v-if="totals.unknownBasis" class="notice">Sales with unknown basis · {{ totals.unknownBasis }}. Their gains are unknown.</p>
      <div v-if="investmentTypes.has('distribution')" class="row">
        <Button class="link" label="Distributions" @click="show('distribution')" />
        <span>{{ cash(totals.distributions) }}</span>
      </div>
      <Button v-if="investmentTypes.has('investment')" class="secondary" label="Purchases and reinvestments" @click="show('investment')" />
      <small>USD · Dividends count once as income. Proceeds, distributions and reinvestments stay separate. Tax treatment is undetermined.</small>
    </section>
  </div>
  <details v-if="coverage.length" class="panel">
    <summary>Activity coverage by source ({{ coverage.length }})</summary>
    <p>Recorded dates only. A source is stale if its latest activity is over 30 days before {{ report.period.through }}.</p>
    <div v-for="item in coverage" :key="item.accountId" class="entry">
      <WorkspaceLink :to="book.link('accounts', { record: item.accountId })">{{ book.accountName(item.accountId) }}</WorkspaceLink>
      · {{ sourceName(account(item.accountId), item.sourceId) }}
      <small>{{ countLabel(item.count, 'record') }} · {{ item.first ? item.first + ' – ' + item.latest : 'No activity' }}{{ item.stale ? ' · Stale' : '' }}</small>
      <small v-if="item.omitted">{{ treatments[item.omitted] }}</small>
    </div>
  </details>
  <ReportRecords v-if="records.length" ref="table" :records="records" @saved="$emit('saved', $event)" />
</template>

<style scoped>
.summary > :only-child, .extras > :only-child, .extras > :nth-child(3) { grid-column: 1 / -1; }
.category-amount { height: 3px; background: var(--green); border-radius: 2px; margin-top: 6px; }
</style>
