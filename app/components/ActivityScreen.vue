<script setup lang="ts">
import Button from 'primevue/button'
import type { ActivityReport } from '~/utils/reports'

const props = defineProps<{ report: ActivityReport }>()
defineEmits<{ saved: [] }>()
const { totals, coverage, debts, grossDebt, period, records, categories } = props.report
const book = useBook()
const account = (id: string) => book.byId.value.get(id)!
const table = useTemplateRef('table')
function show(group: string, category?: string, ids?: string[]) {
  table.value?.show(group, category, ids)
}
</script>

<template>
  <div class="columns panels">
    <FlowSummary :totals="totals" @show="show" />
    <section class="panel stack" aria-labelledby="categories">
      <h2 id="categories">Categories</h2>
      <p v-if="!categories.length">No income or spending categories in this period.</p>
      <table v-else>
        <caption class="sr-only">Category totals for the selected period</caption>
        <thead><tr><th>Category</th><th class="number">USD</th></tr></thead>
        <tbody>
          <tr v-for="item in categories" :key="item.treatment + item.category">
            <td>
              <Button class="link" :label="item.category || 'Uncategorized'" @click="show(item.treatment, item.category)" />
              <small>{{ treatments[item.treatment] }} · {{ countLabel(item.count, 'record') }}</small>
            </td>
            <td class="number">{{ cash(item.amount) }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
  <div class="columns panels">
    <section class="panel stack" aria-labelledby="debt-title">
      <h2 id="debt-title">Debt and payments</h2>
      <p v-if="!debts.length">No debt accounts selected.</p>
      <template v-else>
        <div class="row"><p>Known gross debt</p><strong>{{ cash(grossDebt) }} USD</strong></div>
        <p v-if="debts.some(d => d.omitted || d.stale)" class="notice">Partial or stale debt coverage</p>
        <div v-for="debt in debts" :key="debt.accountId" class="entry">
          <div class="row">
            <WorkspaceLink :to="book.link('accounts', { record: debt.accountId })">{{ account(debt.accountId).name }}</WorkspaceLink>
            <span>{{ cash(debt.owed, account(debt.accountId).currency) }} {{ account(debt.accountId).currency }}</span>
          </div>
          <small>{{ debt.effective || 'No valuation' }}{{ debt.stale ? ' · Stale' : '' }}</small>
          <small v-if="debt.omitted">{{ debt.omitted === 'missing' ? 'Balance unknown' : treatments[debt.omitted] }} · Omitted</small>
          <small v-if="debt.embeddedIn">Already reflected in {{ account(debt.embeddedIn).name }} when included together.</small>
          <Button v-if="debt.payments.length" class="link" :label="'Show payments (' + debt.payments.length + ')'" @click="show('payments', undefined, debt.payments)" />
          <small v-else>No payment entries on this account in the period.</small>
        </div>
        <small>Gross debt includes obligations already deducted from asset values. Payments do not change reported balances.</small>
      </template>
    </section>
    <section v-if="period.accountIds.some(id => account(id).capabilities.holdings) || records.some(r => ['investment', 'distribution', 'proceeds'].includes(r.treatment))" class="panel stack" aria-labelledby="invest-title">
      <h2 id="invest-title">Investment activity</h2>
      <div class="row">
        <Button class="link" label="Sale proceeds" @click="show('proceeds')" />
        <span>{{ cash(totals.proceeds) }}</span>
      </div>
      <div class="row"><span>Known gain or loss</span><strong>{{ cash(totals.knownGain) }}</strong></div>
      <p v-if="totals.unknownBasis" class="notice">Sales with unknown basis · {{ totals.unknownBasis }}. Their gains are unknown.</p>
      <div class="row">
        <Button class="link" label="Distributions" @click="show('distribution')" />
        <span>{{ cash(totals.distributions) }}</span>
      </div>
      <Button class="secondary" label="Purchases and reinvestments" @click="show('investment')" />
      <small>USD · Dividends count once as income. Proceeds, distributions and reinvestments stay separate. Tax treatment is undetermined.</small>
    </section>
  </div>
  <details class="panel">
    <summary>Activity coverage by source ({{ coverage.length }})</summary>
    <p>Recorded dates only. A source is stale if its latest activity is over 30 days before {{ period.through }}.</p>
    <div v-for="item in coverage" :key="item.accountId" class="entry">
      <WorkspaceLink :to="book.link('accounts', { record: item.accountId })">{{ account(item.accountId).name }}</WorkspaceLink>
      · {{ sourceName(account(item.accountId), item.sourceId) }}
      <small>{{ countLabel(item.count, 'record') }} · {{ item.first ? item.first + ' – ' + item.latest : 'No activity' }}{{ item.stale ? ' · Stale' : '' }}</small>
      <small v-if="item.omitted">{{ treatments[item.omitted] }}</small>
    </div>
  </details>
  <ReportRecords ref="table" :records="records" @saved="$emit('saved')" />
</template>
