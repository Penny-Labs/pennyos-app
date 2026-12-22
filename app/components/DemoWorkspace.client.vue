<script setup lang="ts">
import type { FlowRecord } from '~/utils/reports'
import type { RecurringItem } from '~/utils/schedule'

// No workspace context or API transport. Navigation only selects a section
// of this component, and leaving the page drops all of its state.
const pages = {
  overview: 'Overview', transactions: 'Transactions', insights: 'Insights',
  budgets: 'Budgets', recurring: 'Recurring', forecast: 'Forecast',
}
const route = useRoute()
const page = computed(() => {
  const key = route.query.page
  return typeof key === 'string' && Object.hasOwn(pages, key) ? key as keyof typeof pages : 'overview'
})
const section = (page: keyof typeof pages) => ({ path: '/demo', query: { page } })
const today = todayUTC()
const records = ref(demoActivity(today))
const plans = ref(demoSchedule(today))
const menu = ref(false)
const category = ref('')
const limit = ref('2700.00')
const draft = ref<FlowRecord>()
const bill = ref<RecurringItem>()
const heading = ref<HTMLElement>()
const links = computed(() => flowLinks(records.value))
const purchases = computed(() => purchaseLinks(records.value))
const summary = computed(() => flowSummary(records.value))
const history = computed(() => demoHistory(records.value, today))
const fmt = (n: bigint) => cash(fromCents(n))
const byCategory = computed(() => spendingBy(records.value, r => r.entry.category))
const target = computed(() => amountInput(limit.value))
const upcomingBills = computed(() => upcoming(plans.value, today, addDays(today, 29)))
const samples = [
  { name: 'Everyday checking', amount: 352418n }, { name: 'Reserve savings', amount: 780000n },
  { name: 'Retirement', amount: 2750000n }, { name: 'Travel card', amount: -61270n },
]
const balances = ref(structuredClone(samples))
const balance = ref<{ name: string, value: string, debt: boolean }>()
const startingCash = computed(() => balances.value[0]!.amount + balances.value[1]!.amount)
const netWorth = computed(() => balances.value.reduce((sum, item) => sum + item.amount, 0n))
const metrics = computed(() => [
  { label: 'Net worth', value: fmt(netWorth.value) },
  { label: 'Income', value: fmt(summary.value.income), tone: 'positive' as const },
  { label: 'Spent', value: fmt(summary.value.spending) },
  { label: 'Net flow', value: fmt(summary.value.net) },
])
const model = computed(() => project({
  cash: startingCash.value, income: summary.value.income, fixed: 0n, variable: target.value ?? summary.value.spending,
  trading: 0n, start: today, months: 12, buffer: 200000n, volatility: 20,
}))
watch(page, async () => {
  menu.value = false
  draft.value = bill.value = balance.value = undefined
  if (page.value !== 'transactions') category.value = ''
  await nextTick()
  heading.value?.focus()
})

function edit(row: FlowRecord) { draft.value = structuredClone(toRaw(row)) }
function updateEntry() {
  const row = draft.value!
  row.treatment = row.details.ignored ? 'ignored' : row.entry.kind === 'income' ? 'income' : 'spending'
  records.value = records.value.map(r => r.id === row.id ? row : r)
  draft.value = undefined
}
function updateBalance() {
  const item = balance.value!
  const line = balances.value.find(b => b.name === item.name)!
  line.amount = cents(item.value) * (item.debt ? -1n : 1n)
  balance.value = undefined
}
function updateBill() {
  plans.value = plans.value.map(item => item.id === bill.value!.id ? bill.value! : item)
  bill.value = undefined
}
function filter(name: string) {
  category.value = name
  void navigateTo(section('transactions'))
}
function reset() {
  balances.value = structuredClone(samples)
  records.value = demoActivity(today)
  plans.value = demoSchedule(today)
  limit.value = '2700.00'
  category.value = ''
  void navigateTo('/demo')
}
</script>

