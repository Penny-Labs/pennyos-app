<script setup lang="ts">
import Button from 'primevue/button'
import type { Overview, ActivityReport } from '~/utils/reports'

const props = defineProps<{ page: string }>()
const book = useBook()
const query = useRoute().query
const data = shallowRef<ActivityReport | Overview>()
const refreshing = ref(false)
const version = ref(0)
const error = ref('')
const saved = ref('')
const filters: Record<string, string> = {}
for (const key of ['from', 'through', 'accounts']) {
  if (query[key]) filters[key] = String(query[key])
}

if (['transactions', 'insights'].includes(props.page) && typeof query.currency === 'string') filters.currency = query.currency

async function load() {
  error.value = ''
  refreshing.value = !!data.value
  try {
    const path = ['activity', 'transactions', 'insights'].includes(props.page) ? 'activity' : 'overview'
    const result = await book.request<ActivityReport | Overview>(path, undefined, undefined, filters)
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
  <p v-if="saved" class="notice" role="status">{{ saved }}</p>
  <div v-if="error" class="panel stack">
    <p class="error" role="alert">{{ error }}</p>
    <div class="actions">
      <Button label="Retry report" class="secondary" @click="load" />
      <WorkspaceLink :to="book.link(props.page, { from: undefined, through: undefined, accounts: undefined })">Reset filters</WorkspaceLink>
    </div>
  </div>
  <p v-else-if="!data || refreshing" role="status">{{ refreshing ? 'Updating report…' : 'Loading report…' }}</p>
  <!-- Retain the drill-down filters, but hide obsolete totals until the API confirms the new values. -->
  <div v-if="data && !error" v-show="!refreshing" class="stack">
    <ReportFilters v-if="book.accounts.value.length" :page="page" :period="data.period" @refresh="load" />
    <template v-if="'totals' in data">
      <InsightsScreen v-if="page === 'insights'" :key="version" :report="data" @saved="saved = $event || 'Classification saved.'; load()" />
      <TransactionsScreen v-else-if="page === 'transactions'" :report="data" @reload="saved = ''; load()" @saved="saved = $event || 'Classification saved.'; load()" />
      <ActivityScreen v-else :report="data" @saved="saved = $event || 'Classification saved.'; load()" />
    </template>
    <OverviewScreen v-else :key="version" :report="data" :page="page" @saved="saved = $event || 'Classification saved.'; load()" />
  </div>
</template>
