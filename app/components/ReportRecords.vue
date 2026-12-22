<script setup lang="ts">
import Button from 'primevue/button'
import type { FlowRecord } from '~/utils/reports'
import type { Transaction } from '~/utils/activity'

const props = defineProps<{ records: FlowRecord[] }>()
defineEmits<{ saved: [message?: string] }>()
const book = useBook()
const account = (id: string) => book.byId.value.get(id)!
const groups = {
  all: 'All records', net: 'Income and spending', ...treatments,
  payments: 'Card and loan payments', unmatched: 'Unmatched movements', recorded: 'Included USD records',
  uncategorized: 'Missing a category',
}
const route = useRoute()
const heading = ref<HTMLElement>()
const group = ref('all')
const availableGroups = computed(() => {
  const keys = new Set(['all', group.value])
  for (const item of props.records) {
    keys.add(item.treatment)
    if (!item.split && !item.entry.category) keys.add('uncategorized')
    if (item.match === 'unmatched' || item.match === 'ambiguous') keys.add('unmatched')
    if (['card_payment', 'loan_payment'].includes(item.entry.kind)) keys.add('payments')
    if (item.treatment === 'income' || item.treatment === 'spending') keys.add('net')
    if (!['excluded', 'unsupported_fx', 'pending', 'ignored'].includes(item.treatment)) keys.add('recorded')
  }
  return Object.entries(groups).filter(([key]) => keys.has(key))
})
const search = ref('')
const category = ref<string>()
const paymentIds = ref<string[]>()
const bucket = ref<string>()
const selected = ref<FlowRecord>()
const byId = computed(() => new Map(props.records.map(record => [record.id, record])))
const counterpart = computed(() => byId.value.get(selected.value?.counterpart ?? ''))
const offset = ref(0)
const limit = 20
function outdated(row: FlowRecord, latest: Transaction) {
  return row.revision !== latest.revision || row.detailVersion !== latest.detailVersion || row.entry.kind !== latest.entry.kind
    || row.entry.category !== latest.entry.category || row.entry.reference !== latest.entry.reference
}
const matches = computed(() => {
  const term = search.value.trim().toLowerCase()
  return props.records.filter((item) => {
    if (bucket.value && !item.entry.date.startsWith(bucket.value)) return false
    if (paymentIds.value && !paymentIds.value.includes(item.id)) return false
    if (category.value !== undefined && !transactionCategories(item).includes(category.value)) return false
    if (term && ![item.entry.description, categoryLabel(item), item.entry.reference, book.accountName(item.accountId)]
      .some(value => value.toLowerCase().includes(term))) return false
    switch (group.value) {
      case 'all': return true
      case 'recorded': return !item.split?.needsReview && !['excluded', 'unsupported_fx', 'pending', 'ignored'].includes(item.treatment)
      case 'uncategorized': return !item.split && !item.entry.category
      case 'net': return item.treatment === 'income' || item.treatment === 'spending'
      case 'payments': return ['card_payment', 'loan_payment'].includes(item.entry.kind)
      case 'unmatched': return item.match === 'unmatched' || item.match === 'ambiguous'
      default: return item.treatment === group.value
    }
  })
})

function show(key: string, name?: string, ids?: string[], date?: string) {
  bucket.value = date
  group.value = key
  category.value = name
  paymentIds.value = ids
  search.value = ''
  offset.value = 0
  heading.value?.focus()
}

watch(() => matches.value.length, (count) => {
  if (offset.value >= count) offset.value = Math.max(0, Math.floor((count - 1) / limit) * limit)
})
watch([group, search], () => { offset.value = 0 })
onMounted(() => {
  const target = String(route.query.group || '')
  if (Object.hasOwn(groups, target)) show(target)
})
defineExpose({ show })
</script>

