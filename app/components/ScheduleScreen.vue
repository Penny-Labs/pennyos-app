<script setup lang="ts">
import type { Schedule, RecurringSeries } from '~/utils/schedule'
import type { Account } from '~/utils/finance'

const props = defineProps<{ page: string }>()
const book = useBook()
const { data, busy, stale, error, load, save } = usePlanSection<Schedule>('schedule')
const series = shallowRef<RecurringSeries[]>()
const failed = ref('')
const status = ref('')

async function refresh() {
  failed.value = status.value = ''
  series.value = undefined
  try {
    const [patterns, accounts] = await Promise.all([
      props.page === 'goals' ? [] : book.request<RecurringSeries[]>('recurring'),
      book.request<Account[]>('accounts'),
    ])
    if (await load()) {
      series.value = patterns
      book.accounts.value = accounts
    }
    else failed.value = error.value
  }
  catch (e) {
    failed.value = messageFor(e)
  }
}

async function apply(next: Schedule) {
  status.value = ''
  if (!await save(next)) return false
  status.value = 'Changes saved.'
  return true
}

function clear() {
  error.value = status.value = ''
}
onMounted(refresh)
</script>

<template>
  <div class="row">
    <p v-if="failed || error" role="alert" class="error">{{ failed || error }}</p>
    <p v-else-if="!series" role="status">Loading…</p>
    <p v-else-if="status" role="status" class="positive">{{ status }}</p>
    <small v-else>Based on records in the current view</small>
    <button v-if="series || failed" class="secondary" :disabled="busy" @click="refresh">Refresh</button>
  </div>
  <template v-if="data && series">
    <RecurringScreen
      v-if="page === 'recurring'" :data="data" :series="series" :busy="busy" :stale="stale"
      :save="apply" :error="error" @begin="clear"
    />
    <GoalsScreen
      v-else-if="page === 'goals'" :data="data" :busy="busy" :stale="stale"
      :save="apply" :error="error" @begin="clear"
    />
    <AlertsScreen v-else :data="data" :series="series" :busy="busy" :stale="stale" :save="apply" />
  </template>
</template>
