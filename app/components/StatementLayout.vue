<script setup lang="ts">
import Button from 'primevue/button'
import type { CSVFormat, SourceLine } from '~/utils/statement'

const props = defineProps<{ expanded: boolean, file: File, encoding: string }>()
defineEmits<{ read: [] }>()
const layout = defineModel<CSVFormat>({ required: true })
const separators = [
  { label: 'Comma', value: ',' }, { label: 'Semicolon', value: ';' },
  { label: 'Tab', value: '\t' }, { label: 'Pipe', value: '|' },
  { label: 'Space', value: ' ' },
]
const separator = ref(separators.some(item => item.value === layout.value.delimiter)
  ? layout.value.delimiter : layout.value.delimiter ? 'custom' : '')

const open = ref(props.expanded)
const edges = shallowRef<SourceLine[]>([])
const lineError = ref(false)

watch([open, () => layout.value.firstLine, () => layout.value.lastLine], ([visible, first, last], _, onCleanup) => {
  if (!visible) return
  const controller = new AbortController()
  edges.value = []
  lineError.value = false
  const timer = setTimeout(async () => {
    try {
      const lines = await sourceLines(props.file, props.encoding, first, last, controller.signal)
      if (!controller.signal.aborted) edges.value = lines
    }
    catch {
      if (!controller.signal.aborted) lineError.value = true
    }
  }, 120)
  onCleanup(() => {
    controller.abort()
    clearTimeout(timer)
  })
}, { immediate: true })
</script>

<template>
  <details :open="expanded" @toggle="open = ($event.target as HTMLDetailsElement).open">
    <summary>File layout</summary>
    <div class="stack">
      <div class="columns">
        <label>Separator
          <select v-model="separator" @change="layout.delimiter = separator === 'custom' ? '' : separator">
            <option value="">Detect automatically</option>
            <option v-for="item in separators" :key="item.value" :value="item.value">{{ item.label }}</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <label v-if="separator === 'custom'">Custom separator
          <input v-model="layout.delimiter" maxlength="1" required>
        </label>
        <label>Quote character
          <select v-model="layout.quote">
            <option value="&quot;">Double quote</option>
            <option value="'">Single quote</option>
            <option value="none">No quoting</option>
          </select>
        </label>
        <label>First line
          <input :value="layout.firstLine || ''" type="number" min="1" placeholder="Auto" @input="layout.firstLine = Number(($event.target as HTMLInputElement).value)">
        </label>
        <label>Last line
          <input :value="layout.lastLine || ''" type="number" min="1" placeholder="End of file" @input="layout.lastLine = Number(($event.target as HTMLInputElement).value)">
        </label>
        <label>First line contains
          <select v-model="layout.header">
            <option value="">Detect automatically</option>
            <option value="present">Column names</option>
            <option value="absent">A transaction</option>
          </select>
        </label>
      </div>
      <div>
        <h3>Source lines before filtering</h3>
        <p v-if="lineError" class="error">Choose the file again to see its source lines.</p>
        <small v-else-if="open && !edges.length" role="status">Reading source lines…</small>
        <div v-for="line in edges" :key="line.n" class="entry">
          <small>Line {{ line.n }}<template v-if="!line.included"> · Outside range</template></small>
          <code>{{ line.text }}</code>
        </div>
      </div>
      <p class="muted">Skip titles and totals by setting the line range. Reading the columns again replaces your field choices.</p>
      <Button type="button" class="secondary" label="Read columns again" :disabled="separator === 'custom' && !layout.delimiter" @click="$emit('read')" />
    </div>
  </details>
</template>

<style scoped>
code { white-space: pre-wrap; font-size: 13px; }
</style>
