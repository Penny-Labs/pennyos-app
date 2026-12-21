<script setup lang="ts">
import Button from 'primevue/button'
import type { Workspace } from '~/utils/client'
import type { Account } from '~/utils/finance'

const props = defineProps<{ workspace: Workspace, page: string }>()
const emit = defineEmits<{ refresh: [] }>()
const route = useRoute()
const book = createBook(props.workspace, () => emit('refresh'))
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
  <div class="toolbar">
    <label>Data
      <select :value="mode" @change="book.go('overview', { mode: ($event.target as HTMLSelectElement).value })">
        <option value="actual">My records</option>
        <option value="fixture">Sample records</option>
      </select>
    </label>
    <NuxtLink v-if="page !== 'accounts' || !record" class="action-link" :to="link('accounts', { record: 'new' })">Add account</NuxtLink>
  </div>
  <p v-if="mode === 'fixture'" class="notice" role="status">Sample data · Separate from your actual records. Use this view to try entries and imports.</p>
  <p v-if="loading" role="status">Loading accounts…</p>
  <div v-else-if="error" class="panel stack">
    <p role="alert" class="error">{{ error }}</p>
    <Button label="Retry" class="secondary" @click="load" />
    <NuxtLink :to="link('overview', { views: undefined })">Return to Personal</NuxtLink>
  </div>
  <template v-else-if="page === 'accounts' && record">
    <NuxtLink :to="link('accounts')">All accounts</NuxtLink>
    <AccountEditor v-if="record === 'new'" />
    <AccountRecord v-else-if="current" :account="current" />
    <p v-else role="alert">Account unavailable in this view.</p>
  </template>
  <ImportScreen v-else-if="page === 'imports'" />
  <AccountList v-else :compact="page === 'overview'" />
</template>
