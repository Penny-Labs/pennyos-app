<script setup lang="ts">
import Button from 'primevue/button'
import type { Classification, ImportJob } from '~/utils/activity'

const book = useBook()
const route = useRoute()
const router = useRouter()
const accounts = computed(() => book.accounts.value.filter(a => a.capabilities.activity))
const jobs = ref<ImportJob[]>([])
const historySize = 10
const historyOffset = ref(0)
const historyTitle = useTemplateRef('historyTitle')
const hasOlder = computed(() => jobs.value.length > historySize)
const current = ref<ImportJob>()
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const message = ref('')
const uncertain = ref(false)
const changingPage = ref(false)
const table = useTemplateRef('decisions')
const filter = ref('')
const offset = computed(() => current.value?.rowOffset || 0)
const jobId = String(route.query.job || '')
const statuses = { preview: 'Preview', applied: 'Applied', invalid: 'Needs correction', stale: 'Preview out of date' }
const limit = 20
const target = computed(() => accounts.value.find(a => a.id === current.value?.accountId))
const rows = computed(() => current.value?.rows || [])
const failures = computed(() => rows.value.filter(row => row.error))
const total = computed(() => current.value?.status === 'invalid'
  ? current.value.counts.failed
  : current.value?.filteredTotal ?? current.value?.counts.total ?? 0)
const displayed = computed(() => current.value?.status === 'invalid' ? failures.value : rows.value)
const last = computed(() => Math.floor((total.value - 1) / limit) * limit)
const jobPath = 'imports/' + encodeURIComponent(jobId)
const removing = ref<ImportJob>()
const editing = ref<number>()
const transaction = ref('')
const activeSource = computed(() => target.value?.sources.some(s => s.id === current.value?.sourceId && s.fields.includes('activity')))
const stale = computed(() => current.value?.status === 'stale' || (current.value?.status === 'preview' && !activeSource.value))
const blocked = computed(() => busy.value || changingPage.value)
const summary = computed(() => {
  if (!current.value) return ''
  const c = current.value.counts
  return [
    c.processed + ' of ' + c.total + ' processed',
    c.insert && c.insert + ' new', c.update && c.update + ' updated',
    c.duplicates && countLabel(c.duplicates, 'duplicate'),
    c.preserved && countLabel(c.preserved, 'correction') + ' preserved',
  ].filter(Boolean).join(' · ')
})

const previewHint = computed(() => {
  const counts = current.value?.counts
  if (!counts) return ''
  const action = counts.insert + counts.update
    ? 'Categorize transactions below. Existing corrections are protected.'
    : 'These transactions are already recorded. Applying will leave them unchanged.'
  const scope = counts.total > limit || filter.value ? ' Apply import covers all ' + counts.total + ' transactions.' : ''
  return 'Nothing applied yet. ' + action + scope
})

// Older imports stored the displayed error, before file mapping and
// streaming were available. Keep the evidence and offer today's next step.
const legacyAdvice = computed(() => {
  if (current.value?.counts.failed !== 1) return ''
  const reason = failures.value[0]?.error
  if (reason?.startsWith('Use exactly these columns in order')) return 'Select the original file again to match its columns.'
  switch (reason) {
    case 'Use a file of at most 512 KiB.':
    case 'Check the separator. Use at most 256 columns.':
    case 'Split the file into at most 500 data rows per import.':
    case 'Choose a range of up to 500 transactions or split the file.':
      return 'You can now preview the full statement without splitting it. Select the original file again.'
    default: return ''
  }
})

function pageParams(position: number, selection = filter.value) {
  return { offset: String(position), limit: String(limit), ...(selection && { filter: selection }) }
}

function reviewParams() {
  return { ...pageParams(offset.value), version: String(current.value!.reviewVersion) }
}

function fetchPage(position: number, selection = filter.value) {
  return book.request<ImportJob>(jobPath, undefined, undefined, pageParams(position, selection))
}

