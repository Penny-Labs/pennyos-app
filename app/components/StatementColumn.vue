<script setup lang="ts">
import type { CSVColumn } from '~/utils/statement'

const props = defineProps<{ label: string, columns: CSVColumn[], empty?: string }>()
const position = defineModel<number>({ required: true })

const selected = computed(() => props.columns[position.value - 1])
function option(column: CSVColumn, index: number) {
  const value = column.label || column.example || 'Empty'
  return (index + 1) + ' · ' + (value.length > 48 ? value.slice(0, 48) + '…' : value)
}
</script>

<template>
  <label>{{ label }}
    <select v-model="position" :aria-label="label">
      <option :value="0">{{ empty || 'Leave out' }}</option>
      <option v-for="(column, index) in columns" :key="index" :value="index + 1">
        {{ option(column, index) }}
      </option>
    </select>
    <small v-if="selected?.example && selected.label" class="example" :title="selected.example">{{ selected.example }}</small>
  </label>
</template>

<style scoped>
.example { font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
