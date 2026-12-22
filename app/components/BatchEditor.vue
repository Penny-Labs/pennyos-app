<script setup lang="ts">
import type { FlowRecord } from '~/utils/reports'

const props = defineProps<{ entries: FlowRecord[] }>()
const emit = defineEmits<{ close: [], saved: [message: string], reload: [] }>()
const book = useBook()
const kind = ref('')
const category = ref('')
const clearCategory = ref(false)
const tagAction = ref('')
const tags = ref('')
const flags = { reviewed: 'Reviewed', ignored: 'Ignore in reports', pending: 'Pending', taxDeductible: 'Tax deductible' }
const flag = reactive({ reviewed: '', ignored: '', pending: '', taxDeductible: '' })
const busy = ref(false)
const stale = ref(false)
const error = ref('')
const selected = props.entries
const page = ref(1)
const size = ref(25)
const rows = computed(() => selected.slice((page.value - 1) * size.value, page.value * size.value))
const accounts = [...new Set(selected.map(row => row.accountId))]
const split = selected.some(row => row.split)
const basis = selected.some(row => row.entry.basis !== null)
const unclassified = computed(() => kind.value === 'unclassified'
  || (!kind.value && selected.some(row => row.entry.kind === 'unclassified')))
const chosen = computed(() => tags.value.split(',').map(tag => tag.trim()).filter(Boolean))
const disabled = computed(() => stale.value || (tagAction.value && tagAction.value !== 'clear' && !chosen.value.length)
  || !(kind.value || category.value || clearCategory.value || tagAction.value || Object.values(flag).some(Boolean)))

// Keep each request below the JSON transport limit, even for a multi-year selection.
const groupSize = 10000
const saved = ref(0)
function close() {
  if (saved.value || stale.value) emit('reload')
  else emit('close')
}

async function submit() {
  if (busy.value || disabled.value) return
  busy.value = true
  error.value = ''
  const changes = {
    kind: kind.value || undefined,
    category: clearCategory.value ? '' : category.value || undefined,
    tagAction: tagAction.value === 'clear' ? 'replace' : tagAction.value || undefined,
    tags: tagAction.value === 'clear' ? [] : tagAction.value ? chosen.value : undefined,
    ...Object.fromEntries(Object.entries(flag).filter(([, v]) => v).map(([k, v]) => [k, v === 'yes'])),
  }
  try {
    while (saved.value < selected.length) {
      const entries = selected.slice(saved.value, saved.value + groupSize).map(({ id, reviewKey }) => ({ id, reviewKey }))
      await book.request('transactions/batch', { entries, changes })
      saved.value += entries.length
    }
    emit('saved', 'Updated ' + countLabel(saved.value, 'transaction') + '.')
  }
  catch (e) {
    stale.value = saved.value > 0 || !(e instanceof ApiError) || [404, 409].includes(e.status)
    if (e instanceof ApiError && [404, 409].includes(e.status)) {
      error.value = 'A selected transaction changed or is no longer available. Close this form to refresh and review your selection.'
    }
    else error.value = messageFor(e)
    if (saved.value) error.value = countLabel(saved.value, 'transaction') + ' already saved. ' + error.value
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <EditDialog
    :title="'Edit ' + countLabel(selected.length, 'transaction')" :busy="busy" :error="error"
    :disabled="disabled" :submit="'Update ' + countLabel(selected.length, 'transaction')" @cancel="close" @confirm="submit">
    <div>
      <p>{{ countLabel(accounts.length, 'account') }} · Only the fields you change will be updated.</p>
      <small v-if="selected.length > groupSize">Large selections save in groups of {{ groupSize.toLocaleString() }}. {{ saved.toLocaleString() }} saved so far.</small>
      <details>
        <summary>Review selection</summary>
        <div class="selected-rows">
          <div v-for="row in rows" :key="row.id">
            {{ row.entry.description }} · {{ cash(row.entry.amount, row.entry.currency) }} {{ row.entry.currency }}
            <small>{{ row.entry.date }} · {{ book.byId.value.get(row.accountId)?.name }} · {{ categoryLabel(row) }}</small>
          </div>
        </div>
        <PageControls v-if="selected.length > 25" v-model:page="page" v-model:size="size" name="Selection" :total="selected.length" />
      </details>
    </div>
    <fieldset :disabled="busy || stale" class="form">
      <small v-if="split">Your selection contains a split. Edit its parts separately or deselect it to change types and categories.</small>
      <template v-else>
        <label v-if="!basis">Classification
          <select v-model="kind">
            <option value="">Keep current types</option>
            <option v-for="(label, key) in actions" :key="key" :value="key">{{ label }}</option>
          </select>
        </label>
        <small v-else>To change classification, deselect sales with a cost basis.</small>
        <CategoryInput v-if="!clearCategory" v-model="category" :account-id="accounts[0]!" />
        <label class="check"><input v-model="clearCategory" type="checkbox"> Clear categories</label>
        <small v-if="!clearCategory && category && unclassified">Unclassified transactions stay outside income and spending until you choose a classification.</small>
      </template>
      <label>Tag changes
        <select v-model="tagAction">
          <option value="">Keep current tags</option>
          <option value="add">Add tags</option>
          <option value="remove">Remove tags</option>
          <option value="replace">Replace tags</option>
          <option value="clear">Clear all tags</option>
        </select>
      </label>
      <TagInput v-if="tagAction && tagAction !== 'clear'" v-model="tags" />
      <small v-if="tagAction || kind || category || clearCategory">Your classification and tag changes take precedence over rules on future imports.</small>
      <div class="fields">
        <label v-for="(label, key) in flags" :key="key">{{ label }}
          <select v-model="flag[key]" :aria-label="label">
            <option value="">No change</option><option value="yes">Yes</option><option value="no">No</option>
          </select>
        </label>
      </div>
      <small v-if="flag.ignored === 'yes' || flag.pending === 'yes'">Ignored or pending transactions stay in the ledger and are excluded from cash flow and budgets.</small>
    </fieldset>
  </EditDialog>
</template>

<style scoped>
fieldset { margin: 0; border: 0; padding: 0; min-width: 0; }
.selected-rows { max-height: 155px; overflow: auto; font-size: 14px; }
.selected-rows > div { padding-block: 6px; }
</style>
