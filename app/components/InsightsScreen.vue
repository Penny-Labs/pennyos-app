<script setup lang="ts">
import type { ActivityReport, FlowRecord } from '~/utils/reports'
import type { BudgetPeriod, FinancialPlan } from '~/utils/planning'
import type { Schedule } from '~/utils/schedule'

const props = defineProps<{ report: ActivityReport }>()
defineEmits<{ saved: [message?: string] }>()
const book = useBook()
const query = useRoute().query
const today = todayUTC()
const { from, through, currency } = props.report.period
const compare = compareDates(from, through)
const previous = shallowRef<ActivityReport>()
const plan = shallowRef<FinancialPlan>()
const schedule = shallowRef<Schedule>()
const loading = ref(false)
const error = ref('')
const includeBills = ref(true)
const monthly = Date.parse(through) - Date.parse(from) >= 62 * 86400000
const budget = computed(() => plan.value?.budgets.find(b => b.id === query.budget && b.currency === currency))
const period = computed(() => budget.value?.periods.find(p => p.from === from && (p.through === through || p.through > today && through === today)))
const available = computed(() => plan.value?.budgets.filter(b => b.periods.some(p => p.from <= today)) ?? [])
function filtered(rows: FlowRecord[]) {
  const parts = allocatedRows(rows)
  return includeBills.value ? parts : parts.filter(r => !isBill(r, schedule.value?.items ?? []))
}
const recent = computed(() => {
  if (includeBills.value) return props.report.records
  const included = new Set(records.value.map(row => row.id))
  return props.report.records.filter(row => included.has(row.id))
})
const records = computed(() => filtered(props.report.records))
const totals = computed(() => flowSummary(records.value))
const comparison = computed(() => comparisons(records.value, filtered(previous.value?.records ?? [])))
const merchants = computed(() => spendingBy(records.value, r => r.entry.description))
const categories = computed(() => spendingBy(records.value, r => r.entry.category))
const links = computed(() => flowLinks(records.value))
const purchases = computed(() => purchaseLinks(records.value))
const fmt = (n: bigint) => cash(fromCents(n), currency)
const metrics = computed(() => {
  const values = [
    { label: 'Income', value: fmt(totals.value.income) }, { label: 'Spent', value: fmt(totals.value.spending) },
    { label: 'Net flow', value: fmt(totals.value.net) },
  ]
  if (includeBills.value && period.value) {
    values.unshift({ label: 'Planned', value: cash(period.value.target, currency) })
    values.push({ label: 'Remaining', value: fmt(cents(period.value.target) - totals.value.spending) })
  }
  else if (previous.value?.totals.records) values.push({ label: 'Change in spending', value: fmt(totals.value.spending - flowSummary(filtered(previous.value.records)).spending) })
  return values
})
const end = computed(() => period.value?.through || (from.endsWith('-01') && through === today && from.slice(0, 7) === through.slice(0, 7) ? monthRange(from).through : through))
const projection = computed(() => projectedSpending(fromCents(totals.value.spending), from, through, end.value))
const bars = computed(() => [
  { name: 'Actual through ' + through, amount: totals.value.spending },
  ...(end.value > through ? [{ name: 'Projected through ' + end.value, amount: projection.value }] : []),
  ...(period.value ? [{ name: 'Spending target', amount: cents(period.value.target) }] : []),
])
function drill(filters: Record<string, string>) {
  book.go('transactions', { from, through, currency, status: 'spending', excludeBills: includeBills.value ? undefined : '1', ...filters })
}

function showPeriod(id: string, p?: BudgetPeriod) {
  const b = available.value.find(b => b.id === id)
  if (!b) return book.go('insights', { from: undefined, through: undefined, accounts: undefined })
  const target = p ?? b.periods.findLast(item => item.from <= today)!
  return book.go('insights', { budget: id, from: target.from, through: target.through > today ? today : target.through, currency: b.currency, accounts: undefined })
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [settings, bills, past] = await Promise.all([
      book.request<FinancialPlan>('planning'), book.request<Schedule>('schedule'),
      compare ? book.request<ActivityReport>('activity', undefined, undefined, {
        ...compare, currency, ...(query.accounts ? { accounts: String(query.accounts) } : {}),
      }) : undefined,
    ])
    plan.value = settings
    schedule.value = bills
    previous.value = past
  }
  catch (e) { error.value = messageFor(e) }
  finally { loading.value = false }
}
onMounted(load)
</script>

