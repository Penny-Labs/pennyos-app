<script setup lang="ts">
import Button from 'primevue/button'
import type { Workspace } from '~/utils/client'
import type { Account, Business } from '~/utils/finance'

const props = defineProps<{ workspace: Workspace, page: string }>()
const emit = defineEmits<{ refresh: [error: ApiError] }>()
const route = useRoute()
const book = createBook(props.workspace, error => emit('refresh', error))
provide(bookKey, book)
const { accounts, mode, link } = book
const loading = ref(true)
const error = ref('')
const record = computed(() => String(route.query.record || ''))
const current = computed(() => accounts.value.find(a => a.id === record.value))

async function load() {
  loading.value = true
  error.value = ''
  try {
    const modeParam = route.query.mode
    if ((modeParam !== undefined && modeParam !== 'actual' && modeParam !== 'fixture')
      || ['views', 'from', 'through', 'accounts'].some((key) => {
        const value = route.query[key]
        return value !== undefined && (typeof value !== 'string' || !value)
      })) {
      error.value = 'This link has an invalid data mode or filter. No financial records were loaded.'
      return
    }
    const { household, business } = props.workspace.features
    const optional = book.selected.filter(id => id !== 'personal' && id !== 'household')
    if ((!household && book.selected.includes('household')) || (!business && optional.length)) {
      error.value = 'This financial view is disabled. Your records are still saved.'
      return
    }
    if (business) book.businesses.value = await book.request<Business[]>('businesses', undefined, undefined, { views: 'personal' })
    if (optional.some(id => !book.businesses.value.some(item => item.id === id))) {
      error.value = 'The selected business is unavailable in this workspace.'
      return
    }
    accounts.value = await book.request<Account[]>('accounts')
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<template>
  <div class="toolbar workspace-tools">
    <ViewSelector v-if="!loading && !error && (workspace.features.household || workspace.features.business)" :page="page" />
    <label><span class="sr-only">Data</span>
      <select :value="mode" @change="book.go('overview', { views: undefined, accounts: undefined, mode: ($event.target as HTMLSelectElement).value })">
        <option value="actual">My records</option>
        <option value="fixture">Sample records</option>
      </select>
    </label>
    <WorkspaceLink v-if="!loading && !error && ['overview', 'accounts', 'portfolio', 'net-worth'].includes(page) && !record" class="action-link" :to="link('accounts', { record: 'new' })">Add account</WorkspaceLink>
  </div>
  <p v-if="mode === 'fixture'" class="notice" role="status">Sample data · Separate from your actual records. Use this view to try entries and imports.</p>
  <p v-if="loading" role="status">Loading accounts…</p>
  <div v-else-if="error" class="panel stack">
    <p role="alert" class="error">{{ error }}</p>
    <Button label="Retry" class="secondary" @click="load" />
    <WorkspaceLink :to="{ path: '/', query: { workspace: workspace.workspaceId, mode } }">Return to Personal</WorkspaceLink>
  </div>
  <template v-else-if="page === 'accounts' && record">
    <WorkspaceLink v-if="record !== 'new'" :to="link('accounts')">All accounts</WorkspaceLink>
    <AccountEditor v-if="record === 'new'" />
    <AccountRecord v-else-if="current" :account="current" />
    <p v-else role="alert">Account unavailable in this view.</p>
  </template>
  <RulesScreen v-else-if="page === 'rules'" />
  <ScheduleScreen v-else-if="['recurring', 'goals', 'alerts'].includes(page)" :page="page" />
  <CreditScreen v-else-if="page === 'credit'" />
  <ForecastScreen v-else-if="page === 'forecast'" />
  <PlanningScreen v-else-if="page === 'budgets' || page === 'categories'" :page="page" />
  <ReportScreen v-else-if="page !== 'accounts' && page !== 'imports'" :page="page" />
  <ImportScreen v-else-if="page === 'imports'" />
  <AccountsScreen v-else />
</template>
