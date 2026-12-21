<script setup lang="ts">
import Button from 'primevue/button'
import type { Classification, Transaction } from '~/utils/activity'

const props = defineProps<{ id: string, importId?: string }>()
const emit = defineEmits<{ close: [], saved: [message?: string] }>()
const book = useBook()
const dialog = ref<HTMLDialogElement>()
const transaction = ref<Transaction>()
const correction = ref<Classification>()
const busy = ref(false)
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
  error.value = ''
  try {
    transaction.value = await book.request<Transaction>(path)
    const { kind, category, reference } = transaction.value.entry
    correction.value = { kind, category, reference }
  }
  catch (e) {
    error.value = messageFor(e)
  }
}

async function save(reset = false) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await book.request(path + '/classification', reset ? { reset: true } : { correction: correction.value }, 'PUT')
    emit('saved')
    dialog.value?.close()
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}

onMounted(() => {
  dialog.value?.showModal()
  void load()
})
</script>

<template>
  <dialog ref="dialog" aria-labelledby="transaction-title" @close="$emit('close')" @cancel="busy && $event.preventDefault()">
    <div class="stack">
      <h2 id="transaction-title">Transaction details</h2>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <template v-if="transaction && correction">
        <p>
          <strong>{{ transaction.entry.description }} · {{ cash(transaction.entry.amount, transaction.entry.currency) }}</strong>
          <small>{{ transaction.entry.date }} · {{ transaction.entry.currency }} · {{ transaction.corrected ? 'Your correction' : transaction.rule ? 'Rule · ' + transaction.rule.name : 'Source classification' }}</small>
        </p>
        <slot :transaction="transaction" />
        <form class="form" @submit.prevent="save()">
          <Button
            v-if="transferSuggestion(transaction.entry) && correction.kind === 'unclassified'"
            type="button" class="link" label="Mark as transfer" @click="correction.kind = 'transfer'"
          />
          <ClassificationFields v-model="correction" :account-id="transaction.accountId" :sale-only="!!transaction.entry.basis" />
          <p class="muted">Your correction stays in place when the source updates.</p>
          <p v-if="ruleMessage" role="status" class="notice">{{ ruleMessage }}</p>
          <Button label="Save correction" type="submit" :disabled="busy" />
          <Button
            v-if="!importId || transaction.importId === importId"
            type="button" label="Create rule" class="secondary" :disabled="busy" @click="creatingRule = true"
          />
          <small v-else>This import didn’t write the latest revision. Use Transaction rules to review the account’s full history.</small>
          <Button v-if="transaction.corrected || transaction.rule" label="Restore latest source" class="secondary" :disabled="busy" @click="save(true)" />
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
      <Button class="link" label="Close" :disabled="busy" @click="dialog?.close()" />
    </div>
  </dialog>
</template>
