<script setup lang="ts">
import type { ActivityReport, FlowRecord } from '~/utils/reports'
import type { LedgerOrder } from '~/utils/ledger'
import type { RecurringItem } from '~/utils/schedule'

const props = defineProps<{ report: ActivityReport, billItems?: RecurringItem[] }>()
defineEmits<{ saved: [message?: string], reload: [] }>()
const book = useBook()
const query = useRoute().query
const router = useRouter()
function closeEntry() {
  active.value = ''
  if (query.entry) void router.replace({ query: { ...query, entry: undefined } })
}
const accountName = (id: string) => book.byId.value.get(id)!.name
const records = computed(() => props.report.records)
const categories = computed(() => [...new Set(records.value.flatMap(transactionCategories))].sort())
const tags = computed(() => [...new Set(records.value.flatMap(transactionTags))].sort())
const defaults = { excludeBills: false, review: '', merchant: '', kind: '', search: '', category: null as string | null, account: '', status: '', minimum: '', maximum: '', tag: '' }
const filters = reactive({
  ...defaults, excludeBills: !!props.billItems,
  review: query.review === 'open' || query.review === 'done' ? query.review : '',
  merchant: typeof query.merchant === 'string' ? query.merchant : '',
  kind: typeof query.kind === 'string' && Object.hasOwn(actions, query.kind) ? query.kind : '',
  tag: typeof query.tag === 'string' ? query.tag : '',
  category: typeof query.category === 'string' ? query.category : null,
  status: typeof query.status === 'string' ? query.status : '',
  search: typeof query.find === 'string' ? query.find : '',
})
const unchecked = computed(() => records.value.filter(row => !row.details.reviewed).length)
const filtered = computed(() => Object.keys(defaults).some(k => k !== 'review' && filters[k as keyof typeof filters] !== defaults[k as keyof typeof defaults]))
const showFilters = ref(false)
const advanced = ['category', 'account', 'kind', 'status', 'tag', 'minimum', 'maximum'] as const
const filterCount = computed(() => advanced.filter(k => filters[k] !== defaults[k]).length)
const minimum = computed(() => amountInput(filters.minimum))
const maximum = computed(() => amountInput(filters.maximum))
const invalid = computed(() => (filters.minimum && minimum.value === null) || (filters.maximum && maximum.value === null)
  || (minimum.value !== null && maximum.value !== null && minimum.value > maximum.value))
const order = ref<LedgerOrder>('date')
const ascending = ref(false)
const page = ref(1)
const size = ref(25)
const active = ref(records.value.find(row => row.id === query.entry)?.id ?? '')
const selected = ref(new Set<string>())
const editing = ref(false)
const kindsInUse = computed(() => {
  const kinds = new Set(records.value.map(row => row.entry.kind))
  if (filters.kind) kinds.add(filters.kind as keyof typeof actions)
  return [...kinds].sort((a, b) => actions[a].localeCompare(actions[b]))
})
const columns = { date: 'Date', description: 'Name', category: 'Category', amount: 'Amount' } as const
function includedParts(rows: FlowRecord[]) {
  const parts = matchingParts(rows, filters.category, filters.status)
  return filters.excludeBills ? parts.filter(row => !isBill(row, props.billItems ?? [])) : parts
}
const matches = computed(() => {
  if (invalid.value) return []
  const search = filters.search.trim().toLowerCase()
  return records.value.filter((row) => {
    const entry = row.entry
    if (filters.review === 'open' && row.details.reviewed) return false
    if (filters.review === 'done' && !row.details.reviewed) return false
    if (filters.merchant && entry.description !== filters.merchant) return false
    if (filters.category !== null && !transactionCategories(row).includes(filters.category)) return false
    if (filters.kind && filters.kind !== entry.kind) return false
    if (filters.account && row.accountId !== filters.account) return false
    if (filters.status === 'tax' && !row.details.taxDeductible) return false
    if (filters.status === 'split' && !row.split) return false
    if (filters.status === 'split-review' && !row.split?.needsReview) return false
    const treatment = filters.status && !['split', 'split-review', 'tax'].includes(filters.status)
    if (row.split) {
      if ((treatment || filters.excludeBills) && !includedParts([row]).length) return false
    }
    else {
      if (treatment && row.treatment !== filters.status) return false
      if (filters.excludeBills && isBill(row, props.billItems ?? [])) return false
    }
    if (filters.tag && !transactionTags(row).includes(filters.tag)) return false
    if (minimum.value !== null && magnitude(cents(entry.amount)) < minimum.value) return false
    if (maximum.value !== null && magnitude(cents(entry.amount)) > maximum.value) return false
    return matchesQuery(row, search)
  })
})
const portions = computed(() => includedParts(matches.value))
const sorted = computed(() => sortEntries(matches.value, order.value, ascending.value))
const rows = computed(() => sorted.value.slice((page.value - 1) * size.value, page.value * size.value))
const selection = computed(() => sorted.value.filter(row => selected.value.has(row.id)))
const selectedOnPage = computed(() => rows.value.filter(item => selected.value.has(item.id)).length)
const metrics = computed(() => {
  const totals = flowSummary(portions.value)
  return [
    { label: 'Spent', value: cash(fromCents(totals.spending), props.report.period.currency) },
    { label: 'Income', value: cash(fromCents(totals.income), props.report.period.currency) },
    { label: 'Net flow', value: (totals.net > 0n ? '+' : '') + cash(fromCents(totals.net), props.report.period.currency) },
    { label: 'Pending', value: String(matches.value.filter(r => r.treatment === 'pending').length) },
  ]
})
const spending = computed(() => spendingBy(portions.value, r => r.entry.category))
const splits = computed(() => records.value.filter(r => r.split))
const statuses = computed(() => new Set(allocatedRows(records.value).map(r => r.treatment)))
const monthly = computed(() => Date.parse(props.report.period.through) - Date.parse(props.report.period.from) >= 62 * 86400000)

