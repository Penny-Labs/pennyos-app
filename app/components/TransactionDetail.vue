<script setup lang="ts">
import Button from 'primevue/button'
import type { Classification, Transaction } from '~/utils/activity'

const props = defineProps<{ id: string }>()
const emit = defineEmits<{ close: [], saved: [] }>()
const book = useBook()
const dialog = ref<HTMLDialogElement>()
const transaction = ref<Transaction>()
const correction = ref<Classification>()
const busy = ref(false)
const error = ref('')
const path = 'transactions/' + props.id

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
          <small>{{ transaction.entry.date }} · {{ transaction.entry.currency }} · {{ transaction.corrected ? 'Your correction' : 'Source classification' }}</small>
        </p>
        <slot :transaction="transaction" />
        <form class="form" @submit.prevent="save()">
          <ClassificationFields v-model="correction" />
          <p class="muted">Your correction stays in place when the source updates.</p>
          <Button label="Save correction" type="submit" :disabled="busy" />
          <Button v-if="transaction.corrected" label="Restore latest source" class="secondary" :disabled="busy" @click="save(true)" />
        </form>
        <h3>Original values</h3>
        <div v-for="item in transaction.history" :key="item.revision" class="entry">
          <p>Revision {{ item.revision }} · {{ item.importId ? 'CSV' : 'Manual entry' }}</p>
          <small>{{ new Date(item.observedAt).toLocaleString() }} · {{ item.original.externalId }}</small>
          <p>{{ item.original.date }} · {{ item.original.description }} · {{ item.original.amount }} {{ item.original.currency }}</p>
          <p>{{ item.original.kind }} · {{ item.original.category || 'No category' }}</p>
          <small v-if="item.original.reference">Reference {{ item.original.reference }}</small>
          <small v-if="item.original.kind === 'sale'">Basis {{ item.original.basis || 'Unknown' }}</small>
          <WorkspaceLink v-if="item.importId" :to="book.link('imports', { job: item.importId })">View import</WorkspaceLink>
        </div>
      </template>
      <Button v-else-if="error" class="secondary" label="Retry" @click="load" />
      <p v-else role="status">Loading transaction…</p>
      <Button class="link" label="Close" :disabled="busy" @click="dialog?.close()" />
    </div>
  </dialog>
</template>
