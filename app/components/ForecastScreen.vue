<script setup lang="ts">
import type { Account } from '~/utils/finance'
import type { ActivityReport } from '~/utils/reports'
import type { Schedule } from '~/utils/schedule'
import type { Assumptions, Scenario } from '~/utils/forecast'

const book = useBook()
const today = todayUTC()
const from = monthRange(today, -3).from
const through = monthRange(today, -1).through
const trade = ref<Scenario>('base')
const months = ref(12)
const volatility = ref(30)
const loading = ref(false)
const error = ref('')
const notes = ref('')
const debt = ref<string | null>(null)
const fields = { cash: 'Starting cash', buffer: 'Safety buffer', income: 'Monthly income', fixed: 'Fixed expenses', variable: 'Variable expenses', trading: 'Trading gain or loss' }
const initial = { cash: '', buffer: '0.00', income: '0.00', fixed: '0.00', variable: '0.00', trading: '0.00' }
const values = reactive({ ...initial })
const dollars = (value: bigint) => cash(fromCents(value))
const inputs = computed<Assumptions | undefined>(() => {
  const draft = {} as Record<keyof typeof fields, bigint>
  for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
    const amount = values[key]
    if (!/^-?[0-9]{1,18}([.][0-9]{1,2})?$/.test(amount)) return
    draft[key] = cents(amount)
    if (!['trading', 'cash'].includes(key) && draft[key] < 0n) return
  }
  return { ...draft, start: today, months: months.value, volatility: volatility.value }
})
const model = computed(() => inputs.value ? project(inputs.value) : null)
const metrics = computed(() => {
  const p = model.value
  if (!p || !inputs.value) return []
  return [
    { label: 'Runway cash', value: dollars(inputs.value.cash) },
    { label: 'Base net / month', value: dollars(p.net) },
    { label: 'Below buffer', value: p.runway < 0 ? 'Beyond ' + months.value + ' mo' : p.runway === 0 ? 'Now' : 'Month ' + p.runway },
    { label: 'Breach probability', value: Math.round(p.breached * 1000 / p.runs) / 10 + '%', hint: p.breached + ' of ' + p.runs + ' simulations' },
    { label: 'Debt exposure', value: cash(debt.value), hint: 'Known USD balances' },
  ]
})
const drivers = computed(() => inputs.value && monthlyDrivers(inputs.value, trade.value))

function reset() {
  months.value = 12
  volatility.value = 30
  trade.value = 'base'
  Object.assign(values, initial)
}

async function load(refresh = false) {
  loading.value = true
  error.value = ''
  try {
    const [activity, balances, schedule, accounts] = await Promise.all([
      book.request<ActivityReport>('activity', undefined, undefined, { from, through }),
      book.request<ActivityReport>('activity', undefined, undefined, { from: today, through: today }),
      book.request<Schedule>('schedule'),
      refresh ? book.request<Account[]>('accounts') : book.accounts.value,
    ])
    book.accounts.value = accounts
    const banks = accounts.filter(a => a.kind === 'bank' && a.included && a.currency === 'USD')
    const known = banks.filter(a => a.balance !== null)
    const regular = allocatedRows(activity.records).filter(r => r.treatment === 'income' || r.treatment === 'spending')
    const seen = new Set(regular.map(r => r.entry.date.slice(0, 7))).size
    const divisor = BigInt(seen || 1)
    const fixed = regular.filter(r => isBill(r, schedule.items)).reduce((sum, row) => sum + cents(row.contribution!), 0n)
    const other = cents(activity.totals.spending) - fixed
    initial.cash = known.length ? fromCents(known.reduce((sum, a) => sum + cents(a.balance!), 0n)) : ''
    initial.income = fromCents(cents(activity.totals.income) / divisor)
    initial.fixed = fromCents(fixed < 0n ? 0n : fixed / divisor)
    initial.variable = fromCents(other < 0n ? 0n : other / divisor)
    initial.buffer = schedule.thresholds.minimumCash ?? '0.00'
    debt.value = balances.debts.length ? balances.grossDebt : '0.00'
    notes.value = known.length + ' of ' + banks.length + ' USD bank balances known' + (known.some(a => a.stale) ? ' · Some balances are stale' : '')
      + '. ' + (seen ? 'Flow averages use ' + countLabel(seen, 'month') + ' with recorded income or spending between ' + from + ' and ' + through + '.'
        : 'No classified flows in the last three complete months. Enter the monthly amounts below.')
    reset()
  }
  catch (e) { error.value = messageFor(e) }
  finally { loading.value = false }
}
onMounted(() => load())
</script>