<template>
  <div class="toolbar">
    <label v-if="available.length">Budget
      <select :value="budget?.id || ''" @change="showPeriod(($event.target as HTMLSelectElement).value)">
        <option value="">No budget</option>
        <option v-for="b in available" :key="b.id" :value="b.id">{{ b.name }} · {{ b.currency }}</option>
      </select>
    </label>
    <label v-if="budget">Budget period
      <select :value="period?.from || ''" @change="showPeriod(budget.id, budget.periods.find(p => p.from === ($event.target as HTMLSelectElement).value))">
        <option v-if="!period" value="">Choose a period</option>
        <option v-for="p in budget.periods.filter(p => p.from <= today)" :key="p.from" :value="p.from">{{ p.from }} – {{ p.through }}</option>
      </select>
    </label>
    <button class="secondary" @click="book.go('insights', monthRange(today, -1))">Last month</button>
    <button class="secondary" @click="book.go('insights', { from: monthRange(today).from, through: today })">This month</button>
    <label class="check"><input v-model="includeBills" type="checkbox" :disabled="!schedule">Include bills</label>
    <WorkspaceLink :to="book.link('budgets', { budget: budget?.id, period: period?.from })">Manage budgets</WorkspaceLink>
  </div>
  <p v-if="loading" role="status">Comparing spending…</p>
  <div v-if="error" role="alert" class="actions"><p class="error">{{ error }}</p><button class="link" @click="load">Try again</button></div>
  <small v-if="!includeBills">Excludes bills, utilities, subscriptions and matching recurring expenses. Budget totals use all expenses and are hidden in this view.</small>
  <MetricRow :items="metrics" />
  <div v-if="totals.uncertain" class="row notice">
    <span>{{ totals.uncertain }} to classify or review before counting.</span>
    <WorkspaceLink :to="book.link('transactions', { status: 'uncertain', currency })">Review transactions</WorkspaceLink>
  </div>
  <div v-if="!records.length" class="panel stack">
    <h2>No matching activity</h2>
    <p>Try different dates or accounts, or import a statement.</p>
    <WorkspaceLink :to="book.link('imports')">Open imports</WorkspaceLink>
  </div>
  <LazySpendingFlow v-if="links.length" :links="links" :purchases="purchases" :currency="currency" />
  <BudgetPerformance v-if="period && plan && includeBills" :report="report" :period="period" :categories="plan.categories" :schedule="schedule" />
  <div v-if="categories.length || merchants.length" class="columns panels">
    <DistributionRing title="Category breakdown" :items="categories" :currency="currency" interactive @select="drill({ category: $event })" />
    <AmountBars title="Top merchants" :items="merchants" :currency="currency" interactive @select="drill({ merchant: $event })" />
  </div>
  <section v-if="comparison.length && previous" class="panel stack">
    <h2>Spending changes</h2>
    <small>Compared with {{ previous.period.from }} – {{ previous.period.through }}. A missing category in a recorded period counts as zero.</small>
    <table aria-label="Spending changes">
      <thead><tr><th>Category</th><th class="number">Share</th><th class="number">Change</th><th class="number">Spent</th></tr></thead>
      <tbody>
        <tr v-for="row in comparison" :key="row.name">
          <td>{{ row.name || 'Uncategorized' }}</td>
          <td class="number">{{ totals.spending > 0n ? ratio(row.amount, totals.spending) + '%' : '—' }}</td>
          <td class="number">{{ previous.totals.records ? (row.change > 0n ? '+' : '') + fmt(row.change) : '—' }}</td>
          <td class="number">{{ fmt(row.amount) }}</td>
        </tr>
      </tbody>
    </table>
  </section>
  <div v-if="categories.length" :class="{ 'columns panels': bars.length > 1 && includeBills }">
    <SpendingTrend :records="records" :monthly="monthly" :currency="currency" />
    <AmountBars v-if="bars.length > 1 && includeBills" :title="end > through ? 'Actual vs. projected' : 'Actual vs. planned'" :items="bars" :currency="currency">
      <small v-if="end > through">Projection assumes the same daily spending rate for the rest of the period.</small>
    </AmountBars>
  </div>
  <RecentTransactions v-if="recent.length" :records="recent" :exclude-bills="!includeBills" :period="report.period" @saved="$emit('saved', $event)" />
</template>
