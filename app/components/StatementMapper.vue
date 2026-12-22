<script setup lang="ts">
import Button from 'primevue/button'
import type { Account, AccountSource } from '~/utils/finance'
import type { ImportJob } from '~/utils/activity'
import type { CSVInspection, CSVMapping, StatementData } from '~/utils/statement'

const props = defineProps<{
  initial: CSVInspection
  account: Account
  source: AccountSource
  file: File
  data: StatementData
  encoding: string
}>()
const emit = defineEmits<{ changeFile: [], saved: [] }>()
const book = useBook()
const path = 'accounts/' + props.account.id + '/imports'
const body = { sourceId: props.source.id, ...props.data }
const title = ref<HTMLHeadingElement>()
const sample = ref<HTMLHeadingElement>()
const inspection = shallowRef(props.initial)
const layout = ref({ ...props.initial.format })
const mapping = ref({ ...props.initial.mapping })
const mode = ref(amountMode(mapping.value))
const busy = ref(false)
const error = ref('')
const issueOffset = ref(0)
const issueLimit = 100
const issueStart = ref<HTMLElement>()
const attempt = ref(0)
const layoutKey = ref(0)
const signature = computed(() => JSON.stringify(mapping.value))
const checked = ref(props.initial.standard ? '' : signature.value)
const layoutChanged = computed(() => JSON.stringify(layout.value) !== JSON.stringify(inspection.value.format))
const missingDirection = computed(() => mode.value === 'direction' && !mapping.value.direction)
const pending = computed(() => signature.value !== checked.value)
const ready = computed(() => !busy.value && !layoutChanged.value && !pending.value && !missingDirection.value && !inspection.value.failed)
const encodingLabel = fileEncodings[props.encoding as keyof typeof fileEncodings]

function amountMode(m: CSVMapping) {
  if (m.debit || m.credit) return 'split'
  if (m.direction) return 'direction'
  return m.invert ? 'invert' : 'signed'
}

// Only display a sample for the current field choices. A slower response for
// a previous selection must never enable saving a different interpretation.
watch([signature, layoutChanged, attempt], ([key, changed], _, onCleanup) => {
  error.value = ''
  if (changed || key === checked.value) return
  const controller = new AbortController()
  const timer = setTimeout(async () => {
    try {
      const result = await book.request<CSVInspection>(
        path + '/inspect', { ...body, format: layout.value, mapping: mapping.value },
        undefined, {}, controller.signal,
      )
      if (!controller.signal.aborted) {
        issueOffset.value = 0
        inspection.value = result
        checked.value = key
      }
    }
    catch (e) {
      if (!controller.signal.aborted) error.value = messageFor(e)
    }
  }, 250)
  onCleanup(() => {
    controller.abort()
    clearTimeout(timer)
  })
}, { immediate: true })

function applyMapping(value: CSVMapping) {
  mapping.value = value
  mode.value = amountMode(value)
  checked.value = ''
  attempt.value++
}

