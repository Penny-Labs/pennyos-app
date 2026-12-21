<script setup lang="ts">
import Button from 'primevue/button'

defineProps<{ title: string, action: string, busy: boolean, error: string }>()
defineEmits<{ confirm: [], cancel: [] }>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" aria-labelledby="remove-title" @cancel="busy && $event.preventDefault()" @close="$emit('cancel')">
    <div class="stack">
      <h2 id="remove-title">{{ title }}</h2>
      <slot />
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <div class="actions">
        <Button autofocus label="Cancel" class="secondary" :disabled="busy" @click="dialog?.close()" />
        <Button class="danger" :label="busy ? 'Deleting…' : action" :disabled="busy" @click="$emit('confirm')" />
      </div>
    </div>
  </dialog>
</template>
