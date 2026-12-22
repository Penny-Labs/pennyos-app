<script setup lang="ts">
import type { BudgetPeriod, Category, LabelUsage } from '~/utils/planning'

const props = defineProps<{ categories: Category[], usage: LabelUsage[], currency: string, busy: boolean, stale: boolean, error: string }>()
const period = defineModel<BudgetPeriod>({ required: true })
defineEmits<{ save: [], cancel: [] }>()
const totals = computed(() => allocationTotals(props.categories, period.value))
const format = (n: bigint) => cash(fromCents(n), props.currency)
const choice = ref('')
const amount = ref('')
const parents = computed(() => new Map(props.categories.map(c => [c.name, c.parent])))
const available = computed(() => {
  const used = new Set(period.value.allocations.map(a => a.category))
  const choices = [...props.categories.map(c => c.name), ...props.usage.filter(u => u.kind === 'category').map(u => u.name), ...commonCategories]
  const seen = new Set<string>()
  return choices.filter((name) => {
    const key = name.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    const parent = parents.value.get(name)
    return !used.has(name) && (!parent || used.has(parent))
  }).sort()
})
const ordered = computed(() => [...period.value.allocations].sort((a, b) => {
  const parent = (name: string) => parents.value.get(name) || name
  return parent(a.category).localeCompare(parent(b.category)) || Number(!!parents.value.get(a.category)) - Number(!!parents.value.get(b.category))
}))

function add() {
  if (!choice.value || amountInput(amount.value) === null) return
  period.value.allocations.push({ category: choice.value, amount: amount.value })
  choice.value = ''
  amount.value = ''
}
function remove(name: string) {
  period.value.allocations = period.value.allocations.filter(a => a.category !== name)
  choice.value = ''
}
</script>

<template>
  <section class="panel stack">
    <h2>Category allocations</h2>
    <div class="row">
      <span>Target <strong>{{ cash(period.target, currency) }}</strong></span>
      <span>Allocated <strong>{{ format(totals.allocated) }}</strong></span>
      <span>Remaining <strong :class="{ error: totals.remaining < 0n }">{{ format(totals.remaining) }}</strong></span>
    </div>
    <div v-for="a in ordered" :key="a.category" class="row entry" :class="{ child: parents.get(a.category) }">
      <div>
        <strong>{{ a.category }}</strong>
        <small v-if="parents.get(a.category)">Under {{ parents.get(a.category) }}</small>
        <small v-if="totals.used.has(a.category)">{{ format((amountInput(a.amount) ?? 0n) - totals.used.get(a.category)!) }} after subcategories</small>
      </div>
      <label><span class="sr-only">{{ a.category }} allocation</span><input v-model.trim="a.amount" inputmode="decimal"></label>
      <button v-if="!totals.used.has(a.category)" class="link danger" type="button" :aria-label="'Remove ' + a.category" @click="remove(a.category)">Remove</button>
    </div>
    <form v-if="available.length" class="toolbar" @submit.prevent="add">
      <label>Category
        <select v-model="choice" required>
          <option value="">Choose a category</option>
          <option v-for="name in available" :key="name" :value="name">{{ parents.get(name) ? parents.get(name) + ' / ' : '' }}{{ name }}</option>
        </select>
      </label>
      <label>Amount<input v-model.trim="amount" required inputmode="decimal" pattern="[0-9]{1,16}([.][0-9]{1,2})?" placeholder="0.00"></label>
      <button class="secondary" type="submit">Add allocation</button>
    </form>
    <small>Allocate a parent first to see its subcategories. Any unallocated amount covers everything else.</small>
    <p v-if="totals.warning || error" role="alert" class="error">{{ totals.warning || error }}</p>
    <div class="actions">
      <button :disabled="!!totals.warning || busy || stale || !!choice || !!amount" @click="$emit('save')">Save allocations</button>
      <button class="secondary" :disabled="busy" @click="$emit('cancel')">Cancel</button>
    </div>
    <small v-if="choice || amount">Add your pending allocation or clear the fields before saving.</small>
  </section>
</template>

<style scoped>
.child { padding-left: 20px; color: var(--muted); }
.row label { width: 124px; }
.toolbar label { flex: 1 1 145px; }
</style>
