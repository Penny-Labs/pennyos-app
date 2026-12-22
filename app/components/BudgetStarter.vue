<script setup lang="ts">
import type { BudgetEstimate, BudgetHistory } from '~/utils/budgetHistory'
import type { Category } from '~/utils/planning'

const props = defineProps<{ currency: string, categories: Category[], start: string }>()
const emit = defineEmits<{ use: [estimate: BudgetEstimate] }>()
const book = useBook()
const today = todayUTC()
const maximum = monthRange(today, -1).from.slice(0, 7)
const month = ref(props.start && props.start < today && props.start.slice(0, 7) !== '0001-01'
  ? monthRange(props.start, -1).from.slice(0, 7) : maximum)
const length = ref(3)
const opened = ref(false)
const loading = ref(false)
const error = ref('')
const report = shallowRef<BudgetHistory>()
const suggestion = computed(() => report.value && estimateBudget(report.value, props.categories))
const include = ref(true)
const valid = computed(() => /^\d{4}-(0[1-9]|1[0-2])$/.test(month.value) && month.value >= '0001-' + String(length.value).padStart(2, '0') && month.value <= maximum)
let controller: AbortController | undefined

function reset() {
  controller?.abort()
  loading.value = false
  error.value = ''
  report.value = undefined
}
onScopeDispose(reset)
watch([month, length, () => props.currency], reset)

async function preview() {
  if (loading.value || !valid.value) return
  reset()
  controller = new AbortController()
  const { signal } = controller
  loading.value = true
  try {
    const end = month.value + '-01'
    const q = { currency: props.currency, from: monthRange(end, 1 - length.value).from, through: monthRange(end).through }
    const result = await book.request<BudgetHistory>('budget-history', undefined, undefined, q, signal)
    if (!signal.aborted) report.value = result
  }
  catch (e) { if (!signal.aborted) error.value = messageFor(e) }
  finally { if (!signal.aborted) loading.value = false }
}

function use() {
  if (!suggestion.value) return
  emit('use', { ...suggestion.value, allocations: include.value ? suggestion.value.allocations : [] })
  opened.value = false
  reset()
}
</script>

<template>
  <div class="starter">
    <button type="button" class="link" :aria-expanded="opened" @click="opened = !opened">{{ opened ? 'Hide past activity' : 'Suggest from past activity' }}</button>
    <div v-if="opened" class="form">
      <small>Estimate one month from included {{ currency }} accounts. Choose a period with complete statements.</small>
      <div class="fields">
        <label>Last month to include
          <input v-model="month" type="month" placeholder="YYYY-MM">
        </label>
        <label>Look back
          <select v-model="length"><option v-for="n of [1, 3, 6, 12]" :key="n" :value="n">{{ countLabel(n, 'month') }}</option></select>
        </label>
      </div>
      <small v-if="!valid">Use a completed month through {{ maximum }}.</small>
      <button v-if="!report" type="button" class="secondary" :disabled="!valid || loading" @click="preview">{{ loading ? 'Checking activity…' : 'Preview estimates' }}</button>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <template v-if="report">
        <small>{{ report.period.from }} – {{ report.period.through }} · {{ countLabel(report.period.accountIds.length, 'account') }}</small>
        <small v-if="report.uncertain || report.ignored || report.pending">{{ report.uncertain }} to classify or review · {{ report.pending }} pending · {{ report.ignored }} ignored</small>
        <template v-if="suggestion">
          <p role="status">{{ report.months.length }} of {{ countLabel(length, 'month') }} had income or spending. Only those months count toward the average.</p>
          <div class="row"><span>Monthly earnings</span><strong>{{ cash(suggestion.earnings, currency) }}</strong></div>
          <div class="row"><span>Monthly spending</span><strong>{{ cash(suggestion.target, currency) }}</strong></div>
          <small v-if="report.spending.startsWith('-')">Refunds exceeded spending. Set your own spending target.</small>
          <details>
            <summary>Review monthly amounts</summary>
            <table>
              <thead><tr><th>Month</th><th class="number">Income</th><th class="number">Spent</th></tr></thead>
              <tbody>
                <tr v-for="m in report.months" :key="m.month"><td>{{ m.month }}</td><td class="number">{{ cash(m.income, currency) }}</td><td class="number">{{ cash(m.spending, currency) }}</td></tr>
              </tbody>
            </table>
          </details>
          <template v-if="suggestion.allocations.length">
            <label class="check"><input v-model="include" type="checkbox"> Include category allocations</label>
            <details v-if="include">
              <summary>{{ countLabel(suggestion.allocations.length, 'allocation') }}</summary>
              <div v-for="a in suggestion.allocations" :key="a.category" class="row"><span>{{ a.category }}</span><strong>{{ cash(a.amount, currency) }}</strong></div>
              <small>Top-level categories share the target after refunds. Unnamed or conflicting labels stay unallocated.</small>
            </details>
          </template>
          <button type="button" @click="use">Use estimates</button>
          <small>This replaces the amounts and allocations in your draft. Save the budget to keep them.</small>
        </template>
        <p v-else role="status">No classified income or spending in these months. Try another period or enter your own amounts.</p>
      </template>
    </div>
  </div>
</template>

<style scoped>
.penny .starter { padding: 4px 12px; background: var(--raised); border-radius: 8px; }
.penny .starter .form { padding-bottom: 12px; gap: 10px; }
.penny .starter .link { padding-inline: 0; }
.starter details { overflow-x: auto; }
</style>
