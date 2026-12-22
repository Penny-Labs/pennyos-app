<script setup lang="ts">
import Button from 'primevue/button'

const props = defineProps<{ title: string, action: string, cancelLabel?: string, busy: boolean, error: string }>()
const emit = defineEmits<{ confirm: [], cancel: [] }>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())

function cancel() {
  if (props.busy) return
  dialog.value?.close()
  emit('cancel')
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="remove-title" @cancel.prevent="cancel">
    <div class="stack">
      <h2 id="remove-title">{{ title }}</h2>
      <slot />
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <div class="actions">
        <Button autofocus :label="cancelLabel || 'Cancel'" class="secondary" :disabled="busy" @click="cancel" />
        <Button class="danger" :label="busy ? 'Saving…' : action" :disabled="busy" @click="$emit('confirm')" />
      </div>
    </div>
  </dialog>
</template>