<template>
  <div class="row">
    <div><p>What happens to your cash if income or expenses change?</p><small>Illustrative USD scenarios · No records are changed.</small></div>
    <div class="actions">
      <button class="secondary" :disabled="loading" @click="reset">Reset assumptions</button>
      <button class="link" :disabled="loading" @click="load(true)">Refresh</button>
    </div>
  </div>
  <p v-if="loading" role="status">Reading balances and recent spending…</p>
  <p v-else-if="error" role="alert" class="error">{{ error }}</p>
  <template v-else>
    <MetricRow v-if="metrics.length" :items="metrics" />
    <div class="forecast-grid">
      <section class="panel form" aria-label="Assumptions">
        <h2>Assumptions</h2>
        <small>{{ notes }}</small>
        <label>Horizon · {{ months }} months<input v-model.number="months" type="range" min="3" max="36"></label>
        <div class="fields">
          <label v-for="(label, key) in fields" :key="key">{{ label }}
            <input v-model.trim="values[key]" inputmode="decimal" required placeholder="Enter amount">
          </label>
        </div>
        <label>Trading volatility · {{ volatility }}%<input v-model.number="volatility" type="range" min="0" max="150" step="5"></label>
        <small>Use monthly values. Enter an expected gain or a negative loss. Include loan payments in expenses if applicable.</small>
        <p v-if="!inputs" class="notice" role="status">Fill all amounts to see the forecast. Only starting cash and trading results can be negative. Use up to two decimal places.</p>
      </section>
      <section v-if="model" class="panel stack" aria-label="Runway projection">
        <h2>Runway projection</h2>
        <LazyProjectionChart :points="model.results" />
        <p>Base cash after {{ months }} months · <strong>{{ dollars(model.results.at(-1)!.base) }}</strong></p>
        <details>
          <summary>Monthly cash by scenario</summary>
          <table>
            <thead><tr><th>Month</th><th class="number">Base</th><th class="number">Optimistic</th><th class="number">Stress</th></tr></thead>
            <tbody><tr v-for="row in model.results" :key="row.date">
              <td>{{ row.date.slice(0, 7) }}</td>
              <td v-for="(_, key) in scenarios" :key="key" class="number" :class="{ error: row[key] < row.buffer }">{{ dollars(row[key]) }}</td>
            </tr></tbody>
          </table>
        </details>
      </section>
    </div>
    <div v-if="inputs && model && drivers" class="columns panels">
      <section class="panel stack">
        <div class="row"><h2>Monte Carlo distribution</h2><small>{{ model.runs }} runs</small></div>
        <LazyProjectionChart :points="model.results" bands />
        <small>Each path varies monthly income by 4% and variable expenses by 8% standard deviation. Trading uses the selected volatility. Fixed expenses stay constant. A breach counts a path falling below the buffer at least once, including today.</small>
        <details>
          <summary>Monthly ranges</summary>
          <table>
            <thead><tr><th>Month</th><th class="number">Median</th><th class="number">25th–75th</th><th class="number">10th–90th</th></tr></thead>
            <tbody><tr v-for="row in model.results" :key="row.date">
              <td>{{ row.date.slice(0, 7) }}</td><td class="number">{{ dollars(row.p50) }}</td>
              <td class="number">{{ dollars(row.p25) }} – {{ dollars(row.p75) }}</td>
              <td class="number">{{ dollars(row.p10) }} – {{ dollars(row.p90) }}</td>
            </tr></tbody>
          </table>
        </details>
      </section>
      <section class="panel stack">
        <h2>Monthly drivers</h2>
        <div class="actions switch-view">
          <button v-for="(s, key) in scenarios" :key="key" class="secondary" :aria-pressed="trade === key" @click="trade = key">{{ s.name }}</button>
        </div>
        <div class="row"><span>Income</span><strong>{{ dollars(drivers.income) }}</strong></div>
        <div class="row"><span>Expenses</span><strong>{{ dollars(-drivers.expenses) }}</strong></div>
        <div class="row"><span>Trading gain or loss</span><strong>{{ dollars(drivers.trading) }}</strong></div>
        <div class="row entry"><span>Net per month</span><strong>{{ dollars(drivers.net) }}</strong></div>
        <h3>Scenario multipliers</h3>
        <table>
          <thead><tr><th>Scenario</th><th class="number">Income</th><th class="number">Expenses</th><th class="number">Trading</th></tr></thead>
          <tbody><tr v-for="(s, key) in scenarios" :key="key">
            <td>{{ s.name }}</td><td class="number">{{ s.income }}%</td><td class="number">{{ s.expenses }}%</td>
            <td class="number">{{ inputs.trading < 0n ? { base: 100, optimistic: 65, stress: 140 }[key] : s.trading }}%</td>
          </tr></tbody>
        </table>
      </section>
    </div>
  </template>
</template>

<style scoped>
.forecast-grid { display: grid; grid-template-columns: minmax(314px, .9fr) minmax(0, 1.5fr); gap: var(--gap); align-items: start; }
.penny input[type=range] { padding: 0; min-height: 24px; accent-color: var(--green); }
@media (max-width: 950px) { .forecast-grid { grid-template-columns: minmax(0, 1fr); } }
</style>
