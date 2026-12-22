<script setup lang="ts">
import type { FinancialPlan, LabelUsage, BudgetPeriod, SavePlan } from '~/utils/planning'
import type { ActivityReport } from '~/utils/reports'
import type { Schedule } from '~/utils/schedule'

const props = defineProps<{ plan: FinancialPlan, usage: LabelUsage[], busy: boolean, error: string, stale: boolean, save: SavePlan }>()
const emit = defineEmits<{ begin: [] }>()
const book = useBook()
const query = useRoute().query
const today = todayUTC()
const chosen = ref(String(query.budget || ''))
const since = ref(String(query.period || ''))
const budget = computed(() => props.plan.budgets.find(b => b.id === chosen.value) ?? props.plan.budgets[0])
const period = computed(() => budget.value?.periods.find(p => p.from === since.value)
  ?? (budget.value && currentPeriod(budget.value, today)))
const report = shallowRef<ActivityReport>()
const schedule = shallowRef<Schedule>()
const scheduleError = ref(false)
async function loadSchedule() {
  scheduleError.value = false
  try { schedule.value = await book.request<Schedule>('schedule') }
  catch { scheduleError.value = true }
}
onMounted(loadSchedule)
const failure = ref('')
const requestId = ref(0)
const editing = ref<BudgetPeriod>()
const dialog = ref<'create' | 'rename' | 'period' | 'edit' | 'delete' | 'close' | 'remove'>()
const titles = { create: 'Create budget', rename: 'Edit budget', period: 'New period', edit: 'Edit period', delete: 'Delete budget', close: 'Close period', remove: 'Delete period' }
const name = ref('')
const currency = ref('USD')
const draft = ref<BudgetPeriod>()
const includePeriod = ref(true)
const estimated = ref(false)
const hasDraft = computed(() => dialog.value === 'period' || dialog.value === 'edit' || (dialog.value === 'create' && includePeriod.value))
const draftTotals = computed(() => hasDraft.value && draft.value ? allocationTotals(props.plan.categories, draft.value) : undefined)
const plannedSavings = computed(() => {
  const income = amountInput(draft.value?.earnings ?? '')
  const spending = amountInput(draft.value?.target ?? '')
  return income === null || spending === null ? '' : cash(fromCents(income - spending), currency.value)
})
function clearEstimates() {
  if (!estimated.value || !draft.value) return
  Object.assign(draft.value, { target: '', earnings: '0.00', allocations: [] })
  estimated.value = false
}
watch(currency, clearEstimates)
const totals = computed(() => period.value && allocationTotals(props.plan.categories, period.value))
const fmt = (v: bigint) => cash(fromCents(v), budget.value?.currency)
const metrics = computed(() => {
  if (!period.value || !report.value) return []
  const t = report.value.totals
  return [
    { label: 'Spending target', value: fmt(cents(period.value.target)) },
    { label: 'Spent', value: fmt(cents(t.spending)) },
    { label: 'Remaining', value: fmt(cents(period.value.target) - cents(t.spending)) },
    { label: 'Left for savings', value: fmt(cents(t.net)) },
  ]
})

watch([period, requestId], async ([p], _, onCleanup) => {
  report.value = undefined
  failure.value = ''
  if (!p || !budget.value || p.from > today) return
  const abort = new AbortController()
  onCleanup(() => abort.abort())
  try {
    const data = await book.request<ActivityReport>('activity', undefined, undefined, {
      from: p.from, through: p.through > today ? today : p.through, currency: budget.value.currency,
    }, abort.signal)
    if (!abort.signal.aborted) report.value = data
  }
  catch (e) {
    if (!abort.signal.aborted) failure.value = messageFor(e)
  }
}, { immediate: true })

function open(action: NonNullable<typeof dialog.value>) {
  emit('begin')
  estimated.value = false
  dialog.value = action
  includePeriod.value = true
  name.value = action === 'create' ? '' : budget.value!.name
  currency.value = action === 'create' ? 'USD' : budget.value!.currency
  const previous = action === 'period' ? budget.value?.periods.at(-1) : undefined
  draft.value = action === 'edit' ? structuredClone(period.value!) : {
    ...monthRange(previous?.through ?? today, previous ? 1 : 0),
    target: previous?.target ?? '', earnings: previous?.earnings ?? '0.00', closed: false,
    allocations: previous ? structuredClone(previous.allocations) : [],
  }
}

function editAllocations() {
  emit('begin')
  editing.value = structuredClone(period.value!)
}