async function readColumns() {
  busy.value = true
  error.value = ''
  try {
    const data = await book.request<CSVInspection>(path + '/inspect', { ...body, format: layout.value })
    issueOffset.value = 0
    inspection.value = data
    layout.value = { ...data.format }
    mapping.value = { ...data.mapping }
    mode.value = amountMode(data.mapping)
    layoutKey.value++
    checked.value = data.standard ? '' : signature.value
    attempt.value++
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}

async function showIssues(offset: number) {
  if (busy.value || pending.value) return
  busy.value = true
  error.value = ''
  try {
    inspection.value = await book.request<CSVInspection>(
      path + '/inspect', { ...body, format: layout.value, mapping: mapping.value },
      undefined, { issueOffset: String(offset) },
    )
    issueOffset.value = offset
    await nextTick()
    issueStart.value?.focus()
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}

async function save() {
  if (!ready.value) return
  busy.value = true
  error.value = ''
  try {
    const job = await book.request<ImportJob>(path, { ...body, format: layout.value, mapping: mapping.value }, undefined, { limit: '1' })
    emit('saved')
    await book.go('imports', { job: job.id })
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}

onMounted(() => title.value?.focus())
</script>

<template>
  <div class="stack">
    <div class="row">
      <AccountIdentity :account="account">
        <h2 ref="title" tabindex="-1">Review columns</h2>
        <small>{{ file.name }} · {{ encodingLabel }} · {{ accountLabel(account) }} · {{ account.currency }} · {{ source.label }}</small>
      </AccountIdentity>
      <Button type="button" class="link" label="Change file or account" :disabled="busy" @click="$emit('changeFile')" />
    </div>
    <StatementMappings
      :path="path" :body="body" :inspection="inspection" :layout="layout" :mapping="mapping"
      :busy="busy" :ready="ready" :layout-changed="layoutChanged" @use="applyMapping" @busy="busy = $event"
    />
    <form class="columns panels" @submit.prevent="save">
      <fieldset class="panel form" :disabled="busy">
        <legend class="sr-only">Column mapping</legend>
        <div>
          <h3 v-if="inspection.columns.length">{{ inspection.columns.length }} columns · {{ layout.header === 'absent' ? 'Data' : 'Header' }} on line {{ layout.firstLine || 1 }}</h3>
          <h3 v-else>Check the file layout</h3>
          <small>Match the fields using the names and examples from your file.</small>
          <Button type="button" class="link jump" label="View transaction sample" @click="sample?.focus()" />
        </div>
        <StatementLayout
          :key="layoutKey" v-model="layout" :file="file" :encoding="encoding" :expanded="inspection.columns.length < 2"
          @read="readColumns"
        />
        <p v-if="layoutChanged" class="notice" role="status">Choose Read columns again to use this layout.</p>
        <StatementFields
          v-else-if="inspection.columns.length" v-model="mapping" v-model:amount-mode="mode"
          :columns="inspection.columns" :accounts="inspection.accounts" :types="inspection.types || []" :currency="account.currency"
        />
      </fieldset>
      <section class="panel stack sample" aria-label="Mapped transactions">
        <h2 ref="sample" tabindex="-1">Transaction sample</h2>
        <div v-if="error" class="stack">
          <p role="alert" class="error">{{ error }}</p>
          <Button v-if="pending" type="button" class="secondary" label="Check mapping again" @click="attempt++" />
        </div>
        <p v-if="layoutChanged" class="muted">Waiting for the new layout.</p>
        <p v-else-if="missingDirection" role="status">Choose a direction column for the debit or credit labels.</p>
        <p v-else-if="pending && !error" role="status">Checking the mapping…</p>
        <template v-else-if="!pending">
          <p v-if="inspection.failed" role="alert" class="error">
            Check the mapping or correct the file. Nothing has been saved.
            <template v-if="inspection.failed > inspection.samples.length">Showing the first {{ inspection.samples.length }} of {{ inspection.failed }} errors.</template>
          </p>
          <p v-else role="status">
            {{ inspection.total }} {{ inspection.total === 1 ? 'transaction' : 'transactions' }} for {{ accountLabel(account) }}.
            <template v-if="inspection.skipped">{{ inspection.skipped }} from other accounts left out.</template>
            <template v-if="inspection.total > inspection.samples.length">Showing the first {{ inspection.samples.length }}.</template>
          </p>
          <p v-if="layout.firstLine > 1 || layout.lastLine" class="notice">
            Using lines {{ layout.firstLine }} through {{ layout.lastLine || 'the end of the file' }}.
          </p>
          <div>
            <div v-for="row in inspection.samples" :key="row.line" class="entry">
              <template v-if="row.error">
                <strong>Line {{ row.line }}</strong>
                <p class="error">{{ row.error }}</p>
                <small>{{ originalValues(row.original) }}</small>
              </template>
              <template v-else>
                <div class="row">
                  <strong>{{ row.entry.description }}</strong>
                  <strong>{{ cash(row.entry.amount, row.entry.currency) }}</strong>
                </div>
                <small>Line {{ row.line }} · {{ row.entry.date }} · {{ actions[row.rule?.kind || row.entry.kind] }}<template v-if="row.rule?.category || row.entry.category"> · {{ row.rule?.category || row.entry.category }}</template></small>
                <small v-if="row.rule?.rename">Suggested name · {{ row.rule.rename }}</small>
                <small v-if="row.rule?.ignore">Suggested exclusion from cash flow and budgets</small>
                <small v-if="row.rule">Suggested by {{ ruleNames(row.rule) }}<template v-if="row.rule.tags?.length"> · {{ row.rule.tags.join(', ') }}</template> · Confirm in the saved preview</small>
                <small>Source · {{ originalValues(row.original) }}</small>
              </template>
            </div>
          </div>
          <details v-if="inspection.issues && inspection.failed > inspection.samples.length">
            <summary ref="issueStart">All {{ inspection.failed }} errors</summary>
            <nav v-if="inspection.failed > issueLimit" aria-label="Error pages" class="row">
              <Button
                type="button" class="secondary" label="Previous errors" :disabled="busy || !issueOffset"
                @click="showIssues(issueOffset - issueLimit)"
              />
              <span role="status">{{ issueOffset + 1 }}–{{ issueOffset + inspection.issues.length }} of {{ inspection.failed }}</span>
              <Button
                type="button" class="secondary" label="Next errors" :disabled="busy || issueOffset + issueLimit >= inspection.failed"
                @click="showIssues(issueOffset + issueLimit)"
              />
            </nav>
            <div v-for="issue in inspection.issues" :key="issue.line" class="entry">
              <strong>Line {{ issue.line }}</strong>
              <p>{{ issue.message }}</p>
            </div>
          </details>
          <p v-if="inspection.unclassified" class="muted">
            {{ inspection.unclassified }} unclassified. These stay out of income and spending until you classify them.
          </p>
          <Button type="button" class="link jump" label="Back to columns" @click="title?.focus()" />
          <p v-if="!mapping.externalId && !inspection.failed" class="muted">
            IDs will be generated. Use a bank ID if available to match changes across statements.
          </p>
        </template>
        <Button type="submit" :label="busy ? 'Working…' : 'Save preview'" :disabled="!ready" />
        <small>Categorize individual transactions or create a rule in the saved preview.</small>
      </section>
    </form>
  </div>
</template>

<style scoped>
fieldset.panel { margin: 0; border: 0; }
h2:focus { outline: none; }
@media (min-width: 781px) { .jump { display: none; } }
@media (min-width: 890px) and (min-height: 840px) {
  .sample { position: sticky; top: 16px; }
}
</style>
