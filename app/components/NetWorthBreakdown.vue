<script setup lang="ts">
import type { CompositionLine } from '~/utils/reports'

const props = defineProps<{ composition: CompositionLine[] }>()
const book = useBook()
function ownership(line: CompositionLine) {
  const business = book.businesses.value.find(b => b.id === line.business?.id)
  return business?.ownershipPercent ? business.ownershipPercent + '% ownership' : 'Ownership unknown'
}
function treatment(line: CompositionLine) {
  switch (line.treatment) {
    case 'asset': return line.account.method === 'reported' ? 'Reported value' : 'Sum of positions'
    case 'debt': return 'Deducted once'
    case 'embedded': return 'Already in ' + book.byId.value.get(line.account.embeddedIn!)?.name
    case 'underlying_business': return 'Replaced by selected business accounts'
    case 'excluded': return 'Excluded by account setting'
    case 'unsupported_fx': return 'No FX conversion'
  }
}
</script>

<template>
  <section class="panel stack" aria-labelledby="composition-title">
    <h2 id="composition-title">Net worth breakdown</h2>
    <p class="muted">Each account contributes at most once. Positive debt balances are subtracted unless already reflected in another account.</p>
    <p v-if="props.composition.some(line => line.business)" class="notice">
      A selected business contributes its full account balances. Your independently valued ownership stake applies in Personal when that business is outside the selection.
    </p>
    <table>
      <caption class="sr-only">Account values and contributions to net worth in USD</caption>
      <thead><tr><th>Account and source</th><th class="number">USD contribution</th></tr></thead>
      <tbody>
        <tr v-for="line in composition" :key="line.account.id">
          <td>
            <WorkspaceLink :to="book.link('accounts', { record: line.account.id })">{{ line.account.name }}</WorkspaceLink>
            <small>{{ kinds[line.account.kind] }} · {{ book.ownerName(line.account) }}</small>
            <small v-if="line.business">{{ ownership(line) }}</small>
            <small>{{ cash(line.account.balance, line.account.currency) }} {{ line.account.currency }} · {{ sourceName(line.account, line.account.valueSource) }}</small>
            <small>{{ line.account.effective || 'Undated' }}{{ line.account.stale ? ' · Stale' : '' }}</small>
          </td>
          <td class="number">
            <strong>{{ ['asset', 'debt'].includes(line.treatment) ? signedCash(line.contribution) : 'Omitted' }}</strong>
            <small>{{ treatment(line) }}</small>
          </td>
        </tr>
      </tbody>
    </table>
    <WorkspaceLink v-if="composition.some(line => line.account.capabilities.debt)" :to="book.link('activity')">See gross debt and payments</WorkspaceLink>
  </section>
</template>