async function apply() {
  const plan = structuredClone(props.plan)
  let b = plan.budgets.find(b => b.id === budget.value?.id)
  let nextPeriod = since.value
  if (dialog.value === 'create') {
    b = { id: crypto.randomUUID(), name: name.value, currency: currency.value, periods: [] }
    plan.budgets.push(b)
    nextPeriod = ''
  }
  if (!b) return
  if (dialog.value === 'delete') {
    plan.budgets = plan.budgets.filter(item => item !== b)
    nextPeriod = ''
  }
  else if (dialog.value === 'rename') {
    b.name = name.value
    b.currency = currency.value
  }
  else if (dialog.value === 'period' || (dialog.value === 'create' && includePeriod.value)) {
    b.periods.push(draft.value!)
    nextPeriod = draft.value!.from
  }
  else if (period.value) {
    const index = b.periods.findIndex(p => p.from === period.value!.from)
    if (dialog.value === 'close') b.periods[index]!.closed = true
    if (dialog.value === 'remove') b.periods.splice(index, 1)
    if (dialog.value === 'edit' || editing.value) {
      const change = editing.value ?? draft.value!
      b.periods[index] = change
      nextPeriod = change.from
    }
  }
  const change = editing.value ?? (hasDraft.value ? draft.value : undefined)
  for (const a of change?.allocations ?? []) {
    if (!plan.categories.some(c => c.name === a.category)) plan.categories.push({ name: a.category, parent: '' })
  }
  if (!await props.save(plan)) return
  chosen.value = b.id
  since.value = nextPeriod
  dialog.value = undefined
  editing.value = undefined
}
</script>