watch(filters, () => { page.value = 1; selected.value.clear() })
watch(records, () => { selected.value.clear(); editing.value = false })

function sortBy(field: LedgerOrder) {
  ascending.value = field === order.value ? !ascending.value : field !== 'date'
  order.value = field
  page.value = 1
}

function toggleAll() {
  const clear = selectedOnPage.value === rows.value.length
  for (const row of rows.value) {
    if (clear) selected.value.delete(row.id)
    else selected.value.add(row.id)
  }
}

function download() {
  const exportRows = selected.value.size ? selection.value : sorted.value
  downloadEntries(includedParts(exportRows), accountName, props.report.period.through)
}

function status(row: FlowRecord) {
  if (row.treatment === 'pending' || row.treatment === 'ignored') return ''
  return treatments[row.treatment]
}
</script>

<template>
  <RemovedManualEntries v-if="!report.period.importId && report.period.accountIds.length" :period="report.period" @restored="$emit('saved', 'Manual entry restored.')" />
  <section v-if="!records.length" class="panel stack">
    <h2>{{ report.period.importId ? 'No current transactions from this import' : 'No transactions for these dates' }}</h2>
    <div class="actions">
      <WorkspaceLink v-if="report.period.from !== '0001-01-01'" :to="book.link('transactions', { from: '0001-01-01', through: undefined, accounts: undefined })">View all dates and accounts</WorkspaceLink>
      <WorkspaceLink :to="book.link('imports')">Import a statement</WorkspaceLink>
      <WorkspaceLink v-if="!book.accounts.value.some(a => a.capabilities.activity)" :to="book.link('accounts', { record: 'new' })">Add an account for transactions</WorkspaceLink>
    </div>
  </section>
  <template v-else>
    <MetricRow v-if="matches.length" :items="metrics" :class="{ compact: metrics.every(m => m.value.length <= 7) }" />
    <section class="panel stack ledger" :class="{ expanded: showFilters }" aria-label="Transaction list">
      <div class="row">
        <h2>{{ countLabel(matches.length, 'transaction') }}</h2>
        <div class="actions">
          <WorkspaceLink :to="book.link('imports')">Import</WorkspaceLink>
          <button v-if="matches.length" class="secondary" @click="download">{{ selected.size ? 'Export selected (' + selected.size + ')' : 'Export CSV' }}</button>
        </div>
      </div>
      <div class="actions switch-view" role="group" aria-label="Review status">
        <button class="secondary" :aria-pressed="!filters.review" @click="filters.review = ''">All</button>
        <button class="secondary" :aria-pressed="filters.review === 'open'" @click="filters.review = 'open'">Unreviewed ({{ unchecked }})</button>
        <button class="secondary" :aria-pressed="filters.review === 'done'" @click="filters.review = 'done'">Reviewed ({{ records.length - unchecked }})</button>
      </div>
      <div class="toolbar">
        <label class="search">Search transactions<input v-model="filters.search" type="search" placeholder="Name, category, tags…"></label>
        <button type="button" class="secondary more-filters" :aria-expanded="showFilters" @click="showFilters = !showFilters">Filters &amp; sort{{ filterCount ? ` (${filterCount})` : '' }}</button>
        <label>Category
          <select v-model="filters.category" aria-label="Category">
            <option :value="null">All categories</option>
            <option v-if="filters.category !== null && !categories.includes(filters.category)" :value="filters.category">{{ filters.category || 'Uncategorized' }}</option>
            <option v-for="c in categories" :key="c" :value="c">{{ c || 'Uncategorized' }}</option>
          </select>
        </label>
        <label v-if="report.period.accountIds.length > 1">Account
          <select v-model="filters.account" aria-label="Account">
            <option value="">All accounts</option>
            <option v-for="id in report.period.accountIds" :key="id" :value="id">{{ accountName(id) }}</option>
          </select>
        </label>
        <label v-if="filters.kind || kindsInUse.length > 1">Type
          <select v-model="filters.kind" aria-label="Type">
            <option value="">All types</option>
            <option v-for="k in kindsInUse" :key="k" :value="k">{{ actions[k] }}</option>
          </select>
        </label>
        <label>Show only
          <select v-model="filters.status" aria-label="Show only">
            <option value="">All transactions</option>
            <option value="tax">Tax deductible</option>
            <option v-if="splits.length || filters.status === 'split'" value="split">Split transactions</option>
            <option v-if="filters.status === 'split-review' || splits.some(row => row.split?.needsReview)" value="split-review">Split needs review</option>
            <option v-for="s in statuses" :key="s" :value="s">{{ treatments[s] }}</option>
          </select>
        </label>
        <label v-if="tags.length">Tag
          <select v-model="filters.tag">
            <option value="">All tags</option>
            <option v-for="t in tags" :key="t" :value="t">{{ t }}</option>
          </select>
        </label>
        <label class="bound">Min amount<input v-model.trim="filters.minimum" inputmode="decimal" placeholder="0.00"></label>
        <label class="bound">Max amount<input v-model.trim="filters.maximum" inputmode="decimal" placeholder="Any"></label>
        <button v-if="filtered" type="button" class="link" @click="Object.assign(filters, defaults)">Reset filters</button>
      </div>
      <div v-if="billItems" class="actions">
        <label class="check"><input v-model="filters.excludeBills" type="checkbox">Exclude bills and subscriptions</label>
      </div>
      <p v-if="filters.merchant">Merchant · {{ filters.merchant }}</p>
      <p v-if="invalid" role="alert" class="error">Use positive limits with up to two decimal places. The minimum must be at most the maximum.</p>
      <small v-else class="filter-guidance">Totals include classified {{ report.period.currency }} activity matching these filters. Amount limits compare absolute values in the original currency.</small>
      <small v-if="matches.some(r => r.split)">Rows show the full amount. Totals and CSV exports use the matching parts of each split.</small>
      <template v-if="matches.length">
        <div class="actions mobile-order">
          <label>Sort by
            <select :value="order" @change="sortBy(($event.target as HTMLSelectElement).value as LedgerOrder)">
              <option v-for="(name,key) in columns" :key="key" :value="key">{{ name }}</option>
            </select>
          </label>
          <button class="link" @click="ascending = !ascending">{{ ascending ? 'Ascending' : 'Descending' }}</button>
        </div>
        <div v-if="selected.size" class="actions notice" role="group" aria-label="Selected transactions">
          <button @click="editing = true">Edit selected ({{ selected.size }})</button>
          <button v-if="selected.size < matches.length" class="link" @click="selected = new Set(matches.map(row => row.id))">Select all {{ matches.length }} matches</button>
          <button class="link" @click="selected.clear()">Clear selection</button>
        </div>
        <table>
          <caption class="sr-only">Filtered transactions</caption>
          <thead>
            <tr>
              <th class="check-col"><input type="checkbox" aria-label="Select this page" :checked="selectedOnPage === rows.length" :indeterminate="selectedOnPage > 0 && selectedOnPage < rows.length" @change="toggleAll"></th>
              <th v-for="(name, key) in columns" :key="key" :class="key" :aria-sort="order === key ? ascending ? 'ascending' : 'descending' : undefined">
                <button class="link" @click="sortBy(key)">{{ name }}<span v-if="order === key" aria-hidden="true">{{ ascending ? ' ↑' : ' ↓' }}</span></button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.id" :class="{ chosen: selected.has(row.id) }">
              <td><input v-model="selected" type="checkbox" :aria-label="'Select ' + row.entry.description" :value="row.id"></td>
              <td class="date">{{ row.entry.date }}</td>
              <td>
                <button class="link item-name" @click="active = row.id">{{ row.entry.description }}</button>
                <small>{{ accountName(row.accountId) }}</small>
                <small class="compact-info">{{ row.entry.date }} · {{ categoryLabel(row) }}</small>
                <TransactionFlags :transaction="row" />
              </td>
              <td class="category">{{ categoryLabel(row) }}<small>{{ actions[row.entry.kind] }}</small></td>
              <td class="amount">
                <strong :class="{ positive: row.treatment === 'income' }">{{ cash(row.entry.amount, row.entry.currency) }}</strong>
                <small v-if="row.entry.currency !== 'USD'">{{ row.entry.currency }}</small>
                <small>{{ status(row) }}</small>
              </td>
            </tr>
          </tbody>
        </table>
        <PageControls v-model:page="page" v-model:size="size" name="Transaction" :total="matches.length" />
      </template>
      <div v-else-if="!invalid && filters.review === 'open' && !unchecked" class="row">
        <p role="status">All transactions in this list have been reviewed.</p>
        <button class="link" @click="Object.assign(filters, defaults)">View all transactions</button>
      </div>
      <p v-else-if="!invalid" role="status">No transactions match. Clear a filter or expand the date range.</p>
    </section>
    <div v-if="spending.length" class="columns panels">
      <AmountBars title="Spending by category" interactive :items="spending" :currency="report.period.currency" @select="filters.category = $event" />
      <SpendingTrend :records="portions" :monthly="monthly" :currency="report.period.currency" />
    </div>
    <BatchEditor
      v-if="editing" :entries="selection" @close="editing = false"
      @saved="editing = false; $emit('saved', $event)" @reload="editing = false; $emit('reload')" />
    <TransactionDetail v-if="active" :id="active" :import-id="report.period.importId" @close="closeEntry" @saved="$emit('saved', $event)" />
  </template>
