<script setup lang="ts">
import type { Schedule, RecurringSeries } from '~/utils/schedule'
import type { Account } from '~/utils/finance'
import type { Transaction } from '~/utils/activity'

const props = defineProps<{ page: string }>()
const book = useBook()
const { data, busy, stale, error, load, save } = usePlanSection<Schedule>('schedule')
const series = shallowRef<RecurringSeries[]>()
const failed = ref('')
const status = ref('')
const from = useRoute().query.fromEntry
const source = shallowRef<Transaction>()

async function refresh() {
  failed.value = status.value = ''
  series.value = undefined
  try {
    const [patterns, accounts, entry] = await Promise.all([
      props.page === 'goals' ? [] : book.request<RecurringSeries[]>('recurring', undefined, undefined, { tracked: 'true', suggestions: String(props.page === 'recurring') }),
      book.request<Account[]>('accounts'),
      props.page === 'recurring' && typeof from === 'string'
        ? book.request<Transaction>('transactions/' + encodeURIComponent(from)) : undefined,
    ])
    if (await load()) {
      source.value = entry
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
    <WorkspaceLink v-if="from" :to="book.link('recurring', { tab: 'all' })">All recurring items</WorkspaceLink>
    <button v-if="series || failed" class="secondary" :disabled="busy" @click="refresh">Refresh</button>
  </div>
  <template v-if="data && series">
    <RecurringScreen
      v-if="page === 'recurring'" :entry="source" :data="data" :series="series" :busy="busy" :stale="stale"
      :save="apply" :error="error" @begin="clear"
    />
    <GoalsScreen
      v-else-if="page === 'goals'" :data="data" :busy="busy" :stale="stale"
      :save="apply" :error="error" @begin="clear"
    />
    <AlertsScreen v-else :key="data.version" :data="data" :series="series" :busy="busy" :stale="stale" :save="apply" />
  </template>
</template>
