<script setup lang="ts">
import Button from 'primevue/button'
import type { Classification, Transaction } from '~/utils/activity'

const props = defineProps<{ id: string, importId?: string }>()
const emit = defineEmits<{ close: [], saved: [message?: string] }>()
const book = useBook()
const dialog = ref<HTMLDialogElement>()
const transaction = ref<Transaction>()
const correction = ref<Classification>()
const editing = ref(false)
const changed = ref(false)
const basisConflict = computed(() => !!transaction.value?.entry.basis && correction.value?.kind !== 'sale')
const loading = ref(false)
const saving = ref(false)
const busy = computed(() => loading.value || saving.value)
const read = new AbortController()
onScopeDispose(() => read.abort())
const creatingRule = ref(false)
const error = ref('')
const path = 'transactions/' + props.id

const ruleMessage = ref('')
function ruleSaved(message: string, applied: boolean) {
  creatingRule.value = false
  if (applied) {
    emit('saved', message)
    dialog.value?.close()
  }
  else ruleMessage.value = 'Rule saved. Save this correction separately to update the transaction.'
}

async function load() {
  if (busy.value) return
  loading.value = true
  error.value = ''
  try {
    transaction.value = await book.request<Transaction>(path, undefined, undefined, {}, read.signal)
    const { kind, category, reference } = transaction.value.entry
    correction.value = { kind, category, reference }
    changed.value = false
    editing.value = false
    ruleMessage.value = ''
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    loading.value = false
  }
}

async function save(reset = false) {
  if (busy.value || !transaction.value || changed.value) return
  saving.value = true
  error.value = ''
  try {
    const { revision, corrected, entry: { kind, category, reference } } = transaction.value
    const previous = { revision, corrected, kind, category, reference }
    await book.request(path + '/classification', {
      previous, ...(reset ? { reset: true } : { correction: correction.value }),
    }, 'PUT')
    emit('saved')
    dialog.value?.close()
  }
  catch (e) {
    changed.value = e instanceof ApiError && e.code === 'transaction_changed'
    error.value = messageFor(e)
  }
  finally {
    saving.value = false
  }
}

onMounted(() => {
  dialog.value?.showModal()
  void load()
})
</script>

<template>
  <dialog ref="dialog" aria-labelledby="transaction-title" @close="$emit('close')" @cancel="saving && $event.preventDefault()">
    <div class="stack">
      <h2 id="transaction-title">Transaction details</h2>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <Button v-if="changed" class="secondary" label="Load latest transaction" :disabled="busy" @click="load" />
      <template v-if="transaction && correction">
        <p>
          <strong>{{ transaction.entry.description }} · {{ cash(transaction.entry.amount, transaction.entry.currency) }}</strong>
          <small>{{ transaction.entry.date }} · {{ transaction.entry.currency }} · {{ transaction.corrected ? 'Your correction' : transaction.rule ? 'Rule · ' + ruleNames(transaction.rule) : 'Source classification' }}</small>
        </p>
        <slot :transaction="transaction" />
        <div class="actions switch-view" aria-label="Transaction options">
          <button type="button" class="secondary" :disabled="busy" :aria-pressed="!editing" @click="editing = false">Classification</button>
          <button type="button" class="secondary" :disabled="busy" :aria-pressed="editing" @click="editing = true">Edit details</button>
        </div>
        <TransactionNotes
          v-if="editing" :transaction="transaction"
          @busy="saving = $event" @saved="emit('saved', 'Details saved.'); dialog?.close()"
          @reload="load"
        />
        <form v-else class="form" @submit.prevent="save()">
          <TransactionFlags :transaction="transaction" />
          <p v-if="transaction.details.notes" class="notice">{{ transaction.details.notes }}</p>
          <Button
            v-if="transferSuggestion(transaction.entry) && correction.kind === 'unclassified'"
            type="button" class="link" label="Mark as transfer" @click="correction.kind = 'transfer'"
          />
          <div v-if="basisConflict" class="notice stack">
            <p>The latest statement reports a sale with cost basis. Your earlier {{ actions[correction.kind] }} correction is still saved. This transaction stays out of income and spending while you review it.</p>
            <Button type="button" class="secondary" label="Use sale and keep category" @click="correction.kind = 'sale'" />
          </div>
          <ClassificationFields v-else v-model="correction" :account-id="transaction.accountId" :sale-only="!!transaction.entry.basis" />
          <p class="muted">Your correction stays in place when the source updates.</p>
          <p v-if="ruleMessage" role="status" class="notice">{{ ruleMessage }}</p>
          <Button v-if="!basisConflict" label="Save correction" type="submit" :disabled="busy || changed" />
          <Button
            v-if="!basisConflict && !changed && (!importId || transaction.importId === importId)"
            type="button" label="Create rule" class="secondary" :disabled="busy" @click="creatingRule = true"
          />
          <small v-else-if="importId && transaction.importId !== importId">This import didn’t write the latest revision. Use Transaction rules to review the account’s full history.</small>
          <WorkspaceLink v-if="transaction.recurringMatch && !busy && !changed" :to="book.link('recurring', { fromEntry: transaction.id, tab: 'all' })">Track as recurring</WorkspaceLink>
          <Button v-if="transaction.corrected || transaction.rule" label="Restore latest source" class="secondary" :disabled="busy || changed" @click="save(true)" />
        </form>
        <RuleEditor
          v-if="creatingRule" :account-id="transaction.accountId" :import-id="importId"
          :entry="{ ...transaction.entry, ...correction }" :manual="!transaction.importId"
          @close="creatingRule = false" @saved="ruleSaved"
        />
        <h3>Original values</h3>
        <div v-for="item in transaction.history" :key="item.revision" class="entry">
          <p>Revision {{ item.revision }} · {{ item.importId ? 'CSV' : 'Manual entry' }}</p>
          <small>{{ new Date(item.observedAt).toLocaleString() }} · {{ item.original.externalId || 'Generated ID' }}</small>
          <p>{{ originalValues(item.original) }}</p>
          <WorkspaceLink v-if="item.importId" :to="book.link('imports', { job: item.importId })">View import</WorkspaceLink>
        </div>
      </template>
      <Button v-else-if="error" class="secondary" label="Retry" @click="load" />
      <p v-else role="status">Loading transaction…</p>
      <Button class="link" label="Close" :disabled="saving" @click="dialog?.close()" />
    </div>
  </dialog>
</template>