</template>

<style scoped>
.ledger .toolbar label { flex: 1 1 146px; }
.ledger .toolbar .search { flex: 2 1 212px; }
.ledger .toolbar .bound { flex: 1 1 98px; }
.ledger .check-col { width: 32px; }
.ledger .date { width: 124px; }
.ledger .amount { text-align: right; width: 20%; }
.ledger .category { width: 22%; }
.penny .ledger :is(th,td) { vertical-align: middle; }
.ledger .chosen { background: var(--raised); }
.penny .ledger .link { padding-inline: 0; }
.penny .ledger th .link { color: inherit; }
.penny .ledger .item-name { text-align: left; color: var(--text); font-size: inherit; min-height: 30px; }
.penny .ledger :is(.compact-info, .mobile-order, .more-filters) { display: none; }
@media (min-width: 375px) and (max-width: 700px) {
  .penny .metric-row.compact { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
}
@media (max-width: 760px) {
  .ledger .date, .ledger .category { display: none; }
  .ledger .amount { width: 33%; }
  .penny .ledger .compact-info { display: block; }
  .penny .ledger { gap: 10px; }
  .penny .ledger .switch-view { gap: 3px; }
  .penny .ledger .switch-view button { padding-inline: 6px; font-size: 13px; }
  .penny .ledger .more-filters { display: inline-flex; align-items: center; }
  .penny .ledger.expanded .mobile-order { display: flex; }
  .penny .ledger:not(.expanded) .toolbar label:not(.search),
  .penny .ledger:not(.expanded) .filter-guidance { display: none; }
  .penny .ledger .toolbar label { flex-basis: 42%; }
  .penny .ledger .toolbar .search { flex: 2 1 154px; }
  .penny .ledger .toolbar .more-filters { padding-inline: 9px; font-size: 13px; }
}
</style>
