<script setup lang="ts">
import Button from 'primevue/button'
import type { Account } from '~/utils/finance'
import type { ImportJob } from '~/utils/activity'
import type { CSVInspection, StatementData } from '~/utils/statement'

const props = defineProps<{ accounts: Account[] }>()
const book = useBook()
const route = useRoute()
const accountId = ref(String(route.query.target || props.accounts[0]?.id || ''))
const selected = computed(() => props.accounts.find(a => a.id === accountId.value))
const source = computed(() => selected.value?.sources.find(s => s.fields.includes('activity')))
const file = shallowRef<File>()
const encoding = ref('')
const review = ref(false)
const busy = ref(false)
const error = ref('')
const statement = shallowRef<{ file: File, data: StatementData, encoding: string, initial: CSVInspection }>()
const fileInput = ref<HTMLInputElement>()
const progress = ref<{ phase: string, percent: number }>()
let transfer: AbortController | undefined
let draft: string | undefined

function discard() {
  if (!draft) return
  // Abandoned drafts also expire if the browser goes offline during cleanup.
  void book.request(draft, undefined, 'DELETE').catch(() => {})
  draft = undefined
}

onBeforeUnmount(() => {
  transfer?.abort()
  discard()
})

async function preview() {
  if (busy.value || !file.value || !selected.value || !source.value) return
  const chosen = file.value
  const path = 'accounts/' + selected.value.id + '/imports'
  const sourceId = source.value.id
  const controller = new AbortController()
  transfer = controller
  busy.value = true
  error.value = ''
  try {
    const decoded = await readStatement(
      chosen, encoding.value, controller.signal,
      async (content, part, final, uploadId) => {
        const result = await book.request<{ uploadId: string }>(path + '/uploads', { content, part, final, uploadId, sourceId })
        draft = path + '/uploads/' + result.uploadId
        return result.uploadId
      },
      (phase, percent) => { progress.value = { phase, percent } },
    )
    controller.signal.throwIfAborted()
    progress.value = undefined
    transfer = undefined
    const body = { ...decoded.data, sourceId }
    const initial = await book.request<CSVInspection>(path + '/inspect', body)
    if (initial.standard && !review.value && decoded.encoding === 'utf-8') {
      const job = await book.request<ImportJob>(path, body, undefined, { limit: '1' })
      draft = undefined
      await book.go('imports', { job: job.id })
    }
    else {
      statement.value = { ...decoded, file: chosen, initial }
    }
  }
  catch (e) {
    discard()
    if (!controller.signal.aborted) error.value = e instanceof StatementError ? e.message : messageFor(e)
  }
  finally {
    busy.value = false
    progress.value = undefined
    transfer = undefined
  }
}

async function changeFile() {
  discard()
  statement.value = undefined
  await nextTick()
  fileInput.value?.focus()
}
</script>

<template>
  <StatementMapper
    v-if="statement && selected && source" v-bind="statement"
    :account="selected" :source="source" @change-file="changeFile" @saved="draft = undefined"
  />
  <div v-show="!statement" class="columns panels">
    <form v-if="accounts.length" class="panel form" @submit.prevent="preview">
      <h2>Import transactions</h2>
      <label>Destination account
        <select v-model="accountId" required :disabled="busy">
          <option v-for="account in accounts" :key="account.id" :value="account.id">{{ account.name }} · {{ account.currency }}</option>
        </select>
      </label>
      <template v-if="selected && source">
        <p>Activity source · {{ source.label }}<template v-if="source.reference !== selected.id"> · {{ source.reference }}</template></p>
        <WorkspaceLink :to="book.link('accounts', { record: selected.id })">Choose a different verified source</WorkspaceLink>
      </template>
      <label>CSV file
        <input
          ref="fileInput" type="file" accept=".csv,.tsv,.tab,.txt,.psv,text/csv,text/tab-separated-values,text/plain"
          required :disabled="busy" @change="file = ($event.target as HTMLInputElement).files?.[0]; error = ''"
        >
      </label>
      <details>
        <summary>File options</summary>
        <label>File encoding
          <select v-model="encoding" :disabled="busy">
            <option value="">Detect automatically</option>
            <option v-for="(title, code) in fileEncodings" :key="code" :value="code">{{ title }}</option>
          </select>
        </label>
        <label class="check"><input v-model="review" type="checkbox" :disabled="busy">Review columns even for the PennyOS template</label>
      </details>
      <p class="muted">Check the detected columns and amounts before applying. A preview leaves your account activity unchanged.</p>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <div v-if="progress" class="transfer">
        <div class="row">
          <span role="status">{{ progress.phase }} statement · {{ progress.percent }}%</span>
          <Button type="button" class="link" label="Cancel" @click="transfer?.abort()" />
        </div>
        <progress :aria-label="progress.phase + ' statement'" :value="progress.percent" max="100" />
      </div>
      <Button v-else type="submit" :label="busy ? 'Checking statement…' : 'Preview import'" :disabled="busy || !file || !source" />
    </form>
    <div v-else class="panel stack">
      <h2>Add an account first</h2>
      <p>Bank, card, loan and investment accounts can receive transactions.</p>
      <WorkspaceLink :to="book.link('accounts', { record: 'new' })">Create an account</WorkspaceLink>
    </div>
    <section class="panel stack">
      <h2>CSV format</h2>
      <p>Use your bank’s export with the original column names and order. You can also map a file without a header.</p>
      <p>Choose a date, a description and either a signed amount or separate columns for money in and out. We’ll suggest matches and use the account currency when it’s missing.</p>
      <p>Upload the whole statement. Large files are read in parts and reviewed as one import. For a file with several accounts, select one account at a time.</p>
      <template v-if="book.mode === 'fixture'">
        <a download href="/statement-example.csv">Download a sample bank export</a>
        <a download href="/checking-example.csv">Download sample USD transactions</a>
      </template>
    </section>
  </div>
</template>

<style scoped>
.transfer progress { display: block; width: 100%; height: 8px; accent-color: var(--green); }
</style>
