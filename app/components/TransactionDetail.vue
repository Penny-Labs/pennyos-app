<script setup lang="ts">
import Button from 'primevue/button'
import type { Classification, Transaction } from '~/utils/activity'

const props = defineProps<{ id: string, importId?: string }>()
const emit = defineEmits<{ close: [], saved: [message?: string] }>()
const book = useBook()
const dialog = ref<HTMLDialogElement>()
const transaction = ref<Transaction>()
const correction = ref<Classification>()
type View = 'classify' | 'details' | 'split'
const view = ref<View>('classify')
type DraftEditor = { readonly dirty: boolean }
const notes = useTemplateRef<DraftEditor>('notes')
const split = useTemplateRef<DraftEditor>('split')
const leaving = ref<View | 'close'>()
const changed = ref(false)
const editingClassification = computed(() => {
  const entry = transaction.value?.entry
  const draft = correction.value
  return !!entry && !!draft && (draft.kind !== entry.kind || draft.category !== entry.category || draft.reference !== entry.reference)
})
const unsaved = computed(() => editingClassification.value || notes.value?.dirty || split.value?.dirty)
const basisConflict = computed(() => !!transaction.value?.entry.basis && correction.value?.kind !== 'sale')
const loading = ref(false)
const saving = ref(false)
const busy = computed(() => loading.value || saving.value)
const read = new AbortController()
onScopeDispose(() => read.abort())
const creatingRule = ref(false)
const removing = ref(false)
const error = ref('')
const path = 'transactions/' + props.id

function resetClassification() {
  if (!transaction.value) return
  const { kind, category, reference } = transaction.value.entry
  correction.value = { kind, category, reference }
}

function leave(destination: View | 'close') {
  leaving.value = undefined
  if (destination === 'close') {
    dialog.value?.close()
    return
  }
  resetClassification()
  view.value = destination
}

function choose(destination: View | 'close') {
  if (saving.value || destination === view.value) return
  if (unsaved.value) leaving.value = destination
  else leave(destination)
}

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
    resetClassification()
    changed.value = false
    view.value = 'classify'
    ruleMessage.value = ''
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    loading.value = false
  }
}

async function removeManual() {
  if (!transaction.value || busy.value) return
  saving.value = true
  error.value = ''
  try {
    await book.request(path + '/removal', { removed: true, reviewKey: transaction.value.reviewKey }, 'PUT')
    emit('saved', 'Manual entry removed. Restore it in Transactions or from the account.')
    dialog.value?.close()
  }
  catch (e) {
    changed.value = e instanceof ApiError && e.code === 'transaction_changed'
    error.value = messageFor(e)
  }
  finally {
    removing.value = false
    saving.value = false
  }
}

async function toggleReview() {
  if (!transaction.value || busy.value || changed.value) return
  const { id, reviewKey, details } = transaction.value
  saving.value = true
  error.value = ''
  try {
    await book.request('transactions/batch', { entries: [{ id, reviewKey }], changes: { reviewed: !details.reviewed } })
    emit('saved', details.reviewed ? 'Returned to unreviewed transactions.' : 'Transaction reviewed.')
    dialog.value?.close()
  }
  catch (e) {
    changed.value = e instanceof ApiError && e.code === 'transaction_changed'
    error.value = messageFor(e)
  }
  finally { saving.value = false }
}

