<script setup lang="ts">
import Button from 'primevue/button'
import type { Account } from '~/utils/finance'
import type { Transaction } from '~/utils/activity'

const props = defineProps<{ account: Account }>()
const emit = defineEmits<{ changed: [] }>()
const book = useBook()
const endpoint = 'accounts/' + props.account.id + '/transactions'
const source = computed(() => props.account.sources.find(s => s.fields.includes('activity'))!)
const adding = ref(false)
const entries = ref<Transaction[]>([])
const ledger = useTemplateRef('ledger')
const selected = ref('')
const error = ref('')
const status = ref('')
const loading = ref(false)
const offset = ref(0)
const limit = 10
const hasMore = computed(() => entries.value.length > limit)

async function load(position = offset.value) {
  if (loading.value) return
  const paging = position !== offset.value
  loading.value = true
  error.value = ''
  entries.value = []
  try {
    // One extra row tells us whether there is another page without
    // downloading the entire ledger or counting it on every request.
    const fetchPage = (start: number) => book.request<Transaction[]>(endpoint, undefined, undefined, {
      sourceId: source.value.id, offset: String(start), limit: String(limit + 1),
    })
    const page = await fetchPage(position)
    // Removing the only entry on the final page should leave a usable list.
    offset.value = page.length ? position : 0
    entries.value = page.length || !position ? page : await fetchPage(0)
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    loading.value = false
  }
  if (paging) {
    await nextTick()
    ledger.value?.focus()
  }
}

function saved() {
  emit('changed')
  adding.value = false
  status.value = 'Transaction saved.'
  void load(0)
}

onMounted(() => load())
</script>

<template>
  <section class="panel stack" aria-labelledby="account-activity">
    <div class="row">
      <h2 id="account-activity">Account activity</h2>
      <WorkspaceLink :to="book.link('imports', { target: account.id })">Import CSV</WorkspaceLink>
    </div>
    <p class="muted">{{ source.label }} · {{ account.currency }}. Transactions and reported balances are recorded separately.</p>
    <p v-if="status" role="status">{{ status }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div><Button class="secondary" aria-haspopup="dialog" label="Add transaction" :disabled="loading" @click="adding = true" /></div>
    <NewTransaction v-if="adding" :accounts="[account]" @saved="saved" @cancel="adding = false" />
    <p v-if="loading" role="status">Loading activity…</p>
    <Button v-else-if="error && !entries.length" class="secondary" label="Refresh activity" @click="load()" />
    <p v-else-if="!entries.length">No transactions recorded for this source.</p>
    <template v-else>
      <table ref="ledger" tabindex="-1">
        <caption class="sr-only">Transactions for {{ accountLabel(account) }}</caption>
        <thead><tr><th>Transaction</th><th class="number">Amount</th></tr></thead>
        <tbody>
          <tr v-for="item in entries.slice(0, limit)" :key="item.id">
            <td>
              <Button class="link" :label="item.entry.description" @click="selected = item.id" />
              <small>{{ item.entry.date }} · {{ actions[item.entry.kind] }} · {{ categoryLabel(item) }}</small>
              <TransactionFlags :transaction="item" />
            </td>
            <td class="number">
              {{ cash(item.entry.amount, item.entry.currency) }}
              <small>{{ item.importId ? 'CSV' : 'Manual entry' }}{{ item.corrected ? ' · Corrected' : item.rule ? ' · ' + ruleNames(item.rule) : '' }}</small>
            </td>
          </tr>
        </tbody>
      </table>
    </template>
    <nav v-if="hasMore || offset" class="row" aria-label="Account activity pages">
      <Button class="secondary" label="Previous" :disabled="loading || offset === 0" @click="load(offset - limit)" />
      <span v-if="entries.length" role="status">{{ offset + 1 }}–{{ offset + Math.min(entries.length, limit) }}</span>
      <Button class="secondary" label="Next" :disabled="loading || !hasMore" @click="load(offset + limit)" />
    </nav>
    <RemovedManualEntries v-if="!loading && !error" :account-id="account.id" @restored="emit('changed'); status = 'Manual entry restored.'; load(0)" />
    <TransactionDetail v-if="selected" :id="selected" @close="selected = ''" @saved="emit('changed'); status = $event || 'Classification saved.'; load()" />
  </section>
</template>
