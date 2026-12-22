<script setup lang="ts">
import Button from 'primevue/button'
import type { Rule } from '~/utils/rules'

const book = useBook()
const accounts = book.accounts.value.filter(a => a.capabilities.activity)
const rules = shallowRef<Rule[]>([])
const account = (rule: Rule) => book.byId.value.get(rule.accountId)!
const accountId = ref('')
const scoped = computed(() => rules.value.filter(r => !accountId.value || r.accountId === accountId.value))
const statuses = ['All', 'Active', 'Paused', 'Draft']
const filter = ref('All')
const state = (r: Rule) => r.definition.draft ? 'Draft' : r.definition.enabled ? 'Active' : 'Paused'
const visible = computed(() => scoped.value.filter(r => filter.value === 'All' || state(r) === filter.value))
const editing = ref<Rule>()
const open = ref(false)
const removing = ref<Rule>()
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const status = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    rules.value = await book.request<Rule[]>('rules')
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    loading.value = false
  }
}

function edit(rule?: Rule) {
  status.value = ''
  editing.value = rule
  open.value = true
}

async function saved(message: string) {
  open.value = false
  removing.value = undefined
  status.value = message
  filter.value = 'All'
  await load()
}

async function change(rule: Rule, remove = false) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  status.value = ''
  try {
    const path = 'rules/' + rule.id
    if (remove) {
      await book.request(path, undefined, 'DELETE', { version: String(rule.version) })
      await saved('Rule deleted. Existing classifications were kept.')
    }
    else {
      const definition = { ...rule.definition, draft: false, enabled: !rule.definition.enabled }
      await book.request(path, { accountId: rule.accountId, definition, version: rule.version }, 'PUT')
      await saved(rule.definition.name + (definition.enabled ? ' is active.' : ' is paused.'))
    }
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="panel stack" aria-labelledby="automation-title">
    <div class="row">
      <h2 id="automation-title">Automatic categorization</h2>
      <Button v-if="accounts.length" label="Create rule" :disabled="busy || loading" @click="edit()" />
    </div>
    <p v-if="status" role="status" class="notice">{{ status }}</p>
    <div v-if="error && !removing" class="actions">
      <p role="alert" class="error">{{ error }}</p>
      <Button class="link" label="Reload rules" @click="load" />
    </div>
    <p v-if="loading" role="status">Loading rules…</p>
    <template v-else-if="!accounts.length">
      <p>Add a bank, card, loan or investment account to categorize its transactions.</p>
      <WorkspaceLink :to="book.link('accounts', { record: 'new' })">Add an account</WorkspaceLink>
    </template>
    <template v-else-if="!error || rules.length">
      <p v-if="!rules.length">Create a rule for a recurring transaction. For example, match your grocery store’s name on purchases and set the category to Groceries.</p>
      <template v-else>
        <small>Rules run in the order shown. The first active match stops processing unless you allow later rules to add tags or fill blank actions.</small>
        <div class="actions switch-view rule-filters" aria-label="Filter rules">
          <button v-for="item in statuses" :key="item" type="button" class="secondary" :aria-pressed="filter === item" @click="filter = item">
            {{ item }} · {{ item === 'All' ? scoped.length : scoped.filter(r => state(r) === item).length }}
          </button>
        </div>
        <div v-if="accounts.length > 1" class="toolbar">
          <label>Filter by account
            <select v-model="accountId">
              <option value="">All accounts</option>
              <option v-for="item in accounts" :key="item.id" :value="item.id">{{ accountLabel(item) }}</option>
            </select>
          </label>
        </div>
        <p v-if="!visible.length">No rules match these filters.</p>
        <div v-for="item in visible" :key="item.id" class="rule-line entry">
          <div>
            <strong>{{ item.definition.name }}</strong>
            <AccountCaption :account-id="item.accountId"> · {{ ruleSources[item.definition.source] }} · Priority {{ item.definition.priority }}</AccountCaption>
            <small :class="{ positive: item.definition.enabled }">{{ state(item) }} · {{ item.definition.continue ? 'Continue' : 'Stop on match' }}</small>
            <small v-if="item.updatedAt">Updated {{ new Date(item.updatedAt).toLocaleDateString() }}</small>
          </div>
          <div>
            <template v-if="item.definition.conditions">{{ groupLabel(item.definition.conditions) }}</template>
            <template v-else-if="item.definition.match !== 'group'">{{ matchNames[item.definition.match] }} “{{ item.definition.pattern }}”{{ item.definition.caseSensitive ? ' (case sensitive)' : '' }}</template>
            <small>
              {{ item.definition.direction === 'any' ? 'Both directions' : directions[item.definition.direction] }}
              <template v-if="item.definition.minimum"> · Min {{ cash(item.definition.minimum, account(item).currency) }}</template>
              <template v-if="item.definition.maximum"> · Max {{ cash(item.definition.maximum, account(item).currency) }}</template>
            </small>
            <small v-if="item.definition.kind || item.definition.category">Set {{ [item.definition.kind && actions[item.definition.kind], item.definition.category].filter(Boolean).join(' · ') }}</small>
            <small v-if="item.definition.rename">Rename to {{ item.definition.rename }}</small>
            <small v-if="item.definition.ignore">Ignore in reports</small>
            <small v-if="item.definition.tags?.length">Tags · {{ item.definition.tags.join(', ') }}</small>
          </div>
          <div class="actions">
            <Button class="secondary" label="Edit or test" :disabled="busy" @click="edit(item)" />
            <Button class="link" :label="item.definition.draft ? 'Activate' : item.definition.enabled ? 'Pause' : 'Resume'" :disabled="busy" @click="change(item)" />
            <Button class="link danger" label="Delete" :disabled="busy" @click="error = ''; removing = item" />
          </div>
        </div>
      </template>
    </template>
  </section>
  <RuleEditor v-if="open" :rule="editing" :account-id="accountId || undefined" @close="open = false" @saved="saved" />
  <ConfirmRemoval
    v-if="removing" :title="'Delete ' + removing.definition.name + '?'" action="Delete rule" :error="error"
    :busy="busy" @cancel="removing = undefined; error = ''" @confirm="change(removing, true)"
  >
    <p>This stops future matches for {{ book.accountName(removing.accountId) }}. Saved previews and existing transactions keep their rule results.</p>
  </ConfirmRemoval>
</template>

<style scoped>
.rule-line { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) minmax(160px, auto); align-items: center; gap: 16px; }
@media (max-width: 550px) {
  .penny .rule-filters { display: grid; grid-template-columns: repeat(2, 1fr); width: 100%; }
}
@media (max-width: 900px) {
  .rule-line { grid-template-columns: minmax(0, 1fr); gap: 8px; }
}
</style>
