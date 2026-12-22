<script setup lang="ts">
import Button from 'primevue/button'
import type { Rule } from '~/utils/rules'

const props = defineProps<{ accountId: string, importId: string, preview: boolean, disabled: boolean }>()
defineEmits<{ saved: [message: string] }>()
const book = useBook()
const rules = shallowRef<Rule[]>([])
const selected = ref<Rule>()
const open = ref(false)
const error = ref('')

async function load() {
  error.value = ''
  try {
    const list = await book.request<Rule[]>('rules')
    rules.value = list.filter(rule => rule.accountId === props.accountId && rule.definition.source !== 'manual')
  }
  catch (e) {
    error.value = messageFor(e)
  }
}

function choose(menu: HTMLSelectElement) {
  selected.value = rules.value.find(rule => rule.id === menu.value)
  menu.value = ''
  open.value = true
}

onMounted(load)
</script>

<template>
  <Button class="secondary" label="Create rule" :disabled="disabled" @click="selected = undefined; open = true" />
  <label v-if="rules.length" class="saved-rules">
    <span class="sr-only">Review a saved rule</span>
    <select :disabled="disabled" @change="choose($event.target as HTMLSelectElement)">
      <option value="" disabled selected>Review a saved rule</option>
      <option v-for="rule in rules" :key="rule.id" :value="rule.id">{{ rule.definition.name }}{{ rule.definition.draft ? ' (draft)' : rule.definition.enabled ? '' : ' (paused)' }}</option>
    </select>
  </label>
  <template v-if="error">
    <small class="error" role="alert">{{ error }}</small>
    <Button class="link" label="Reload saved rules" @click="load" />
  </template>
  <RuleEditor
    v-if="open" :rule="selected" :account-id="accountId" :import-id="importId" :preview="preview"
    @close="open = false" @saved="$emit('saved', $event)"
  />
</template>

<style scoped>
.saved-rules { max-width: min(100%, 260px); }
.penny .saved-rules select { font-size: 14px; min-height: 38px; }
@media(max-width: 780px) {
  .penny .saved-rules select { min-height: 44px; font-size: 16px; }
}
</style>
