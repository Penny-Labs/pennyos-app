<script setup lang="ts">
import type { Transaction } from '~/utils/activity'
import type { ReportPeriod } from '~/utils/reports'

const props = defineProps<{ period?: ReportPeriod, accountId?: string }>()
const emit = defineEmits<{ restored: [] }>()
const book = useBook()
const rows = shallowRef<Transaction[]>([])
const limit = 10
const offset = ref(0)
const busy = ref(false)
const error = ref('')
const reload = ref(0)
const summary = ref<HTMLElement>()

watch([() => props.period, offset, reload], async ([period, start], _, cleanup) => {
  const source = new AbortController()
  cleanup(() => source.abort())
  error.value = ''
  busy.value = true
  try {
    const params: Record<string, string> = { from: period?.from ?? '0001-01-01', limit: String(limit + 1), offset: String(start) }
    if (period) {
      params.through = period.through
      if (period.accountIds.length < book.accounts.value.length) params.accounts = period.accountIds.join(',')
    }
    else if (props.accountId) params.accounts = props.accountId
    const page = await book.request<Transaction[]>('transactions/removed', undefined, undefined, params, source.signal)
    if (!page.length && start) offset.value = Math.max(0, start - limit)
    else rows.value = page
  }
  catch (e) { if (!source.signal.aborted) error.value = messageFor(e) }
  finally { if (!source.signal.aborted) busy.value = false }
}, { immediate: true })

async function restore(item: Transaction) {
  busy.value = true
  try {
    await book.request('transactions/' + item.id + '/removal', { removed: false, reviewKey: item.reviewKey }, 'PUT')
    emit('restored')
  }
  catch (e) {
    error.value = e instanceof ApiError && [404, 409].includes(e.status)
      ? 'This entry changed or was already restored. Refresh the list to check it.' : messageFor(e)
    busy.value = false
  }
}

function step(change: number) {
  offset.value += change
  summary.value?.focus()
}
</script>

<template>
  <div v-if="error" class="row notice">
    <p class="error" role="alert">{{ error }}</p>
    <button class="link" @click="reload++">Refresh removed entries</button>
  </div>
  <details v-else-if="rows.length" class="panel stack" :aria-busy="busy">
    <summary ref="summary">Removed manual entries</summary>
    <p class="muted">{{ period ? 'For the selected dates and accounts.' : 'All dates for the current source.' }} Restore an entry to return it to activity with its saved details.</p>
    <div v-for="item in rows.slice(0, limit)" :key="item.id" class="row entry">
      <div>
        <strong>{{ item.entry.description }}</strong>
        <small>{{ book.byId.value.get(item.accountId)?.name }} · {{ item.entry.date }}</small>
        <TransactionFlags :transaction="item" />
      </div>
      <div class="actions">
        <span class="number">{{ cash(item.entry.amount, item.entry.currency) }} {{ item.entry.currency }}</span>
        <button class="secondary" :disabled="busy" :aria-label="'Restore ' + item.entry.description" @click="restore(item)">Restore</button>
      </div>
    </div>
    <nav v-if="offset || rows.length > limit" aria-label="Removed entry pages" class="row">
      <button class="secondary" :disabled="busy || !offset" @click="step(-limit)">Previous</button>
      <span role="status">{{ offset + 1 }}–{{ offset + Math.min(limit, rows.length) }}</span>
      <button class="secondary" :disabled="busy || rows.length <= limit" @click="step(limit)">Next</button>
    </nav>
  </details>
</template>
