<script setup lang="ts">
defineProps<{ title: string, busy: boolean, error?: string, submit: string, disabled?: boolean, danger?: boolean }>()
defineEmits<{ cancel: [], confirm: [] }>()
const dialog = ref<HTMLDialogElement>()
const heading = useId()
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog ref="dialog" :aria-labelledby="heading" @cancel="busy && $event.preventDefault()" @close="$emit('cancel')">
    <form class="form" @submit.prevent="!busy && !disabled && $emit('confirm')">
      <h2 :id="heading">{{ title }}</h2>
      <slot />
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <div class="actions">
        <button type="submit" :class="{ danger }" :disabled="busy || disabled">{{ busy ? 'Saving…' : submit }}</button>
        <button type="button" class="secondary" :disabled="busy" @click="dialog?.close()">Cancel</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.penny dialog { width: min(530px,100% - 32px); }
</style>