<template>
  <a href="#main-content" class="skip-link">Skip to content</a>
  <div class="shell" @keydown.esc="menu = false">
    <aside>
      <PennyBrand />
      <small>Demo mode</small>
      <button class="secondary menu" :aria-expanded="menu" aria-controls="demo-nav" @click="menu = !menu">Menu</button>
      <nav id="demo-nav" :class="{ expanded: menu }" aria-label="Demo">
        <NuxtLink v-for="(name, key) in pages" :key="key" :to="section(key)" :aria-current="key === page ? 'page' : undefined" @click="menu = false">
          <WorkspaceIcon :name="key" />{{ name }}
        </NuxtLink>
      </nav>
    </aside>
    <main id="main-content" tabindex="-1" class="canvas stack">
      <div class="row">
        <h1 ref="heading" tabindex="-1">{{ pages[page] }}</h1>
        <div class="actions">
          <button class="link" @click="reset">Reset demo</button>
          <NuxtLink class="action-link" to="/" no-prefetch>Exit demo</NuxtLink>
        </div>
      </div>
      <p class="notice">Fictional records · Changes stay in this tab until you reload or exit. Sign in to import a statement or save your own records.</p>
      <template v-if="page === 'overview' || page === 'insights'">
        <small>Account balances today · Activity over the last 30 days · USD</small>
        <MetricRow :items="metrics" />
        <div v-if="page === 'overview'" class="columns">
          <section class="panel stack">
            <h2>Account balances</h2>
            <div v-for="(line, index) in balances" :key="line.name" class="row entry">
              <button class="link" @click="balance = { name: line.name, value: fromCents(magnitude(line.amount)), debt: samples[index]!.amount < 0n }">{{ line.name }}</button>
              <strong>{{ fmt(line.amount) }}</strong>
            </div>
            <small>Choose an account to change its balance and see net worth update. Checking and savings also set your starting cash in Forecast.</small>
          </section>
          <section v-if="links.length" class="panel stack">
            <h2>Cash flow over time</h2>
            <CashTimeline :history="history" />
          </section>
        </div>
        <LazySpendingFlow v-if="links.length" :links="links" :purchases="page === 'insights' ? purchases : undefined" currency="USD" />
        <div class="columns">
          <DistributionRing v-if="byCategory.length" title="Spending by category" :items="byCategory" interactive @select="filter" />
          <SpendingTrend v-if="page === 'insights'" :records="records" :monthly="false" currency="USD" />
          <section v-else class="panel stack">
            <div class="row"><h2>Up next</h2><NuxtLink :to="section('recurring')">View calendar</NuxtLink></div>
            <div v-for="{ item, date } in upcomingBills.slice(0, 4)" :key="item.id + date" class="row entry">
              <div><button class="link" @click="bill = { ...item }">{{ item.name }}</button><small>{{ date }} · {{ recurringKinds[item.kind] }}</small></div>
              <strong :class="{ positive: item.kind === 'income' }">{{ cash((item.kind === 'income' ? '' : '-') + item.amount) }}</strong>
            </div>
          </section>
        </div>
        <section class="panel stack">
          <div class="row"><h2>Recent transactions</h2><NuxtLink :to="section('transactions')">View all</NuxtLink></div>
          <div v-for="row in records.slice(0, 5)" :key="row.id" class="row entry">
            <div><button class="link" @click="edit(row)">{{ row.entry.description }}</button><small>{{ row.entry.date }} · {{ row.entry.category }}{{ row.details.ignored ? ' · Ignored' : '' }}</small></div>
            <strong>{{ cash(row.entry.amount) }}</strong>
          </div>
        </section>
      </template>
      <DemoLedger v-else-if="page === 'transactions'" v-model:category="category" :rows="records" @edit="edit" />
      <template v-else-if="page === 'recurring'">
        <BillCalendar :items="plans" @edit="bill = { ...$event }" />
      </template>
      <template v-else>
        <section class="panel stack">
          <div class="row">
            <h2>Monthly plan</h2>
            <NuxtLink :to="section(page === 'budgets' ? 'forecast' : 'budgets')">{{ page === 'budgets' ? 'See forecast' : 'See budget' }}</NuxtLink>
          </div>
          <div class="fields form">
            <label>Spending target (USD)<input v-model.trim="limit" inputmode="decimal"></label>
          </div>
          <p v-if="target === null" role="alert" class="error">Use a positive amount with up to two decimal places.</p>
          <template v-else>
            <div class="row">
              <span>Spent in 30 days · {{ fmt(summary.spending) }}</span>
              <strong :class="{ error: summary.spending > target }">{{ fmt(target - summary.spending) }} remaining</strong>
            </div>
            <progress v-if="target" aria-label="Spending target used" max="100" :value="Math.min(100, ratio(summary.spending, target))" />
            <small>With {{ fmt(summary.income) }} in income, this target leaves {{ fmt(summary.income - target) }} each month.</small>
          </template>
        </section>
        <div v-if="page === 'budgets' && byCategory.length" :class="{ 'columns panels': target !== null }">
          <SpendingPace
            v-if="target !== null" :records="records" :from="addDays(today, -29)" :through="today" :end="today"
            :target="fromCents(target)" currency="USD"
          />
          <DistributionRing title="Spending by category" :items="byCategory" interactive @select="filter" />
        </div>
        <section v-if="page === 'forecast' && target !== null" class="panel stack">
          <h2>Cash over 12 months</h2>
          <p>Starting from checking and savings, the base case uses the last 30 days of income and your monthly target. Try changing the target above.</p>
          <LazyProjectionChart :points="model.results" />
          <details>
            <summary>Monthly cash balances</summary>
            <div v-for="row in model.results" :key="row.date" class="row entry"><span>{{ row.date.slice(0, 7) }}</span><strong>{{ fmt(row.base) }}</strong></div>
          </details>
        </section>
      </template>
      <EditDialog v-if="balance" :title="balance.name" :busy="false" submit="Update demo" @confirm="updateBalance" @cancel="balance = undefined">
        <label>{{ balance.debt ? 'Amount owed' : 'Balance' }} (USD)<input v-model.trim="balance.value" required inputmode="decimal" pattern="[0-9]{1,16}([.][0-9]{1,2})?"></label>
        <small>This changes the balance shown today. The transactions stay the same.</small>
      </EditDialog>
      <EditDialog v-if="draft" :title="draft.entry.description" :busy="false" submit="Update demo" @confirm="updateEntry" @cancel="draft = undefined">
        <p>{{ draft.entry.date }} · {{ cash(draft.entry.amount) }}</p>
        <label>Category<input v-model.trim="draft.entry.category" required maxlength="80" list="demo-categories"></label>
        <datalist id="demo-categories"><option v-for="name in commonCategories" :key="name">{{ name }}</option></datalist>
        <label class="check"><input v-model="draft.details.ignored" type="checkbox"> Ignore in reports</label>
      </EditDialog>
      <EditDialog v-if="bill" :title="bill.name" :busy="false" submit="Update demo" @confirm="updateBill" @cancel="bill = undefined">
        <label>Amount (USD)<input v-model.trim="bill.amount" required inputmode="decimal" pattern="[0-9]{1,16}([.][0-9]{1,2})?"></label>
        <label>Frequency<select v-model="bill.frequency"><option v-for="(name, key) in frequencies" :key="key" :value="key">{{ name }}</option></select></label>
        <small>Changes update the calendar in this tab.</small>
      </EditDialog>
    </main>
  </div>
</template>

<style scoped>
.penny nav a { gap: 12px; }
.penny .columns > section { justify-content: space-between; }
.penny .columns > section:only-child { grid-column: 1 / -1; }
.penny .entry button { min-height: 32px; text-align: left; padding: 0; }
progress { width: 100%; height: 9px; accent-color: var(--green); }
.penny .fields { align-items: stretch; max-width: 350px; }
@media (min-width: 1051px) {
  .penny aside { position: sticky; top: 0; height: 100dvh; }
  .penny aside small { padding-inline: 12px; }
}
</style>
