<script setup lang="ts">
import Button from 'primevue/button'
import type { Classification, ImportRow } from '~/utils/activity'

const props = defineProps<{ row: ImportRow, accountId: string, importId: string, busy: boolean, error: string }>()
const emit = defineEmits<{ close: [], save: [value?: Classification], ruleSaved: [message: string] }>()
const dialog = ref<HTMLDialogElement>()
const creatingRule = ref(false)
const ruleMessage = ref('')
function ruleSaved(message: string, applied: boolean) {
  creatingRule.value = false
  if (applied) emit('ruleSaved', message)
  else ruleMessage.value = 'Rule saved. Save this row separately to update the preview.'
}
const value = ref<Classification>({ ...previewClass(props.row) })
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" aria-labelledby="edit-title" @close="$emit('close')" @cancel="busy && $event.preventDefault()">
    <form class="form" @submit.prevent="$emit('save', value)">
      <div class="row">
        <h2 id="edit-title">Categorize transaction</h2>
        <Button type="button" class="link" label="Cancel" :disabled="busy" @click="dialog?.close()" />
      </div>
      <div>
        <strong>{{ row.entry.description }}</strong>
        <small>{{ row.entry.date }} · {{ cash(row.entry.amount, row.entry.currency) }} {{ row.entry.currency }} · Line {{ row.line }}</small>
      </div>
      <div v-if="transferSuggestion(row.entry) && value.kind === 'unclassified'" class="notice">
        <p>Moving money between your accounts?</p>
        <Button type="button" class="link" label="Mark as transfer" @click="value.kind = 'transfer'" />
      </div>
      <ClassificationFields v-model="value" :account-id="accountId" :sale-only="!!row.entry.basis" />
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <small>Only this preview changes. Applying the import will keep your correction on later statements.</small>
      <p v-if="ruleMessage" role="status" class="notice">{{ ruleMessage }}</p>
      <Button type="submit" label="Save to preview" :disabled="busy" />
      <Button type="button" class="secondary" label="Create rule for similar transactions" :disabled="busy" @click="creatingRule = true" />
      <Button v-if="row.correction || row.rule" type="button" class="link" label="Restore file values" :disabled="busy" @click="$emit('save')" />
    </form>
    <RuleEditor
      v-if="creatingRule" :account-id="accountId" :import-id="importId" :entry="{ ...row.entry, ...value }" preview
      @close="creatingRule = false" @saved="ruleSaved"
    />
  </dialog>
</template>
