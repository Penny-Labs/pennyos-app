<script setup lang="ts">
import Button from 'primevue/button'
import type { Transaction, TransactionDetails } from '~/utils/activity'

const props = defineProps<{ transaction: Transaction }>()
const emit = defineEmits<{ saved: [], busy: [busy: boolean], reload: [] }>()
const book = useBook()
const { entry, details, sourceValues, revision, detailVersion, id } = props.transaction
const source = sourceValues ?? entry
const draft = ref<TransactionDetails>({ ...details, description: entry.description, date: entry.date, amount: entry.amount })
const defaultName = props.transaction.rule?.rename || source.description
const ignored = computed({
  get: () => draft.value.ignored ?? props.transaction.rule?.ignore ?? false,
  set: (value: boolean) => { draft.value.ignored = value },
})
const suggested = props.transaction.rule?.tags?.join(', ') ?? ''
const tags = ref(transactionTags(props.transaction).join(', '))
const followRules = ref(details.tags === undefined)
const snapshot = () => JSON.stringify([
  { channel: '', notes: '', reviewed: false, pending: false, taxDeductible: false, ...draft.value },
  tags.value, followRules.value,
])
const initial = snapshot()
defineExpose({ dirty: computed(() => snapshot() !== initial) })

function useSuggested() {
  followRules.value = true
  tags.value = suggested
}
const busy = ref(false)
const conflict = ref(false)
const error = ref('')

function restore() {
  Object.assign(draft.value, { description: source.description, amount: props.transaction.split ? entry.amount : source.amount, date: source.date })
}

async function submit() {
  if (busy.value || conflict.value) return
  busy.value = true
  emit('busy', true)
  error.value = ''
  const chosen = tags.value.split(',').map(t => t.trim()).filter(Boolean)
  const updates = { ...draft.value, tags: followRules.value ? undefined : chosen }
  if (updates.description === defaultName) updates.description = undefined
  for (const key of ['date', 'amount'] as const) {
    if (updates[key] === source[key]) updates[key] = undefined
  }
  if (props.transaction.split) updates.amount = details.amount
  try {
    await book.request('transactions/' + id + '/details', { revision, detailVersion, details: updates }, 'PUT')
    emit('saved')
  }
  catch (e) {
    conflict.value = e instanceof ApiError && e.code === 'transaction_changed'
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
    emit('busy', false)
  }
}
</script>

<template>
  <form class="form" @submit.prevent="submit">
    <label>Display name<input v-model.trim="draft.description" required maxlength="240"></label>
    <div class="fields">
      <label>Posted date<input v-model="draft.date" required type="date" :max="todayUTC()"></label>
      <label>Amount ({{ entry.currency }})<input v-model.trim="draft.amount" :disabled="!!transaction.split" required inputmode="decimal" pattern="-?[0-9]{1,16}([.][0-9]{1,2})?"></label>
    </div>
    <small v-if="transaction.split">Remove the split to change the amount.</small>
    <div v-if="draft.description !== source.description || draft.date !== source.date || (!transaction.split && draft.amount !== source.amount)" class="notice">
      <small>Source · {{ source.description }} · {{ source.date }} · {{ cash(source.amount, entry.currency) }}</small>
      <Button type="button" class="link" label="Use source values" @click="restore" />
      <small>Personal edits override future statement updates. They can affect reports.</small>
    </div>
    <small v-if="transaction.rule?.rename">
      Rule name · {{ defaultName }}
      <button v-if="draft.description !== defaultName" type="button" class="link" @click="draft.description = defaultName">Use rule name</button>
    </small>
    <label>Payment channel<input v-model.trim="draft.channel" maxlength="80" placeholder="Card, cash, online…"></label>
    <TagInput v-model="tags" @update:model-value="followRules = false" />
    <small v-if="!followRules">Your tags override rules. <button type="button" class="link" @click="useSuggested">Use rule tags{{ suggested ? ' · ' + suggested : '' }}</button></small>
    <label>Notes<textarea v-model="draft.notes" rows="3" maxlength="2000" /></label>
    <div>
      <label class="check"><input v-model="draft.reviewed" type="checkbox"> Reviewed</label>
      <label class="check"><input v-model="draft.taxDeductible" type="checkbox"> Tax deductible</label>
      <label class="check"><input v-model="draft.pending" type="checkbox"> Pending</label>
      <label class="check"><input v-model="ignored" type="checkbox"> Ignore in reports</label>
      <small v-if="transaction.rule?.ignore && draft.ignored === undefined">Ignored by rule</small>
      <small v-else-if="draft.ignored !== undefined">Your choice overrides rules. <button type="button" class="link" @click="draft.ignored = undefined">Follow reporting rules</button></small>
      <small v-if="draft.pending || ignored">This entry stays in Transactions and is excluded from cash flow and budgets.</small>
    </div>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <Button v-if="conflict" type="button" label="Load latest transaction" @click="emit('reload')" />
    <Button v-else type="submit" :disabled="busy" label="Save details" />
  </form>
</template>
