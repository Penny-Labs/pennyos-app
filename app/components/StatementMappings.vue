<script setup lang="ts">
import type { CSVFormat, CSVInspection, CSVMapping, StatementData } from '~/utils/statement'

type Mapping = { name: string, columnKey: string, mapping: CSVMapping }
type Choices = { version: number, items: Mapping[] }
type Change = 'save' | 'replace' | 'remove'
const props = defineProps<{
  path: string, body: StatementData & { sourceId: string }, inspection: CSVInspection, layout: CSVFormat,
  mapping: CSVMapping, ready: boolean, layoutChanged: boolean, busy: boolean,
}>()
const emit = defineEmits<{ use: [mapping: CSVMapping], busy: [value: boolean] }>()
const book = useBook()
const saved = shallowRef<Choices>()
const loading = ref(false)
const name = ref('')
const message = ref('')
const error = ref('')
const stale = ref(false)
const confirm = ref<{ change: Change, name: string }>()
const matches = computed(() => !props.layoutChanged && saved.value?.items.filter(matchesHeader).length || 0)
const duplicate = computed(() => saved.value?.items.some(item => item.name.toLowerCase() === name.value.toLowerCase()))
const path = props.path + '/mappings'
const params = { sourceId: props.body.sourceId }

function matchesHeader(item: Mapping) {
  return item.columnKey === props.inspection.columnKey
}

async function load() {
  loading.value = true
  error.value = message.value = ''
  confirm.value = undefined
  try {
    saved.value = await book.request<Choices>(path, undefined, undefined, params)
    stale.value = false
  }
  catch (e) { error.value = messageFor(e) }
  finally { loading.value = false }
}

function use(item: Mapping) {
  if (!matchesHeader(item) || props.layoutChanged) return
  emit('use', structuredClone(item.mapping))
  message.value = item.name + ' loaded. Check the new transaction sample before saving a preview.'
}

async function update(action: Change, label: string) {
  if (!saved.value || props.busy || stale.value || (action !== 'remove' && !props.ready)) return
  emit('busy', true)
  message.value = error.value = ''
  try {
    const statement = action === 'remove' ? undefined : { ...props.body, format: props.layout, mapping: props.mapping }
    saved.value = await book.request<Choices>(path, { action, name: label, statement, version: saved.value.version }, undefined, params)
    name.value = ''
    message.value = action === 'remove' ? 'Mapping deleted.' : 'Mapping saved. No transactions were added.'
  }
  catch (e) {
    stale.value = e instanceof ApiError && e.status === 409
    error.value = messageFor(e)
  }
  finally {
    confirm.value = undefined
    emit('busy', false)
  }
}

watch(() => [props.inspection, props.layoutChanged], () => { confirm.value = undefined })
onMounted(load)
</script>

<template>
  <details class="panel saved">
    <summary>Saved column mappings{{ matches ? ' · ' + matches + (matches === 1 ? ' match' : ' matches') : '' }}</summary>
    <div class="stack">
      <small>Saved for this account and source in the current view. Each file keeps its own layout, line range and account selection.</small>
      <p v-if="loading" role="status">Reading saved mappings…</p>
      <div v-else-if="error" class="row"><p role="alert" class="error">{{ error }}</p><button class="link" :disabled="busy" @click="load">Reload mappings</button></div>
      <p v-if="message" role="status">{{ message }}</p>
      <template v-if="saved && !stale && !loading">
        <p v-if="layout.header === 'absent' && matches" class="notice">No header to compare. Only the column count matches. Verify the order and amount signs before saving.</p>
        <div v-for="item in saved.items" :key="item.name" class="row entry">
          <div>
            <strong>{{ item.name }}</strong>
            <small v-if="!layoutChanged && !matchesHeader(item)">Different columns. Check the layout and column order.</small>
          </div>
          <div v-if="confirm?.name === item.name" class="actions">
            <span>{{ confirm.change === 'remove' ? 'Delete this mapping?' : 'Replace with the current choices?' }}</span>
            <button class="secondary" :disabled="busy || (confirm.change === 'replace' && !ready)" @click="update(confirm.change, item.name)">{{ confirm.change === 'remove' ? 'Confirm deletion' : 'Confirm replacement' }}</button>
            <button class="link" :disabled="busy" @click="confirm = undefined">Cancel</button>
          </div>
          <div v-else class="actions">
            <button v-if="!layoutChanged && matchesHeader(item)" class="secondary" :disabled="busy" @click="use(item)">Use {{ item.name }}</button>
            <button v-if="ready" class="link" @click="confirm = { change: 'replace', name: item.name }">Replace mapping</button>
            <button class="link danger" :disabled="busy" @click="confirm = { change: 'remove', name: item.name }">Delete mapping</button>
          </div>
        </div>
        <form v-if="ready" class="toolbar" @submit.prevent="update('save', name)">
          <label>Mapping name<input v-model.trim="name" required maxlength="80" placeholder="Monthly export"></label>
          <button type="submit" class="secondary" :disabled="!name || duplicate">Save mapping</button>
          <small v-if="duplicate">Choose a new name or replace the saved mapping.</small>
        </form>
        <small v-else-if="!busy">Resolve the mapping issues to save these column choices.</small>
      </template>
    </div>
  </details>
</template>

<style scoped>
.saved > .stack { margin-top: 12px; }
.penny .saved .toolbar label { min-width: 0; }
</style>
