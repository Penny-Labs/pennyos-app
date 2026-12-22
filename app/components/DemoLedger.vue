<script setup lang="ts">
import type { FlowRecord } from '~/utils/reports'

const props = defineProps<{ rows: FlowRecord[] }>()
const category = defineModel<string>('category', { required: true })
defineEmits<{ edit: [row: FlowRecord] }>()
const query = ref('')
const options = computed(() => [...new Set(props.rows.map(row => row.entry.category))].sort())
watch(options, (next) => { if (!next.includes(category.value)) category.value = '' })
const visible = computed(() => props.rows.filter(row => (!category.value || row.entry.category === category.value)
  && matchesQuery(row, query.value.trim().toLowerCase())))
</script>

<template>
  <section class="panel stack">
    <div class="toolbar">
      <label>Search transactions<input v-model="query" type="search" placeholder="Name or category"></label>
      <label>Category<select v-model="category">
        <option value="">All categories</option>
        <option v-for="name in options" :key="name">{{ name }}</option>
      </select></label>
      <button v-if="category || query" class="link" @click="category = ''; query = ''">Clear filters</button>
      <button v-if="visible.length" class="secondary" @click="downloadEntries(visible, () => 'Everyday checking', todayUTC())">Export CSV</button>
    </div>
    <p v-if="!visible.length" role="status">No transactions match. Clear a filter to see more.</p>
    <template v-else>
      <small>{{ countLabel(visible.length, 'transaction') }} · Choose a name to edit its category or exclude it from spending.</small>
      <div v-for="row in visible" :key="row.id" class="row entry">
        <div>
          <button class="link" @click="$emit('edit', row)">{{ row.entry.description }}</button>
          <small>{{ row.entry.date }} · {{ row.entry.category }}{{ row.details.ignored ? ' · Ignored' : '' }}</small>
        </div>
        <strong :class="{ positive: row.treatment === 'income' }">{{ cash(row.entry.amount) }}</strong>
      </div>
    </template>
  </section>
</template>

<style scoped>
.toolbar label { flex: 1 1 176px; }
.penny .entry .link { padding: 0; text-align: left; min-height: 34px; }
</style>
