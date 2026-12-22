<script setup lang="ts">
import Button from 'primevue/button'
import type { Overview, BalanceSheet, ActivityReport } from '~/utils/reports'
import type { Schedule } from '~/utils/schedule'

const props = defineProps<{ page: string }>()
const book = useBook()
const query = useRoute().query
type Report = ActivityReport | Overview | BalanceSheet
const data = shallowRef<Report>()
const billItems = shallowRef<Schedule['items']>()
const refreshing = ref(false)
const version = ref(0)
const error = ref('')
const saved = ref('')
const adding = ref(false)
const created = ref<{ id: string, date: string, currency: string }>()
const eligible = computed(() => {
  const selected = new Set(data.value?.period.accountIds)
  return book.accounts.value.filter(a => selected.has(a.id) && a.capabilities.activity && a.sources.some(s => s.fields.includes('activity')))
})
function record(id: string, date: string, currency: string) {
  adding.value = false
  refreshAfterEdit('Transaction saved.')
  created.value = { id, date, currency }
}
function refreshAfterEdit(message?: string) {
  created.value = undefined
  saved.value = message || 'Classification saved.'
  void load()
}
const filters: Record<string, string> = {}
for (const key of ['from', 'through', 'accounts']) {
  if (query[key]) filters[key] = String(query[key])
}

if (['transactions', 'insights'].includes(props.page) && typeof query.currency === 'string') filters.currency = query.currency

if (props.page === 'transactions' && typeof query.importId === 'string') filters.importId = query.importId

async function load() {
  error.value = ''
  refreshing.value = !!data.value
  try {
    const path = ['activity', 'transactions', 'insights'].includes(props.page)
      ? 'activity'
      : props.page === 'overview' ? 'overview' : 'balance-sheet'
    const [result, schedule] = await Promise.all([
      book.request<Report>(path, undefined, undefined, filters),
      props.page === 'transactions' && query.excludeBills === '1' ? book.request<Schedule>('schedule') : undefined,
    ])
    billItems.value = schedule?.items
    if (result.period.accountIds.some(id => !book.byId.value.has(id))) {
      error.value = 'Your account list changed. Reload the page to update it.'
      return
    }
    data.value = result
    version.value++
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    refreshing.value = false
  }
}

onMounted(load)
</script>

<template>
  <div v-if="saved" class="row notice" role="status">
    {{ saved }}
    <WorkspaceLink v-if="created" :to="book.link('transactions', { from: created.date, through: created.date, entry: created.id, currency: created.currency })">View saved transaction</WorkspaceLink>
  </div>
  <div v-if="error" class="panel stack">
    <p class="error" role="alert">{{ error }}</p>
    <div class="actions">
      <Button label="Retry report" class="secondary" @click="load" />
      <WorkspaceLink :to="book.link(props.page, { from: undefined, through: undefined, accounts: undefined })">Reset filters</WorkspaceLink>
    </div>
  </div>
  <p v-else-if="!data || refreshing" role="status">{{ refreshing ? 'Updating report…' : 'Loading report…' }}</p>
  <!-- Retain the drill-down filters, but hide obsolete totals until the API confirms the new values. -->
  <div v-if="data && !error" v-show="!refreshing" class="stack current-report">
    <section v-if="data.period.importId" class="panel stack import-review" aria-label="Import review">
      <div class="row">
        <h2>{{ book.byId.value.get(data.period.accountIds[0]!)?.name }} · Import review</h2>
        <div class="actions">
          <WorkspaceLink :to="book.link('imports', { job: data.period.importId })">Open import</WorkspaceLink>
          <WorkspaceLink :to="book.link('transactions', { from: '0001-01-01', accounts: data.period.accountIds[0], currency: data.period.currency })">All account transactions</WorkspaceLink>
          <Button class="link" label="Refresh" @click="load" />
        </div>
      </div>
      <small>Only entries last added or changed by this file appear here. Duplicates are excluded.</small>
    </section>
    <ReportFilters v-else-if="book.accounts.value.length" :page="page" :period="data.period" @refresh="load">
      <button v-if="eligible.length && ['overview', 'activity', 'transactions'].includes(page)" aria-haspopup="dialog" @click="adding = true">Add transaction</button>
    </ReportFilters>
    <NewTransaction v-if="adding" :accounts="eligible" :period="data.period" @saved="record" @cancel="adding = false" />
    <template v-if="'totals' in data">
      <InsightsScreen v-if="page === 'insights'" :key="version" :report="data" @saved="refreshAfterEdit" />
      <TransactionsScreen v-else-if="page === 'transactions'" :report="data" :bill-items="billItems" @reload="saved = ''; load()" @saved="refreshAfterEdit" />
      <ActivityScreen v-else :report="data" @saved="refreshAfterEdit" />
    </template>
    <OverviewScreen v-else :key="version" :report="data" :page="page" @saved="refreshAfterEdit" />
  </div>
</template>

<style scoped>
@media (max-width: 760px) {
  .penny .import-review, .penny .import-review .row { gap: 6px; }
  .penny .import-review .actions { gap: 2px 10px; font-size: 13px; }
  .penny .import-review button.link { padding-inline: 0; font-size: inherit; }
}
</style>