// An edit can remove the last matching row from a filtered page.
async function showPage(page: ImportJob, selection = filter.value) {
  const matches = page.filteredTotal ?? 0
  if (matches && !page.rows?.length) page = await fetchPage(Math.floor((matches - 1) / limit) * limit, selection)
  current.value = page
  filter.value = page.filteredTotal === undefined ? '' : selection
}

async function changePage(position: number, selection = filter.value) {
  if (blocked.value) return
  changingPage.value = true
  error.value = ''
  message.value = ''
  try {
    const paging = filter.value === selection
    await showPage(await fetchPage(position, selection), selection)
    await nextTick()
    if (paging) table.value?.focus()
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    changingPage.value = false
  }
}

async function loadHistory(position: number) {
  const page = await book.request<ImportJob[]>('imports', undefined, undefined, {
    offset: String(position), limit: String(historySize + 1),
  })
  jobs.value = page
  historyOffset.value = position
}

async function browseHistory(position: number) {
  if (blocked.value) return
  changingPage.value = true
  error.value = ''
  message.value = ''
  try {
    await loadHistory(position)
    await nextTick()
    historyTitle.value?.focus()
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
    if (jobId) await showPage(await fetchPage(offset.value))
    else await loadHistory(historyOffset.value)
    uncertain.value = false
  }
  catch (e) {
    current.value = undefined
    error.value = messageFor(e)
  }
  finally {
    loading.value = false
  }
}

async function apply() {
  if (blocked.value || current.value?.status !== 'preview') return
  busy.value = true
  error.value = ''
  message.value = ''
  try {
    const params = filter.value ? { ...pageParams(0, ''), version: String(current.value.reviewVersion) } : reviewParams()
    await showPage(await book.request<ImportJob>(jobPath + '/apply', {}, undefined, params))
  }
  catch (e) {
    uncertain.value = true
    error.value = messageFor(e) + ' Check the saved status before retrying.'
  }
  finally {
    busy.value = false
  }
}

