<script setup lang="ts">
import Button from 'primevue/button'
import type { ImportJob } from '~/utils/activity'

const book = useBook()
const route = useRoute()
const accounts = computed(() => book.accounts.value.filter(a => a.capabilities.activity))
const jobs = ref<ImportJob[]>([])
const current = ref<ImportJob>()
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const uncertain = ref(false)
const changingPage = ref(false)
const table = ref<HTMLTableElement>()
const offset = computed(() => current.value?.rowOffset || 0)
const jobId = String(route.query.job || '')
const statuses = { preview: 'Preview', applied: 'Applied', invalid: 'Needs correction', stale: 'Preview out of date' }
const limit = 20
const target = computed(() => accounts.value.find(a => a.id === current.value?.accountId))
const rows = computed(() => current.value?.rows || [])
const last = computed(() => Math.floor(((current.value?.counts.total || 1) - 1) / limit) * limit)
const jobPath = 'imports/' + encodeURIComponent(jobId)

function pageParams(position: number) {
  return { offset: String(position), limit: String(limit) }
}

function fetchPage(position: number) {
  return book.request<ImportJob>(jobPath, undefined, undefined, pageParams(position))
}

async function changePage(position: number) {
  if (changingPage.value || busy.value) return
  changingPage.value = true
  error.value = ''
  try {
    current.value = await fetchPage(position)
    await nextTick()
    table.value?.focus({ preventScroll: true })
    table.value?.scrollIntoView({ block: 'start' })
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    changingPage.value = false
  }
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    jobs.value = await book.request<ImportJob[]>('imports')
    if (jobId) current.value = await fetchPage(offset.value)
    uncertain.value = false
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    loading.value = false
  }
}

async function apply() {
  if (busy.value || changingPage.value || current.value?.status !== 'preview') return
  busy.value = true
  error.value = ''
  try {
    current.value = await book.request<ImportJob>(jobPath + '/apply', {}, undefined, pageParams(offset.value))
    jobs.value = jobs.value.map(job => job.id === current.value?.id ? current.value : job)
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
        <small v-if="current.counts.total > limit">Applying includes all {{ current.counts.total }} transactions across every page.</small>
        <Button label="Apply import" :disabled="busy || changingPage" @click="apply" />
      </template>
      <WorkspaceLink v-if="current.status === 'applied'" :to="book.link('accounts', { record: target.id })">View account activity</WorkspaceLink>
      <p v-if="busy" role="status">Applying the file in one transaction…</p>
      <table ref="table" tabindex="-1" :aria-busy="changingPage">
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
      <nav v-if="current.counts.total > limit" class="row" aria-label="Import pages">
        <div class="actions">
          <Button class="secondary" label="First" :disabled="busy || changingPage || !offset" @click="changePage(0)" />
          <Button class="secondary" label="Previous" :disabled="busy || changingPage || !offset" @click="changePage(offset - limit)" />
        </div>
        <span role="status">
          <template v-if="changingPage">Loading rows…</template>
          <template v-else>{{ offset + 1 }}–{{ offset + rows.length }} of {{ current.counts.total }}</template>
        </span>
        <div class="actions">
          <Button class="secondary" label="Next" :disabled="busy || changingPage || offset >= last" @click="changePage(offset + limit)" />
          <Button class="secondary" label="Last" :disabled="busy || changingPage || offset >= last" @click="changePage(last)" />
        </div>
      </nav>
    </section>
    <StatementUpload v-else-if="!jobId" :accounts="accounts" />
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
.line-col { width: 4.5rem; }
table { scroll-margin-top: 16px; }
</style>
