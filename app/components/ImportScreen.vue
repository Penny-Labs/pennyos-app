<script setup lang="ts">
import Button from 'primevue/button'
import type { ImportJob } from '~/utils/activity'

const book = useBook()
const route = useRoute()
const accounts = computed(() => book.accounts.value.filter(a => a.capabilities.activity))
const accountId = ref(String(route.query.target || accounts.value[0]?.id || ''))
const selected = computed(() => accounts.value.find(a => a.id === accountId.value))
const source = computed(() => selected.value?.sources.find(s => s.fields.includes('activity')))
const file = ref<File>()
const jobs = ref<ImportJob[]>([])
const current = ref<ImportJob>()
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const uncertain = ref(false)
const offset = ref(0)
const jobId = String(route.query.job || '')
const statuses = { preview: 'Preview', applied: 'Applied', invalid: 'Needs correction', stale: 'Preview out of date' }
const limit = 20
const target = computed(() => accounts.value.find(a => a.id === current.value?.accountId))
const orderedRows = computed(() => (current.value?.rows || []).slice().sort((a, b) => Number(!!b.error) - Number(!!a.error)))
const rows = computed(() => orderedRows.value.slice(offset.value, offset.value + limit))

async function load() {
  loading.value = true
  error.value = ''
  try {
    jobs.value = await book.request<ImportJob[]>('imports')
    if (jobId) current.value = await book.request<ImportJob>('imports/' + encodeURIComponent(jobId))
    uncertain.value = false
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    loading.value = false
  }
}

async function preview() {
  if (busy.value || !file.value || !selected.value || !source.value) return
  if (file.value.size > 524288 || !file.value.name.toLowerCase().endsWith('.csv')) {
    error.value = 'Choose a CSV of at most 512 KiB.'
    return
  }
  const id = selected.value.id
  const sourceId = source.value.id
  busy.value = true
  error.value = ''
  try {
    const csv = new TextDecoder('utf-8', { fatal: true }).decode(await file.value.arrayBuffer())
    const job = await book.request<ImportJob>('accounts/' + id + '/imports', { csv, sourceId })
    await book.go('imports', { job: job.id })
  }
  catch (e) {
    error.value = e instanceof TypeError && e.message.includes('decode')
      ? 'Save the file as UTF-8 CSV and try again.' : messageFor(e)
  }
  finally {
    busy.value = false
  }
}

