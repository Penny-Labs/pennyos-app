<script setup lang="ts">
import type { FinancialPlan, LabelUsage, SavePlan } from '~/utils/planning'
const props = defineProps<{ plan: FinancialPlan, usage: LabelUsage[], tags: boolean, busy: boolean, error: string, stale: boolean, save: SavePlan }>()
const emit = defineEmits<{ begin: [] }>()
const book = useBook()
const noun = props.tags ? 'tag' : 'category'
const term = ref('')
const page = ref(1)
const size = ref(25)
const dialog = ref<'add' | 'edit' | 'delete'>()
const original = ref('')
const name = ref('')
const parent = ref('')
const categories = computed(() => props.plan.categories)
const roots = computed(() => categories.value.filter(c => !c.parent))
const rows = computed(() => {
  const all = props.tags ? props.plan.tags.map(name => ({ name, parent: '' })) : categories.value
  const counts = new Map(props.usage.filter(item => item.kind === noun).map(item => [item.name.toLowerCase(), item]))
  return all.map((c) => {
    const use = counts.get(c.name.toLowerCase())
    const children = !props.tags && categories.value.some(child => child.parent === c.name)
    const allocated = !props.tags && props.plan.budgets.some(b => b.periods.some(p => p.allocations.some(a => a.category === c.name)))
    const reason = [
      use?.transactions && countLabel(use.transactions, 'transaction'),
      use?.rules && countLabel(use.rules, 'rule'), allocated && 'Budget allocation', children && 'Subcategories',
    ].filter(Boolean).join(' · ')
    return { ...c, reason, children, allocated, use }
  }).sort((a, b) => (a.parent || a.name).localeCompare(b.parent || b.name) || a.parent.localeCompare(b.parent) || a.name.localeCompare(b.name))
})
const suggestions = computed(() => {
  const existing = new Set(rows.value.map(r => r.name.toLowerCase()))
  return props.usage.filter(u => u.kind === noun && !existing.has(u.name.toLowerCase()))
})
const selected = computed(() => rows.value.find(row => row.name === original.value))
const duplicate = computed(() => rows.value.some(r => r.name.toLowerCase() === name.value.toLowerCase() && r.name !== original.value))
const matches = computed(() => rows.value.filter(r => (r.name + ' ' + r.parent).toLowerCase().includes(term.value.toLowerCase())))
const metrics = computed(() => [
  { label: 'Categories', value: String(categories.value.length) },
  { label: 'Top level', value: String(roots.value.length) },
  { label: 'Subcategories', value: String(categories.value.length - roots.value.length) },
  { label: 'Tags', value: String(props.plan.tags.length) },
])
watch(term, () => { page.value = 1 })

function open(action: 'add' | 'edit' | 'delete', label = '') {
  emit('begin')
  original.value = action === 'add' ? '' : label
  name.value = label
  parent.value = selected.value?.parent ?? ''
  dialog.value = action
}

async function apply() {
  const plan = structuredClone(props.plan)
  if (props.tags) {
    plan.tags = plan.tags.filter(t => t !== original.value)
    if (dialog.value !== 'delete') plan.tags.push(name.value)
  }
  else {
    plan.categories = plan.categories.filter(c => c.name !== original.value)
    if (dialog.value !== 'delete') plan.categories.push({ name: name.value, parent: parent.value })
  }
  if (await props.save(plan)) {
    dialog.value = undefined
    term.value = ''
  }
}
</script>

<template>
  <MetricRow :items="metrics" />
  <section class="panel stack">
    <div class="row">
      <h2>{{ tags ? 'Tags' : 'Categories' }}</h2>
      <button :disabled="busy || stale" @click="open('add')">New {{ noun }}</button>
    </div>
    <small>{{ tags ? 'Add several tags to one transaction to track a trip, project or reimbursement.' : 'Group related spending under a parent category. Each transaction has one category.' }}</small>
    <div v-if="rows.length" class="toolbar">
      <label>Search {{ tags ? 'tags' : 'categories' }}<input v-model.trim="term" type="search"></label>
    </div>
    <table v-if="matches.length" class="labels">
      <caption class="sr-only">Saved {{ tags ? 'tags' : 'categories' }}</caption>
      <thead><tr><th>Name</th><th>Used by</th><th class="number">Actions</th></tr></thead>
      <tbody>
        <tr v-for="row in matches.slice((page - 1) * size, page * size)" :key="row.name">
          <td>
            <WorkspaceLink v-if="row.use?.transactions" :to="book.link('transactions', { from: '0001-01-01', through: undefined, accounts: undefined, [tags ? 'tag' : 'category']: row.name })">{{ row.name }}</WorkspaceLink>
            <span v-else>{{ row.name }}</span>
            <small v-if="!tags">{{ row.parent ? 'Under ' + row.parent : 'Top level' }}</small>
          </td>
          <td>{{ row.reason || 'Unused' }}</td>
          <td class="number">
            <button v-if="!row.reason || (!tags && !row.children && !row.allocated && roots.some(r => r.name !== row.name))" class="link" :disabled="busy || stale" :aria-label="'Edit ' + row.name" @click="open('edit', row.name)">Edit</button>
            <button v-if="!row.reason" class="link danger" :disabled="busy || stale" :aria-label="'Delete ' + row.name" @click="open('delete', row.name)">Delete</button>
            <small v-else>In use</small>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else-if="term">No matching {{ tags ? 'tags' : 'categories' }}.</p>
    <p v-else>Create a {{ noun }} to reuse it in this view.</p>
    <PageControls v-model:page="page" v-model:size="size" :total="matches.length" :name="noun" />
    <small v-if="rows.some(r => r.reason)">Remove the listed dependencies before renaming or deleting a {{ noun }}.</small>
  </section>
  <section v-if="suggestions.length" class="panel stack">
    <h2>From transactions and rules</h2>
    <p>Save these names to make them available across the selected accounts.</p>
    <div class="actions">
      <button v-for="item in suggestions" :key="item.name" class="secondary" :disabled="busy || stale" @click="open('add', item.name)">Add {{ item.name }}</button>
    </div>
  </section>
  <EditDialog
    v-if="dialog" :title="(dialog === 'add' ? 'New ' : dialog === 'edit' ? 'Edit ' : 'Delete ') + noun"
    :submit="(dialog === 'delete' ? 'Delete ' : 'Save ') + noun" :busy="busy" :danger="dialog === 'delete'"
    :error="duplicate ? 'This name is already in use.' : error" :disabled="duplicate || stale"
    @cancel="dialog = undefined" @confirm="apply"
  >
    <p v-if="dialog === 'delete'">Delete {{ original }} from this view?</p>
    <template v-else>
      <label>Name<input v-model.trim="name" required maxlength="80" :readonly="!!selected?.reason"></label>
      <label v-if="!tags && !selected?.children">Parent category
        <select v-model="parent">
          <option value="">None · Top level</option>
          <option v-for="root in roots.filter(c => c.name !== original)" :key="root.name" :value="root.name">{{ root.name }}</option>
        </select>
      </label>
    </template>
  </EditDialog>
</template>