async function discard(job: ImportJob) {
  if (blocked.value) return
  busy.value = true
  error.value = ''
  try {
    await book.request('imports/' + job.id, undefined, 'DELETE', { version: String(job.reviewVersion) })
    removing.value = undefined
    if (jobId) await router.replace(book.link('imports', { target: job.accountId }))
    else {
      jobs.value = jobs.value.filter(item => item.id !== job.id)
      message.value = 'Import deleted. No transactions changed.'
      await loadHistory(jobs.value.length ? historyOffset.value : Math.max(0, historyOffset.value - historySize))
      await nextTick()
      historyTitle.value?.focus()
    }
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}

async function saveEdit(value?: Classification) {
  if (blocked.value || editing.value === undefined) return
  const { line, position } = rows.value[editing.value]!
  const body = { position: position ?? offset.value + editing.value, line, ...(value ? { correction: value } : { reset: true }) }
  busy.value = true
  error.value = ''
  try {
    const page = await book.request<ImportJob>(jobPath + '/classification', body, 'PUT', reviewParams())
    editing.value = undefined
    await showPage(page)
    message.value = 'Line ' + line + ' updated in the preview.'
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}

async function refresh(text = 'Classification saved.') {
  editing.value = undefined
  transaction.value = ''
  message.value = text
  await load()
}

onMounted(load)
</script>

<template>
  <p v-if="loading" role="status">Checking saved imports…</p>
  <div v-else class="stack">
    <WorkspaceLink v-if="jobId" :to="book.link('imports')">All imports</WorkspaceLink>
    <div v-if="error && !removing && editing === undefined" class="notice">
      <p role="alert" class="error">{{ error }}</p>
      <Button class="link" label="Check saved status" @click="load" />
    </div>
    <p v-if="message" class="notice" role="status">{{ message }}</p>
    <section v-if="current && target" class="panel stack" aria-label="Import details">
      <div class="row job-heading">
        <AccountIdentity :account="target">
          <h2>{{ stale ? statuses.stale : statuses[current.status] }} · {{ accountLabel(target) }}</h2>
          <small>{{ sourceName(target, current.sourceId) }} · {{ target.currency }} · {{ new Date(current.createdAt).toLocaleString() }}</small>
        </AccountIdentity>
        <div v-if="!uncertain" class="actions">
          <WorkspaceLink :to="book.link('imports', { target: target.id })">Preview another file</WorkspaceLink>
          <Button v-if="current.status !== 'applied'" class="link danger" label="Delete import" :disabled="blocked" @click="error = ''; removing = current" />
        </div>
      </div>
      <template v-if="current.status === 'invalid'">
        <div class="notice stack" role="alert">
          <template v-if="legacyAdvice">
            <strong>Nothing applied. This preview used an older importer.</strong>
            <p>{{ legacyAdvice }}</p>
          </template>
          <template v-else>
            <strong>Nothing applied. {{ countLabel(current.counts.failed, 'error') }} in the file.</strong>
            <div v-for="row in failures" :key="row.line">
              <span class="error">Line {{ row.line }}</span> · {{ row.error }}
              <small v-if="originalValues(row.original)">{{ originalValues(row.original) }}</small>
            </div>
            <small>Correct the file and preview it again, or delete this import.</small>
          </template>
        </div>
      </template>
      <p v-else-if="stale" class="notice">The records or source changed. Nothing applied. Preview this file again to check the latest records.</p>
      <template v-else>
        <p role="status">{{ summary }}</p>
        <template v-if="!uncertain">
          <small v-if="current.status === 'preview'">{{ previewHint }}</small>
          <div class="actions">
            <Button v-if="current.status === 'preview'" label="Apply import" :disabled="blocked" @click="apply" />
            <template v-else-if="activeSource">
              <WorkspaceLink
                v-if="current.counts.insert || current.counts.update" class="action-link"
                :to="book.link('transactions', { importId: jobId, currency: target.currency, accounts: undefined, from: undefined, through: undefined })"
              >Review imported transactions</WorkspaceLink>
              <WorkspaceLink :to="book.link('accounts', { record: target.id })">View account activity</WorkspaceLink>
            </template>
            <p v-else class="notice">
              This statement used a previous source. Current activity and reports use a different source.
              <WorkspaceLink :to="book.link('accounts', { record: target.id })">Review account sources</WorkspaceLink>
            </p>
            <ImportRuleActions
              v-if="activeSource && current.counts.insert + current.counts.update > 0"
              :account-id="target.id" :import-id="jobId" :preview="current.status === 'preview'" :disabled="blocked"
              @saved="refresh"
            />
          </div>
          <small v-if="current.status === 'applied' && rows.some(row => row.transactionId)">Select a transaction to edit its current classification.</small>
          <p v-if="busy && !removing && editing === undefined" role="status">Applying all transactions…</p>
        </template>
        <div v-if="!uncertain && current.counts.total > 1" class="toolbar review-filters">
          <label>Show transactions
            <select :value="filter" :disabled="blocked" @change="changePage(0, ($event.target as HTMLSelectElement).value)">
              <option value="">All transactions</option>
              <option value="unclassified">Unclassified</option>
              <option value="uncategorized">Missing a category</option>
              <option v-if="current.counts.duplicates" value="duplicates">Duplicates</option>
            </select>
          </label>
          <p v-if="filter" role="status">{{ total }} {{ total === 1 ? 'match' : 'matches' }} in this statement</p>
          <Button v-if="filter" class="link" label="Clear filter" :disabled="blocked" @click="changePage(0, '')" />
        </div>
        <ImportDecisions
          v-if="!uncertain && rows.length" ref="decisions" :rows="rows" :preview="current.status === 'preview'"
          :busy="blocked" @edit="editing = $event; error = ''" @open="transaction = $event"
        />
      </template>
      <nav
        v-if="!uncertain && !stale && total > limit"
        class="row" aria-label="Import pages"
      >
        <div class="actions">
          <Button class="secondary" label="First" :disabled="blocked || !offset" @click="changePage(0)" />
          <Button class="secondary" label="Previous" :disabled="blocked || !offset" @click="changePage(offset - limit)" />
        </div>
        <span role="status">
          <template v-if="changingPage">Loading rows…</template>
          <template v-else>{{ offset + 1 }}–{{ offset + displayed.length }} of {{ total }}</template>
        </span>
        <div class="actions">
          <Button class="secondary" label="Next" :disabled="blocked || offset >= last" @click="changePage(offset + limit)" />
          <Button class="secondary" label="Last" :disabled="blocked || offset >= last" @click="changePage(last)" />
        </div>
      </nav>
    </section>
    <template v-else-if="!jobId">
      <StatementUpload :accounts="accounts">
        <section v-if="jobs.length || accounts.length" class="stack recent">
          <div class="row">
            <h2 ref="historyTitle" tabindex="-1">Recent imports</h2>
            <WorkspaceLink :to="book.link('rules')">Transaction rules</WorkspaceLink>
          </div>
          <p v-if="!jobs.length && !historyOffset">No saved imports for this selection.</p>
          <div v-for="job in jobs.slice(0, historySize)" :key="job.id" class="row entry">
            <AccountIdentity :account="book.byId.value.get(job.accountId)">
              <WorkspaceLink :to="book.link('imports', { job: job.id })">
                {{ book.accountName(job.accountId) }} · {{ statuses[job.status] }}
              </WorkspaceLink>
              <small>{{ new Date(job.createdAt).toLocaleString() }} · {{ job.status === 'invalid' ? countLabel(job.counts.failed, 'error') : countLabel(job.counts.total, 'row') }}</small>
            </AccountIdentity>
            <Button v-if="job.status !== 'applied'" class="link danger" label="Delete import" :disabled="blocked" @click="error = ''; removing = job" />
          </div>
          <nav v-if="historyOffset || hasOlder" class="row entry" aria-label="Import history">
            <Button class="link" label="Newer imports" :disabled="blocked || !historyOffset" @click="browseHistory(historyOffset - historySize)" />
            <span role="status">{{ changingPage ? 'Loading…' : 'Page ' + (historyOffset / historySize + 1) }}</span>
            <Button class="link" label="Older imports" :disabled="blocked || !hasOlder" @click="browseHistory(historyOffset + historySize)" />
          </nav>
        </section>
      </StatementUpload>
    </template>
    <ConfirmRemoval
      v-if="removing" :title="'Delete import for ' + book.accountName(removing.accountId) + '?'"
      action="Delete import" :busy="busy" :error="error" @cancel="removing = undefined" @confirm="discard(removing)"
    >
      <p>{{ statuses[removing.status] }} · {{ new Date(removing.createdAt).toLocaleString() }}</p>
      <p>This permanently removes the preview and its edits. No transactions will change.</p>
    </ConfirmRemoval>
    <PreviewEditor
      v-if="editing !== undefined && target" :row="rows[editing]!" :busy="busy" :error="error"
      :account-id="target.id" :import-id="jobId" @close="editing = undefined" @save="saveEdit" @rule-saved="refresh"
    />
    <TransactionDetail v-if="transaction" :id="transaction" :import-id="jobId" @close="transaction = ''" @saved="refresh" />
  </div>
</template>

<style scoped>
.penny .recent { gap: 0; }
.recent h2 { padding-block: 12px; }
@media (min-width: 781px) {
  .recent { padding: 8px 0 0 12px; }
}
.penny .job-heading > div:first-child { flex-basis: 260px; }
.penny .review-filters { border-top: 1px solid var(--line); padding-top: 12px; }
.penny .review-filters p { align-self: center; color: var(--muted); }
@media (max-width: 600px) {
  .penny .job-heading > div { width: 100%; justify-content: space-between; }
}
</style>