async function apply() {
  if (busy.value || current.value?.status !== 'preview') return
  busy.value = true
  error.value = ''
  try {
    current.value = await book.request<ImportJob>('imports/' + current.value.id + '/apply', {})
    jobs.value = jobs.value.map(job => job.id === current.value?.id ? current.value : job)
    offset.value = 0
  }
  catch (e) {
    uncertain.value = true
    error.value = messageFor(e) + ' Check the saved status before retrying.'
  }
  finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <p v-if="loading" role="status">Checking saved imports…</p>
  <div v-else class="stack">
    <div v-if="error" class="notice">
      <p role="alert" class="error">{{ error }}</p>
      <Button class="link" label="Check saved status" @click="load" />
    </div>
    <section v-if="current && target" class="panel stack" aria-label="Import details">
      <div class="row">
        <h2>{{ statuses[current.status] }} · {{ target.name }}</h2>
        <WorkspaceLink :to="book.link('imports', { target: target.id })">Preview another file</WorkspaceLink>
      </div>
      <p>{{ sourceName(target, current.sourceId) }} · {{ target.currency }} · {{ new Date(current.createdAt).toLocaleString() }}</p>
      <p role="status">
        {{ current.counts.processed }} of {{ current.counts.total }} processed ·
        {{ current.counts.insert }} new · {{ current.counts.update }} updated ·
        {{ current.counts.duplicates }} {{ current.counts.duplicates === 1 ? 'duplicate' : 'duplicates' }} · {{ current.counts.failed }} failed ·
        {{ current.counts.preserved }} {{ current.counts.preserved === 1 ? 'correction' : 'corrections' }} preserved
      </p>
      <p v-if="current.status === 'invalid'" class="notice">Nothing applied. Fix the listed errors and preview the corrected file.</p>
      <p v-else-if="current.status === 'stale'" class="notice">The records or source changed. Preview this file again before applying.</p>
      <template v-else-if="current.status === 'preview' && !uncertain">
        <p>Nothing applied yet. Review new rows and changes. User corrections will be kept.</p>
        <Button label="Apply import" :disabled="busy" @click="apply" />
      </template>
      <WorkspaceLink v-if="current.status === 'applied'" :to="book.link('accounts', { record: target.id })">View account activity</WorkspaceLink>
      <p v-if="busy" role="status">Applying the file in one transaction…</p>
      <table>
        <caption class="sr-only">Import decisions, errors first</caption>
        <thead><tr><th class="line-col">Line</th><th>Activity</th><th>Decision</th></tr></thead>
        <tbody>
          <tr v-for="row in rows" :key="row.line">
            <td>{{ row.line }}</td>
            <td>
              <template v-if="row.error">
                {{ originalValues(row.original) || 'File validation' }}
              </template>
              <template v-else>
                {{ row.entry.description }}
                <small>{{ row.entry.date }} · {{ cash(row.entry.amount, row.entry.currency) }} {{ row.entry.currency }}</small>
                <small>{{ actions[row.entry.kind] }}<template v-if="row.entry.category"> · {{ row.entry.category }}</template></small>
                <small v-if="row.entry.reference">Reference {{ row.entry.reference }}</small>
                <small v-if="row.entry.basis">Basis {{ cash(row.entry.basis, row.entry.currency) }}</small>
                <details>
                  <summary>Source values</summary>
                  <small>{{ originalValues(row.original) }}</small>
                  <small>{{ row.original.externalId ? 'Transaction ID' : 'Generated ID' }} · {{ row.entry.externalId }}</small>
                </details>
              </template>
            </td>
            <td>
              <span v-if="row.error" class="error">{{ row.error }}</span>
              <template v-else>
                {{ row.action }}
                <small v-if="row.previousRevision">Prior revision {{ row.previousRevision }}</small>
                <small v-if="row.preserved">Correction kept</small>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="orderedRows.length > limit" class="row">
        <Button class="secondary" label="Previous" :disabled="offset === 0" @click="offset -= limit" />
        <span role="status">{{ offset + 1 }}–{{ offset + rows.length }} of {{ orderedRows.length }}</span>
        <Button class="secondary" label="Next" :disabled="offset + limit >= orderedRows.length" @click="offset += limit" />
      </div>
    </section>
    <div v-else-if="!jobId" class="columns panels">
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
          <input type="file" accept=".csv,text/csv" required :disabled="busy" @change="file = ($event.target as HTMLInputElement).files?.[0]">
        </label>
        <p class="muted">A preview saves the rows for review. It won’t change your account activity until you apply it.</p>
        <Button type="submit" :label="busy ? 'Validating…' : 'Preview import'" :disabled="busy || !file || !source" />
      </form>
      <div v-else class="panel stack">
        <h2>Add an account first</h2>
        <p>Bank, card, loan and investment accounts can receive transactions.</p>
        <WorkspaceLink :to="book.link('accounts', { record: 'new' })">Create an account</WorkspaceLink>
      </div>
      <section class="panel stack">
        <h2>CSV format</h2>
        <p>One account per UTF-8 file. Up to 500 rows or 512 KiB. Keep all nine columns, even when a field is empty.</p>
        <code>external_id,date,description,amount,currency,kind,category,reference,basis</code>
        <p>Keep the same ID when a row changes. Use YYYY-MM-DD and signed amounts, with outflows negative. A matching reference connects two sides of a payment.</p>
        <details>
          <summary>Supported kinds</summary>
          <p>{{ Object.keys(actions).join(', ') }}</p>
        </details>
        <a v-if="book.mode === 'fixture'" download href="/checking-example.csv">Download sample USD transactions</a>
      </section>
    </div>
    <section class="panel stack">
      <h2>Recent imports</h2>
      <p v-if="!jobs.length">No saved imports for this selection.</p>
      <div v-for="job in jobs" :key="job.id" class="row entry">
        <WorkspaceLink :to="book.link('imports', { job: job.id })">
          {{ accounts.find(a => a.id === job.accountId)?.name }} · {{ statuses[job.status] }}
        </WorkspaceLink>
        <small>{{ new Date(job.createdAt).toLocaleString() }} · {{ job.counts.total }} {{ job.counts.total === 1 ? 'row' : 'rows' }}</small>
      </div>
    </section>
  </div>
</template>

<style scoped>
.line-col { width: 46px; }
</style>