async function save(reset = false, reviewed?: boolean) {
  if (busy.value || !transaction.value || changed.value) return
  saving.value = true
  error.value = ''
  try {
    const { revision, corrected, entry: { kind, category, reference } } = transaction.value
    const previous = { revision, corrected, kind, category, reference }
    await book.request(path + '/classification', {
      previous, ...(reset ? { reset: true } : { correction: correction.value }),
      ...(reviewed === undefined ? {} : { reviewed, reviewKey: transaction.value.reviewKey }),
    }, 'PUT')
    if (reviewed === undefined) emit('saved')
    else emit('saved', reviewed ? 'Correction saved and transaction reviewed.' : 'Correction saved and transaction returned to review.')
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
  <dialog ref="dialog" :class="{ allocating: view === 'split' }" aria-labelledby="transaction-title" @close="$emit('close')" @cancel.prevent="choose('close')">
    <div class="stack">
      <h2 id="transaction-title">Transaction details</h2>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <Button v-if="changed" class="secondary" label="Load latest transaction" :disabled="busy" @click="load" />
      <template v-if="transaction && correction">
        <AccountIdentity :account="book.byId.value.get(transaction.accountId)">
          <strong>{{ transaction.entry.description }} · {{ cash(transaction.entry.amount, transaction.entry.currency) }}</strong>
          <small>{{ book.accountName(transaction.accountId) }}</small>
          <small>{{ transaction.entry.date }} · {{ transaction.entry.currency }} · {{ transaction.corrected ? 'Your correction' : transaction.rule ? 'Rule · ' + ruleNames(transaction.rule) : 'Source classification' }}</small>
        </AccountIdentity>
        <slot :transaction="transaction" :can-navigate="!unsaved && !busy" />
        <div v-if="view === 'classify' && !changed && !editingClassification" class="row">
          <Button class="link" :disabled="busy" :label="transaction.details.reviewed ? 'Mark unreviewed' : 'Mark reviewed'" @click="toggleReview" />
          <small>A changed statement entry returns to review.</small>
        </div>
        <p v-if="transaction.split?.needsReview" class="notice">The amount or type changed. Update or remove this split to include the transaction in reports.</p>
        <div class="actions switch-view" role="group" aria-label="Transaction options">
          <button type="button" class="secondary" :disabled="busy" :aria-pressed="view === 'classify'" @click="choose('classify')">{{ transaction.split ? 'Breakdown' : 'Classification' }}</button>
          <button type="button" class="secondary" :disabled="busy" :aria-pressed="view === 'details'" @click="choose('details')">Edit details</button>
          <button v-if="transaction.split || canSplit(transaction)" type="button" class="secondary" :disabled="busy" :aria-pressed="view === 'split'" @click="choose('split')">{{ transaction.split ? 'Edit split' : 'Split transaction' }}</button>
        </div>
        <SplitEditor
          v-if="view === 'split'" ref="split" :transaction="transaction"
          @busy="saving = $event" @saved="emit('saved', $event); dialog?.close()"
          @reload="load" @cancel="choose('classify')"
        />
        <TransactionNotes
          v-else-if="view === 'details'" ref="notes" :transaction="transaction"
          @busy="saving = $event" @saved="emit('saved', 'Details saved.'); dialog?.close()"
          @reload="load"
        />
        <div v-else-if="transaction.split" class="stack">
          <TransactionFlags :transaction="transaction" />
          <p v-if="transaction.details.notes" class="notice">{{ transaction.details.notes }}</p>
          <div v-for="(part, index) in transaction.split.parts" :key="index" class="entry">
            <div class="row">
              <strong>{{ part.category }}</strong>
              <span>{{ cash(part.amount, transaction.entry.currency) }}</span>
            </div>
            <small v-if="part.ignored">Ignored in reports</small>
            <small v-if="part.notes">{{ part.notes }}</small>
          </div>
          <small>To change the transaction type or amount, remove the split first.</small>
          <WorkspaceLink v-if="transaction.recurringMatch && !busy" :to="book.link('recurring', { fromEntry: transaction.id, tab: 'all' })">Track as recurring</WorkspaceLink>
        </div>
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
          <small v-if="correction.kind === 'unclassified'">To split this amount across categories, first save it as an expense, refund or income.</small>
          <p class="muted">Your correction stays in place when the source updates.</p>
          <p v-if="ruleMessage" role="status" class="notice">{{ ruleMessage }}</p>
          <Button
            v-if="editingClassification && !basisConflict && !changed"
            type="button" :label="transaction.details.reviewed ? 'Save and mark unreviewed' : 'Save and mark reviewed'"
            :disabled="busy" @click="save(false, !transaction.details.reviewed)"
          />
          <Button v-if="!basisConflict" label="Save correction" type="submit" :class="{ secondary: editingClassification }" :disabled="busy || changed" />
          <Button
            v-if="!basisConflict && !changed && (!importId || transaction.importId === importId)"
            type="button" label="Create rule" class="secondary" :disabled="busy" @click="creatingRule = true"
          />
          <small v-else-if="importId && transaction.importId !== importId">This import didn’t write the latest revision. Use Transaction rules to review the account’s full history.</small>
          <WorkspaceLink v-if="transaction.recurringMatch && !busy && !changed && !unsaved" :to="book.link('recurring', { fromEntry: transaction.id, tab: 'all' })">Track as recurring</WorkspaceLink>
          <Button v-if="!editingClassification && (transaction.corrected || transaction.rule)" label="Restore latest source" class="secondary" :disabled="busy || changed" @click="save(true)" />
        </form>
        <RuleEditor
          v-if="creatingRule" :account-id="transaction.accountId" :import-id="importId"
          :entry="{ ...transaction.entry, ...transaction.sourceValues, ...correction }" :manual="!transaction.importId"
          @close="creatingRule = false" @saved="ruleSaved"
        />
        <div v-if="view === 'classify' && !transaction.importId && !changed && !editingClassification">
          <button type="button" class="link danger" aria-haspopup="dialog" :disabled="busy" @click="removing = true">Remove manual entry</button>
          <ConfirmRemoval
            v-if="removing" title="Remove this manual entry?" action="Remove entry" :busy="saving" error=""
            @cancel="removing = false" @confirm="removeManual">
            <p>{{ transaction.entry.description }} · {{ cash(transaction.entry.amount, transaction.entry.currency) }} {{ transaction.entry.currency }}</p>
            <p>{{ book.accountName(transaction.accountId) }} · {{ transaction.entry.date }}</p>
            <p>This removes the entry from activity and budgets. Reported balances and recurring schedules stay the same. You can restore it from Removed manual entries.</p>
          </ConfirmRemoval>
        </div>
        <h3 v-if="view !== 'split'">Original values</h3>
        <div v-for="item in view === 'split' ? [] : transaction.history" :key="item.revision" class="entry">
          <p>Revision {{ item.revision }} · {{ item.importId ? 'CSV' : 'Manual entry' }}</p>
          <small>{{ new Date(item.observedAt).toLocaleString() }} · {{ item.original.externalId || 'Generated ID' }}</small>
          <p>{{ originalValues(item.original) }}</p>
          <WorkspaceLink v-if="item.importId && !unsaved && !busy" :to="book.link('imports', { job: item.importId })">View import</WorkspaceLink>
        </div>
      </template>
      <Button v-else-if="error" class="secondary" label="Retry" @click="load" />
      <p v-else role="status">Loading transaction…</p>
      <Button class="link" label="Close" :disabled="saving" @click="choose('close')" />
      <ConfirmRemoval
        v-if="leaving" title="Discard unsaved changes?" action="Discard changes" cancel-label="Keep editing" :busy="false" error=""
        @cancel="leaving = undefined" @confirm="leave(leaving)">
        <p>You have unsaved changes to the {{ view === 'split' ? 'split' : view === 'details' ? 'transaction details' : 'classification' }}.</p>
      </ConfirmRemoval>
    </div>
  </dialog>
</template>

<style scoped>
.penny dialog.allocating { width: min(710px, 100% - 32px); }
</style>
