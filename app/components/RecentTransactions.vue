<script setup lang="ts">
import type { FlowRecord, ReportPeriod } from '~/utils/reports'
import type { LedgerOrder } from '~/utils/ledger'

const props = defineProps<{ records: FlowRecord[], period: ReportPeriod }>()
const emit = defineEmits<{ saved: [message?: string] }>()
const book = useBook()
const active = ref('')
const field = ref<LedgerOrder>('date')
const ascending = ref(false)
const columns = { description: 'Transaction', date: 'Date', amount: 'Amount' } as const
const latest = computed(() => sortEntries(props.records.slice(0, 5), field.value, ascending.value))
function sort(key: LedgerOrder) {
  ascending.value = key === field.value ? !ascending.value : key !== 'date'
  field.value = key
}
</script>

<template>
  <section class="panel stack recent" aria-label="Recent transactions">
    <div class="row">
      <h2>Recent transactions</h2>
      <WorkspaceLink :to="book.link('transactions', { from: period.from, through: period.through, currency: period.currency, accounts: period.accountIds.length === book.accounts.value.length ? undefined : period.accountIds.join(',') })">View all</WorkspaceLink>
    </div>
    <table>
      <caption class="sr-only">Latest entries for these dates</caption>
      <thead>
        <tr>
          <th v-for="(label, key) in columns" :key="key" :class="key" :aria-sort="key === field ? ascending ? 'ascending' : 'descending' : undefined">
            <button class="link" @click="sort(key)">{{ label }}<span v-if="key === field" aria-hidden="true">{{ ascending ? ' ↑' : ' ↓' }}</span></button>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in latest" :key="item.id">
          <td>
            <button class="link description" @click="active = item.id">{{ item.entry.description }}</button>
            <small>{{ book.byId.value.get(item.accountId)?.name }} · {{ item.entry.category || 'Uncategorized' }}</small>
            <small class="compact-date">{{ item.entry.date }}</small>
          </td>
          <td class="date">{{ item.entry.date }}</td>
          <td class="amount"><strong>{{ cash(item.entry.amount, item.entry.currency) }}</strong><small>{{ treatments[item.treatment] }}</small></td>
        </tr>
      </tbody>
    </table>
    <TransactionDetail v-if="active" :id="active" @close="active = ''" @saved="emit('saved', $event)" />
  </section>
</template>

<style scoped>
.recent { container-type: inline-size; }
.recent .date { width: 116px; }
.recent .amount { width: 30%; text-align: right; }
.penny .recent button.link { color: inherit; padding-inline: 0; min-height: 32px; text-align: left; }
.penny .recent :is(td, th) { vertical-align: middle; }
.penny .recent .compact-date { display: none; }
@container (max-width: 444px) {
  .recent .date { display: none; }
  .penny .recent .compact-date { display: block; }
  .recent .amount { width: 36%; }
}
</style>
