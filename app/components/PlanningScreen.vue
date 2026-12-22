<script setup lang="ts">
import type { FinancialPlan, LabelUsage } from '~/utils/planning'

defineProps<{ page: string }>()
const book = useBook()
const { data: plan, load, busy, error, save, stale } = usePlanSection<FinancialPlan>('planning')
const usage = shallowRef<LabelUsage[]>()
const message = ref('')
const tab = ref(useRoute().query.tab === 'tags' ? 'tags' : 'categories')
const tabs = { categories: 'Categories', tags: 'Tags' }

async function refresh() {
  usage.value = undefined
  message.value = ''
  try {
    const [labels] = await Promise.all([book.request<LabelUsage[]>('labels'), load()])
    usage.value = labels
  }
  catch (e) {
    error.value = messageFor(e)
  }
}

async function update(next: FinancialPlan) {
  message.value = ''
  if (!await save(next)) return false
  message.value = 'Changes saved.'
  return true
}

onMounted(refresh)
</script>

<template>
  <div class="row">
    <div class="switch-view actions">
      <WorkspaceLink v-if="page !== 'budgets'" :to="book.link('budgets')">Budgets</WorkspaceLink>
      <span v-else class="current" aria-current="page">Budgets</span>
      <template v-for="(label, name) in tabs" :key="name">
        <WorkspaceLink v-if="page === 'budgets'" :to="book.link('categories', { tab: name })">{{ label }}</WorkspaceLink>
        <button v-else class="secondary" :aria-pressed="tab === name" @click="tab = name; error = ''; message = ''">{{ label }}</button>
      </template>
    </div>
    <button class="secondary" :disabled="busy" @click="refresh">Refresh</button>
  </div>
  <p v-if="error" role="alert" class="error">{{ error }}</p>
  <p v-else-if="message" role="status" class="notice">{{ message }}</p>
  <p v-if="!error && (!plan || !usage)" role="status">Loading your plan…</p>
  <template v-if="plan && usage">
    <BudgetScreen
      v-if="page === 'budgets'" :plan="plan" :usage="usage" :busy="busy" :error="error" :stale="stale"
      :save="update" @begin="error = ''; message = ''"
    />
    <LabelManager
      v-else :key="tab" :tags="tab === 'tags'" :plan="plan" :usage="usage" :busy="busy" :error="error" :stale="stale"
      :save="update" @begin="error = ''; message = ''"
    />
  </template>
</template>

<style scoped>
.switch-view a { display: inline-flex; padding-inline: 12px; align-items: center; min-height: 42px; font-size: 14px; }
.switch-view .current { background: var(--raised); border-radius: 8px; padding: 8px 12px; font-size: 14px; font-weight: 600; }
</style>
