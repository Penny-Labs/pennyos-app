<script setup lang="ts">
import Button from 'primevue/button'
import type { ActivityReport } from '~/utils/reports'

const props = defineProps<{ page: string }>()
const book = useBook()
const query = useRoute().query
const data = shallowRef<ActivityReport>()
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
    const result = await book.request<ActivityReport>('activity', undefined, undefined, filters)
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
      <NuxtLink :to="book.link(props.page, { from: undefined, through: undefined, accounts: undefined })">Reset filters</NuxtLink>
    </div>
  </div>
  <p v-else-if="!data" role="status">Loading report…</p>
  <template v-else>
    <ReportFilters :page="page" :period="data.period" />
    <ActivityScreen :report="data" @saved="saved = true; load()" />
  </template>
</template>
