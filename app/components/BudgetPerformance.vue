<script setup lang="ts">
import type { BudgetPeriod, Category } from '~/utils/planning'
import type { ActivityReport, FlowRecord } from '~/utils/reports'
import type { Schedule } from '~/utils/schedule'

const props = defineProps<{ period: BudgetPeriod, categories: Category[], report: ActivityReport, schedule?: Schedule }>()
const portions = computed(() => allocatedRows(props.report.records))
const results = computed(() => budgetResults(props.categories, props.period, portions.value))
const totals = computed(() => props.report.totals)
const money = (amount: bigint) => cash(fromCents(amount), props.report.period.currency)
const target = computed(() => cents(props.period.target))
const income = computed(() => cents(props.period.earnings))
const book = useBook()
const bills = computed(() => {
  if (!props.schedule) return
  const p = props.report.period
  const all = p.accountIds.length === book.accounts.value.length
  const eligible = props.schedule.items.filter(i => i.currency === p.currency
    && (i.accountId ? p.accountIds.includes(i.accountId) && book.byId.value.get(i.accountId)?.included : all))
  return billBudget(portions.value, eligible, props.period.from, props.period.through, target.value)
})
const spending = computed(() => {
  const parents = new Map(props.categories.map(c => [c.name, c.parent]))
  const allocations = new Set(props.period.allocations.map(a => a.category))
  const groups = new Map<string, FlowRecord[]>()
  function add(key: string, record: FlowRecord) {
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(record)
  }
  for (const row of portions.value) {
    if (row.treatment !== 'spending') continue
    const category = row.entry.category
    const parent = parents.get(category) || category
    if (parent !== category) add(category, row)
    add(allocations.has(parent) ? parent : '', row)
  }
  return groups
})
const breakdown = shallowRef<{ name: string, records: FlowRecord[] }>()
function open(name: string, records: FlowRecord[]) {
  breakdown.value = { name, records }
}
watch(() => props.report, () => { breakdown.value = undefined })
</script>

<template>
  <section class="panel stack" aria-label="Budget performance">
    <div class="row">
      <h2>Budget performance</h2>
      <WorkspaceLink :to="book.link('transactions', { from: report.period.from, through: report.period.through, currency: report.period.currency, accounts: undefined })">View transactions</WorkspaceLink>
    </div>
    <p v-if="totals.unsupportedFx || totals.excluded || totals.uncertain || totals.pending || totals.ignored" class="notice">{{ activityWarnings(totals) }}. These entries don’t count toward this budget.</p>
    <small>{{ report.period.from }} – {{ report.period.through }} · All included {{ report.period.currency }} accounts · Expenses less refunds</small>
    <div class="performance">
      <table>
        <caption class="sr-only">Planned versus actual in {{ report.period.currency }}</caption>
        <thead><tr><th>Category</th><th class="number">Planned</th><th class="number">Actual</th><th class="number">Remaining</th></tr></thead>
        <tbody>
          <tr>
            <td>Earnings</td><td class="number">{{ money(income) }}</td><td class="number">{{ money(cents(totals.income)) }}</td>
            <td class="number">{{ money(income - cents(totals.income)) }}</td>
          </tr>
          <tr v-for="row in results" :key="row.name" :class="{ child: row.child }">
            <td>
              <button v-if="spending.has(row.name)" class="link" @click="open(row.name || 'Everything else', spending.get(row.name)!)">{{ row.name || 'Everything else' }}</button>
              <span v-else>{{ row.name || 'Everything else' }}</span>
              <small v-if="row.child">Part of parent</small>
              <progress v-if="row.planned" max="100" :value="Math.min(100, Math.max(0, ratio(row.spent, row.planned)))" :aria-label="row.name || 'Everything else'" />
            </td>
            <td class="number">{{ money(row.planned) }}</td>
            <td class="number">{{ money(row.spent) }}<small v-if="row.planned">{{ ratio(row.spent, row.planned) }}%</small></td>
            <td class="number" :class="{ error: row.spent > row.planned }">{{ money(row.planned - row.spent) }}<small v-if="row.spent > row.planned">Over budget</small></td>
          </tr>
          <tr class="total">
            <td>Spending budget</td><td class="number">{{ money(target) }}</td><td class="number">{{ money(cents(totals.spending)) }}</td>
            <td class="number">{{ money(target - cents(totals.spending)) }}</td>
          </tr>
          <tr>
            <td>Left for savings</td><td class="number">{{ money(income - target) }}</td><td class="number">{{ money(cents(totals.net)) }}</td>
            <td class="number">{{ money(income - target - cents(totals.net)) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <small>Parent totals include their subcategories. Everything else includes uncategorized spending and categories without an allocation.</small>
    <template v-if="bills">
      <div class="row">
        <h3>Bills and other spending</h3>
        <WorkspaceLink :to="book.link('recurring', { tab: 'all' })">Manage recurring items</WorkspaceLink>
      </div>
      <div class="performance">
        <table>
          <caption class="sr-only">Bills and other spending</caption>
          <thead><tr><th>Spending</th><th class="number">Planned</th><th class="number">Actual</th><th class="number">Remaining</th></tr></thead>
          <tbody>
            <tr v-for="row in bills.rows" :key="row.name">
              <td>
                <button v-if="row.records.length" class="link" @click="open(row.name, row.records)">{{ row.name }}</button>
                <span v-else>{{ row.name }}</span>
              </td>
              <td class="number">{{ money(row.planned) }}</td>
              <td class="number">{{ money(row.spent) }}</td>
              <td class="number" :class="{ error: row.spent > row.planned }">{{ money(row.planned - row.spent) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <small>This is another view of the same spending target. Planned bills use your current schedule for the full period. Actual bills include matching payments and the Bills, Utilities and Subscriptions categories.</small>
      <details v-if="bills.plans.length">
        <summary>How planned bills add up</summary>
        <div v-for="line in bills.plans" :key="line.item.id" class="row entry">
          <WorkspaceLink :to="book.link('recurring', { item: line.item.id })">{{ line.item.name }}</WorkspaceLink>
          <small>{{ line.count }} × {{ cash(line.item.amount, line.item.currency) }}</small>
          <strong>{{ money(line.amount) }}</strong>
        </div>
      </details>
      <p v-else class="muted">No bills scheduled for this period. Add a recurring item to reserve part of the target for bills.</p>
    </template>
  </section>
  <BudgetEntries v-if="breakdown" :name="breakdown.name" :records="breakdown.records" @close="breakdown = undefined" />
</template>

<style scoped>
.penny td button.link { text-align: left; padding: 0; min-height: 26px; font-size: inherit; }
.child { color: var(--muted); font-size: 14px; }
.child td:first-child { padding-left: 16px; }
.total { font-weight: 650; }
progress { display: block; margin-top: 8px; width: 90%; height: 7px; accent-color: var(--green); }
@media (max-width: 620px) {
  .performance thead { position: absolute; clip-path: inset(50%); height: 1px; width: 1px; overflow: hidden; }
  .performance tr { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-block-start: 1px solid var(--line); padding-block: 12px; gap: 8px; }
  .penny .performance td { padding: 0; border: 0; font-size: 13px; }
  .performance td:first-child { grid-column: 1/-1; font-weight: 650; }
  .performance td.number::before { font-size: 12px; color: var(--muted); font-weight: 400; display: block; }
  .performance td:nth-child(2)::before { content: "Planned"; }
  .performance td:nth-child(3)::before { content: "Actual"; }
  .performance td:nth-child(4)::before { content: "Remaining"; }
  .performance progress { width: 100%; }
}
</style>
