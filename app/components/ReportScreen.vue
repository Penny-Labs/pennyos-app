<script setup lang="ts">
import Button from 'primevue/button'
import type { Overview, ActivityReport } from '~/utils/reports'

const props = defineProps<{ page: string }>()
const book = useBook()
const query = useRoute().query
const data = shallowRef<ActivityReport | Overview>()
const error = ref('')
const saved = ref(false)
const filters: Record<string, string> = {}
for (const key of ['from', 'through', 'accounts']) {
  if (query[key]) filters[key] = String(query[key])
}

async function load() {
  data.value = undefined
  error.value = ''
  try {
    const path = props.page === 'activity' ? 'activity' : 'overview'
    const result = await book.request<ActivityReport | Overview>(path, undefined, undefined, filters)
    if (result.period.accountIds.some(id => !book.byId.value.has(id))) {
      error.value = 'Your account list changed. Reload the page to update it.'
      return
    }
    data.value = result
  }
  catch (e) {
    error.value = messageFor(e)
  }
}

onMounted(load)
</script>

<template>
  <p v-if="saved" class="notice" role="status">Classification saved.</p>
  <div v-if="error" class="panel stack">
    <p class="error" role="alert">{{ error }}</p>
    <div class="actions">
      <Button label="Retry report" class="secondary" @click="load" />
      <WorkspaceLink :to="book.link(props.page, { from: undefined, through: undefined, accounts: undefined })">Reset filters</WorkspaceLink>
    </div>
  </div>
  <p v-else-if="!data" role="status">Loading report…</p>
  <template v-else>
    <ReportFilters v-if="book.accounts.value.length" :page="page" :period="data.period" />
    <ActivityScreen v-if="'totals' in data" :report="data" @saved="saved = true; load()" />
    <OverviewScreen v-else :report="data" :page="page" />
  </template>
</template>
