<script setup lang="ts">
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Dialog from 'primevue/dialog'
import Textarea from 'primevue/textarea'

definePageMeta({ middleware: 'fixture-preview' })
useHead({ title: 'Component preview' })

interface Transaction {
  id: number
  date: string
  description: string
  amount: number
  note: string
}

const transactions = ref<Transaction[]>([
  { id: 1, date: '2026-12-03', description: 'Grocery market', amount: -34.82, note: '' },
  { id: 2, date: '2026-12-02', description: 'Pay deposit', amount: 1240.50, note: '' },
  { id: 3, date: '2026-12-01', description: 'Train fare', amount: -8.75, note: '' },
])
const amountFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const scenario = ref('populated')
const selected = ref<Transaction>()
const detailsOpen = ref(false)
const note = ref('')
const noteInvalid = ref(false)
const feedback = ref('')
let detailsTrigger: HTMLElement | null = null

function openDetails(transaction: Transaction, event: MouseEvent) {
  detailsTrigger = event.currentTarget as HTMLElement
  selected.value = transaction
  note.value = transaction.note
  noteInvalid.value = false
  feedback.value = ''
  detailsOpen.value = true
}

function saveNote() {
  if (!selected.value) return
  const newNote = note.value.trim()
  if (!newNote) {
    noteInvalid.value = true
    document.getElementById('transaction-note')?.focus()
    return
  }

  selected.value.note = newNote
  feedback.value = 'Sample note saved.'
  detailsOpen.value = false
}

function restoreFocus() {
  detailsTrigger?.focus()
  detailsTrigger = null
  selected.value = undefined
}
</script>

<template>
  <div>
    <h1>Component preview</h1>
    <p><strong>Sample data</strong> · Changes reset when you leave the preview.</p>
    <NuxtLink to="/personal-preview">Personal workspace preview</NuxtLink>

    <section aria-labelledby="sample-transactions">
      <div class="section-heading">
        <h2 id="sample-transactions">Sample transactions</h2>
        <div>
          <label for="preview-scenario">Example</label>
          <select id="preview-scenario" v-model="scenario" @change="feedback = ''">
            <option value="populated">With transactions</option>
            <option value="empty">Empty</option>
            <option value="unauthorized">Sign-in required</option>
            <option value="forbidden">Access denied</option>
          </select>
        </div>
      </div>

      <p v-if="scenario === 'unauthorized'" role="status">Sign in to view transactions. This is a sample response.</p>
      <p v-else-if="scenario === 'forbidden'" role="status">You don’t have access to these transactions. This is a sample response.</p>
      <div v-else class="table-region" role="region" aria-label="Transactions table" tabindex="0">
        <DataTable
          :value="scenario === 'empty' ? [] : transactions"
          data-key="id"
          :table-props="{ 'aria-label': 'Sample transactions' }"
          :pt="{ table: { class: 'transaction-table' } }"
        >
          <template #empty>No sample transactions to display.</template>
          <Column field="date" header="Date" header-class="transaction-date" body-class="transaction-date" />
          <Column field="description" header="Description">
            <template #body="{ data }">
              {{ data.description }}
              <span v-if="data.note" class="row-note">{{ data.note }}</span>
            </template>
          </Column>
          <Column field="amount" header="Amount" header-class="amount" body-class="amount">
            <template #body="{ data }">{{ amountFormat.format(data.amount) }}</template>
          </Column>
          <Column header="Actions" header-class="transaction-actions">
            <template #body="{ data }">
              <Button label="Details" :aria-label="'Details for ' + data.description" @click="openDetails(data, $event)" />
            </template>
          </Column>
        </DataTable>
      </div>
      <p role="status">{{ feedback }}</p>
    </section>

    <!-- The unstyled dialog has no transition. Finish initial focus before a keyboard user can move to Save. -->
    <Dialog
      v-model:visible="detailsOpen"
      modal
      :draggable="false"
      :header="selected?.description"
      :pt="{
        root: { class: 'preview-details-dialog' },
        mask: { class: 'preview-details-mask' },
        header: { class: 'preview-details-header' },
        transition: { css: false },
      }"
      @after-hide="restoreFocus"
    >
      <form class="details-form" novalidate @submit.prevent="saveNote">
        <label for="transaction-note">Note (required)</label>
        <Textarea
          id="transaction-note"
          v-model="note"
          rows="3"
          required
          autofocus
          :invalid="noteInvalid"
          :aria-invalid="noteInvalid || undefined"
          :aria-describedby="noteInvalid ? 'transaction-note-error' : undefined"
        />
        <p v-if="noteInvalid" id="transaction-note-error" role="alert">Enter a note.</p>
        <div class="details-actions">
          <Button label="Save note" type="submit" />
          <Button label="Cancel" type="button" @click="detailsOpen = false" />
        </div>
      </form>
    </Dialog>
  </div>
</template>

<style scoped>
.section-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  margin-block: 1.5rem 0.5rem;
}

.section-heading label {
  margin-inline-end: 0.5rem;
}

.table-region {
  overflow-x: auto;
  max-width: 100%;
}

.table-region :deep(.transaction-table) {
  width: 100%;
  min-width: 20rem;
  border-collapse: collapse;
}

.table-region :deep(th),
.table-region :deep(td) {
  padding: 0.375rem 0.5rem;
  border-bottom: 1px solid #ddd;
  text-align: left;
}

@media (max-width: 30rem) {
  .table-region :deep(.transaction-table) {
    min-width: 21.5rem;
    table-layout: fixed;
    font-size: 0.875rem;
  }

  .table-region :deep(th.transaction-date) {
    width: 6rem;
  }

  .table-region :deep(th.amount) {
    width: 5.5rem;
  }

  .table-region :deep(th.transaction-actions) {
    width: 4.5rem;
  }

  .table-region :deep(th),
  .table-region :deep(td) {
    padding-inline: 0.25rem;
  }
}

.table-region :deep(.transaction-date),
.table-region :deep(.amount) {
  white-space: nowrap;
}

.table-region :deep(.amount) {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.row-note {
  display: block;
  overflow-wrap: anywhere;
}

:global(.preview-details-mask) {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgb(0 0 0 / 40%);
}

:global(.preview-details-dialog) {
  width: min(26rem, 100% - 2rem);
  max-height: calc(100% - 2rem);
  overflow: auto;
  padding: 1rem;
  background: #fff;
}

:global(.preview-details-header),
.details-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

:global(.preview-details-header) {
  justify-content: space-between;
  font-weight: 650;
}

.details-form {
  display: grid;
  gap: 0.5rem;
  margin-top: 1rem;
}

.details-form textarea {
  width: 100%;
}

.details-form p {
  margin: 0;
}
</style>