<template>
  <section v-if="!editing" class="panel stack">
    <div class="toolbar">
      <label v-if="budget">Budget
        <select :value="budget.id" @change="chosen = ($event.target as HTMLSelectElement).value; since = ''">
          <option v-for="b in plan.budgets" :key="b.id" :value="b.id">{{ b.name }} · {{ b.currency }}</option>
        </select>
      </label>
      <button :disabled="busy || stale" @click="open('create')">Create budget</button>
      <template v-if="budget">
        <button class="secondary" :disabled="busy || stale" @click="open('rename')">Edit budget</button>
        <button class="link danger" :disabled="busy || stale" @click="open('delete')">Delete budget</button>
      </template>
    </div>
    <template v-if="budget">
      <div class="toolbar">
        <label v-if="period">Period
          <select :value="period.from" aria-label="Period" @change="since = ($event.target as HTMLSelectElement).value">
            <option v-for="p in budget.periods" :key="p.from" :value="p.from">{{ p.from }} – {{ p.through }} · {{ p.closed ? 'Closed' : p.from > today ? 'Upcoming' : p.through < today ? 'Past' : 'Active' }}</option>
          </select>
        </label>
        <button class="secondary" :disabled="busy || stale" @click="open('period')">New period</button>
        <template v-if="period && !period.closed">
          <button class="link" :disabled="busy || stale" @click="open('edit')">Edit period</button>
          <button class="link" :disabled="busy || stale" @click="open('close')">Close period</button>
          <button class="link danger" :disabled="busy || stale" @click="open('remove')">Delete period</button>
        </template>
      </div>
      <small v-if="!period">Add a date range and a spending target to start planning.</small>
      <small v-else-if="period.closed">Closed · You can still review actuals as new statements arrive.</small>
    </template>
    <template v-else>
      <h2>Plan your first month</h2>
      <p>Choose a spending target, divide it among categories and compare it with your recorded activity.</p>
    </template>
  </section>
  <template v-if="period && budget && totals">
    <AllocationEditor
      v-if="editing" v-model="editing" :categories="plan.categories" :usage="usage" :currency="budget.currency"
      :busy="busy" :stale="stale" :error="error" @save="apply" @cancel="editing = undefined"
    />
    <template v-else>
      <MetricRow v-if="metrics.length" :items="metrics" />
      <section class="panel stack">
        <div class="row">
          <h2>Category allocations</h2>
          <button v-if="!period.closed" :disabled="busy || stale" @click="editAllocations">Edit allocations</button>
        </div>
        <div class="row">
          <span>Target <strong>{{ cash(period.target, budget.currency) }}</strong></span>
          <span>Allocated <strong>{{ fmt(totals.allocated) }}</strong></span>
          <span>Unallocated <strong>{{ fmt(totals.remaining) }}</strong></span>
        </div>
        <progress v-if="cents(period.target)" aria-label="Allocated" :value="ratio(totals.allocated, cents(period.target))" max="100" />
        <template v-if="period.from > today">
          <p>This period starts on {{ period.from }}. Spending will appear here then.</p>
          <div v-for="a in period.allocations" :key="a.category" class="row"><span>{{ a.category }}</span><strong>{{ cash(a.amount, budget.currency) }}</strong></div>
        </template>
      </section>
      <WorkspaceLink v-if="report" :to="book.link('insights', { budget: budget.id, from: period.from, through: report.period.through, currency: budget.currency, accounts: undefined })">View spending insights</WorkspaceLink>
      <SpendingPace
        v-if="report && report.totals.spendingCount"
        :records="report.records" :from="period.from" :through="report.period.through"
        :end="period.through" :currency="budget.currency" :target="period.target"
      />
      <BudgetPerformance v-if="report" :report="report" :period="period" :categories="plan.categories" :schedule="schedule" />
      <div v-else-if="failure" class="actions"><p class="error" role="alert">{{ failure }}</p><button class="secondary" @click="requestId++">Retry actuals</button></div>
      <p v-else-if="period.from <= today" role="status">Loading actuals…</p>
      <div v-if="report && scheduleError" class="row"><p role="alert">Could not load the bill breakdown.</p><button class="link" @click="loadSchedule">Retry bills</button></div>
    </template>
  </template>
  <EditDialog
    v-if="dialog && draft" :title="titles[dialog]" :busy="busy" :error="error" :disabled="stale || !!draftTotals?.warning"
    :danger="dialog === 'delete' || dialog === 'remove'"
    :submit="dialog === 'rename' ? 'Save budget' : dialog === 'edit' || dialog === 'period' ? 'Save period' : titles[dialog]"
    @cancel="dialog = undefined" @confirm="apply"
  >
    <p v-if="dialog === 'delete'">Delete {{ budget?.name }} and all its periods? Transactions and categories will stay in your workspace.</p>
    <p v-else-if="dialog === 'remove'">Delete the period starting {{ period?.from }} and its allocations?</p>
    <p v-else-if="dialog === 'close'">Closing locks the dates, targets and allocations for {{ period?.from }} – {{ period?.through }}. Later imports can still change spending.</p>
    <template v-if="dialog === 'create' || dialog === 'rename'">
      <label>Budget name<input v-model.trim="name" maxlength="100" required></label>
      <label>Currency<select v-model="currency" :disabled="dialog === 'rename' && !!budget?.periods.length">
        <option v-for="c in currencies" :key="c" :value="c">{{ c }}</option>
      </select></label>
      <label v-if="dialog === 'create'" class="check"><input v-model="includePeriod" type="checkbox"> Add the first period</label>
    </template>
    <template v-if="hasDraft">
      <div class="fields">
        <label>Start date<input v-model="draft.from" type="date" required :max="draft.through"></label>
        <label>End date<input v-model="draft.through" type="date" required :min="draft.from"></label>
      </div>
      <BudgetStarter
        v-if="dialog !== 'edit' && book.accounts.value.some(a => a.included && a.capabilities.activity && a.currency === currency)"
        :start="draft.from" :categories="plan.categories" :currency="currency"
        @use="Object.assign(draft, $event); estimated = true"
      />
      <label>Expected earnings<input v-model.trim="draft.earnings" required inputmode="decimal" pattern="[0-9]{1,16}([.][0-9]{1,2})?"></label>
      <label>Spending target<input v-model.trim="draft.target" required inputmode="decimal" pattern="[0-9]{1,16}([.][0-9]{1,2})?"></label>
      <div v-if="plannedSavings" class="row"><span>Planned savings</span><strong>{{ plannedSavings }}</strong></div>
      <div v-if="estimated" class="row" role="status">
        <small>Estimates applied to the draft.</small>
        <button class="link" type="button" @click="clearEstimates">Clear estimates</button>
      </div>
      <template v-if="draft.allocations.length && draftTotals">
        <details>
          <summary>{{ countLabel(draft.allocations.length, 'allocation') }} · {{ cash(fromCents(draftTotals.allocated), currency) }}</summary>
          <div v-for="a in draft.allocations" :key="a.category" class="row">
            <span>{{ a.category }}</span><strong>{{ cash(a.amount, currency) }}</strong>
          </div>
        </details>
        <small v-if="dialog === 'period' && !estimated">Starts with the last period’s allocations. Edit them after saving.</small>
        <small v-if="dialog === 'create' && estimated">New categories will be saved with this budget.</small>
        <button v-if="dialog !== 'edit'" class="link" type="button" @click="draft.allocations = []">Clear allocations</button>
        <p v-if="draft.target && draftTotals.warning" class="error" role="alert">{{ draftTotals.warning }}</p>
      </template>
    </template>
  </EditDialog>
</template>

<style scoped>
progress { width: 100%; height: 10px; accent-color: var(--green); }
@media (max-width: 700px) {
  .penny .toolbar label { flex-basis: 100%; }
}
</style>
