<script setup lang="ts">
import Button from 'primevue/button'
import type { Account } from '~/utils/finance'
import type { Transaction, Classification } from '~/utils/activity'

const props = defineProps<{ account: Account }>()
const book = useBook()
const endpoint = 'accounts/' + props.account.id + '/transactions'
const source = computed(() => props.account.sources.find(s => s.fields.includes('activity'))!)
const description = ref('')
const amount = ref('')
const basis = ref('')
const date = ref(todayUTC())
const classification = ref<Classification>({ kind: 'unclassified', category: '', reference: '' })
let externalId = crypto.randomUUID()
const editor = ref<HTMLDetailsElement>()
const entries = ref<Transaction[]>([])
const ledger = useTemplateRef('ledger')
const selected = ref('')
const error = ref('')
const status = ref('')
const busy = ref(false)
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
    entries.value = await book.request<Transaction[]>(endpoint, undefined, undefined, {
      sourceId: source.value.id, offset: String(position), limit: String(limit + 1),
    })
    offset.value = position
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

async function save() {
  if (busy.value || loading.value) return
  busy.value = true
  error.value = ''
  status.value = ''
  try {
    await book.request(endpoint, {
      externalId, date: date.value, description: description.value, amount: amount.value,
      currency: props.account.currency, basis: classification.value.kind === 'sale' && basis.value ? basis.value : null,
      ...classification.value,
    }, undefined, { sourceId: source.value.id })
    externalId = crypto.randomUUID()
    amount.value = ''
    description.value = ''
    basis.value = ''
    classification.value = { kind: 'unclassified', category: '', reference: '' }
    status.value = 'Transaction saved.'
    offset.value = 0
    if (editor.value) editor.value.open = false
    await load()
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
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
    <details ref="editor">
      <summary>Add transaction</summary>
      <form class="form editor" @submit.prevent="save">
        <label>Description<input v-model.trim="description" maxlength="240" required></label>
        <div class="columns">
          <label>Transaction date<input v-model="date" type="date" required :max="todayUTC()"></label>
          <label>Signed amount ({{ account.currency }})
            <input v-model.trim="amount" inputmode="text" required>
            <small>Use a minus sign for outflows.</small>
          </label>
        </div>
        <ClassificationFields v-model="classification" :account-id="account.id" />
        <label v-if="classification.kind === 'sale'">Cost basis<input v-model.trim="basis" inputmode="decimal" placeholder="Unknown"></label>
        <Button type="submit" label="Save transaction" :disabled="busy || loading" />
      </form>
    </details>
    <p v-if="loading" role="status">Loading activity…</p>
    <Button v-else-if="error && !entries.length" class="secondary" label="Refresh activity" @click="load()" />
    <p v-else-if="!entries.length">No transactions recorded for this source.</p>
    <template v-else>
      <table ref="ledger" tabindex="-1">
        <caption class="sr-only">Transactions for {{ account.name }}</caption>
        <thead><tr><th>Transaction</th><th class="number">Amount</th></tr></thead>
        <tbody>
          <tr v-for="item in entries.slice(0, limit)" :key="item.id">
            <td>
              <Button class="link" :label="item.entry.description" @click="selected = item.id" />
              <small>{{ item.entry.date }} · {{ actions[item.entry.kind] }} · {{ item.entry.category || 'No category' }}</small>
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
      <Button class="secondary" label="Previous" :disabled="busy || loading || offset === 0" @click="load(offset - limit)" />
      <span v-if="entries.length" role="status">{{ offset + 1 }}–{{ offset + Math.min(entries.length, limit) }}</span>
      <Button class="secondary" label="Next" :disabled="busy || loading || !hasMore" @click="load(offset + limit)" />
    </nav>
    <TransactionDetail v-if="selected" :id="selected" @close="selected = ''" @saved="status = $event || 'Classification saved.'; load()" />
  </section>
</template>