<template>
  <section class="panel stack" aria-labelledby="support-title">
    <div class="row">
      <h2 id="support-title" ref="heading" tabindex="-1">Supporting records</h2>
      <WorkspaceLink :to="book.link('rules')">Transaction rules</WorkspaceLink>
    </div>
    <div class="toolbar">
      <label>Show records
        <select v-model="group" @change="category = undefined; paymentIds = undefined; bucket = undefined">
          <option v-for="[key, label] in availableGroups" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <label>Find a transaction<input v-model="search" type="search"></label>
      <Button v-if="group !== 'all' || search || bucket || paymentIds || category !== undefined" class="link" label="Show all records" @click="show('all')" />
    </div>
    <p v-if="category !== undefined">Category · {{ category || 'Uncategorized' }}</p>
    <p v-if="bucket">Recorded activity · {{ bucket }}</p>
    <p v-if="paymentIds">Payments posted to the selected debt account</p>
    <p role="status">{{ matches.length }} of {{ countLabel(records.length, 'record') }} · Filters here only narrow this list.</p>
    <table v-if="matches.length">
      <caption class="sr-only">Activity with amount, date and treatment</caption>
      <thead><tr><th>Transaction</th><th class="number">Signed amount</th></tr></thead>
      <tbody>
        <tr v-for="row in matches.slice(offset, offset + limit)" :key="row.id">
          <td>
            <Button class="link" :label="row.entry.description" @click="selected = row" />
            <small>{{ row.entry.date }} · {{ book.accountName(row.accountId) }} · {{ book.ownerName(account(row.accountId)) }}</small>
            <small>{{ actions[row.entry.kind] }} · {{ categoryLabel(row) }}{{ row.corrected ? ' · Corrected' : row.rule ? ' · ' + ruleNames(row.rule) : '' }}</small>
            <TransactionFlags :transaction="row" />
          </td>
          <td class="number">
            {{ cash(row.entry.amount, row.entry.currency) }} {{ row.entry.currency }}
            <small>{{ treatments[row.treatment] }}{{ row.contribution !== null ? ' · ' + cash(row.contribution) : '' }}</small>
            <small v-if="row.match">{{ row.match === 'matched' ? 'Matched' : row.match === 'ambiguous' ? 'Ambiguous reference' : 'Missing counterpart' }}</small>
            <small v-if="row.treatment === 'proceeds'">Gain or loss · {{ cash(row.gain) }}</small>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else>No matching records. Check the dates, accounts and filters.</p>
    <div v-if="matches.length > limit" class="row">
      <Button class="secondary" label="Previous" :disabled="offset === 0" @click="offset -= limit" />
      <span role="status">{{ offset + 1 }}–{{ Math.min(offset + limit, matches.length) }} of {{ matches.length }}</span>
      <Button class="secondary" label="Next" :disabled="offset + limit >= matches.length" @click="offset += limit" />
    </div>
    <TransactionDetail v-if="selected" :id="selected.id" :key="selected.id" @close="selected = undefined" @saved="$emit('saved', $event)">
      <template #default="{ transaction, canNavigate }">
        <small v-if="outdated(selected, transaction)">This transaction changed. Reload the report to see updated totals.</small>
        <div v-else class="notice">
          <p>{{ book.accountName(selected.accountId) }} · {{ treatments[selected.treatment] }}</p>
          <small v-if="selected.match">Outside income and spending. Only equal and opposite entries on different accounts can match.</small>
          <template v-if="counterpart">
            <p>Matched to {{ book.accountName(counterpart.accountId) }} · {{ cash(counterpart.entry.amount) }} USD</p>
            <Button v-if="canNavigate" class="link" :label="counterpart.entry.description + ' · ' + counterpart.entry.date" @click="selected = counterpart" />
          </template>
          <p v-else-if="selected.match">No unique counterpart in this selection. Check dates, accounts and the matching reference on both sides.</p>
          <p v-if="selected.treatment === 'proceeds'">Basis {{ cash(selected.entry.basis) }} · Gain or loss {{ cash(selected.gain) }}</p>
        </div>
      </template>
    </TransactionDetail>
  </section>
</template>
