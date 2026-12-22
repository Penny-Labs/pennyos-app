import type { FlowRecord } from './reports'
import type { RecurringItem } from './schedule'
import { addDays, plannedCount } from './schedule.ts'
import { monthRange } from './planning.ts'
import { cents, magnitude, spendingBy } from './ledger.ts'

export function compareDates(from: string, through: string) {
  const calendar = monthRange(from)
  if (calendar.from === from && calendar.through === through) return monthRange(from, -1)
  const days = 1 + Math.round((Date.parse(through) - Date.parse(from)) / 86400000)
  const previous = addDays(from, -days)
  return previous < '0001-01-01' ? undefined : { from: previous, through: addDays(from, -1) }
}

export function isBill(row: FlowRecord, scheduled: RecurringItem[]) {
  if (row.treatment !== 'spending') return false
  if (/^(bills?( & utilities)?|subscriptions?|utilities)$/i.test(row.entry.category)) return true
  const name = row.entry.description.trim().toLowerCase().replace(/\s+/g, ' ')
  const merchant = name.replace(/\s+(?:(?:ref(?:erence)?|order|txn)[: #]*[a-z0-9-]{5,}|#[0-9]{5,}|[0-9]{2}[/][0-9]{2}(?:[/][0-9]{2,4})?)$/i, '')
  return scheduled.some(item => item.kind !== 'income' && item.status !== 'dismissed' && item.currency === row.entry.currency
    && (!item.accountId || item.accountId === row.accountId)
    && (item.name.toLowerCase() === name || (item.match || item.name.toLowerCase()) === merchant))
}

export function billBudget(records: FlowRecord[], items: RecurringItem[], from: string, through: string, target: bigint) {
  const plans = items.filter(i => i.kind !== 'income').map((item) => {
    const count = plannedCount(item, from, through)
    return { item, count, amount: BigInt(count) * cents(item.amount) }
  }).filter(line => line.count > 0)
  const planned = plans.reduce((sum, line) => sum + line.amount, 0n)
  const bills: FlowRecord[] = []
  const other: FlowRecord[] = []
  let actual = 0n
  let flexible = 0n
  for (const row of records) {
    if (row.treatment !== 'spending') continue
    if (isBill(row, items)) {
      bills.push(row)
      actual += cents(row.contribution!)
    }
    else {
      other.push(row)
      flexible += cents(row.contribution!)
    }
  }
  return {
    plans,
    rows: [
      { name: 'Bills and subscriptions', planned, spent: actual, records: bills },
      { name: 'Other spending', planned: target - planned, spent: flexible, records: other },
    ],
  }
}

export function comparisons(records: FlowRecord[], previous: FlowRecord[]) {
  const key = (row: FlowRecord) => row.entry.category
  const byName = new Map(spendingBy(previous, key).map(item => [item.name, item]))
  const current = spendingBy(records, key).map((item) => {
    const past = byName.get(item.name)
    const before = past?.amount ?? 0n
    byName.delete(item.name)
    return { ...item, before, priorCount: past?.count ?? 0, change: item.amount - before }
  })
  for (const [name, past] of byName) {
    current.push({ name, before: past.amount, priorCount: past.count, amount: 0n, change: -past.amount, count: 0 })
  }
  return current.sort((a, b) => Number(magnitude(b.change) - magnitude(a.change)) || a.name.localeCompare(b.name))
}

export function projectedSpending(actual: string, from: string, through: string, end: string) {
  const days = (date: string) => BigInt(1 + Math.round((Date.parse(date) - Date.parse(from)) / 86400000))
  return cents(actual) * days(end) / days(through)
}

export interface FlowLink {
  from: string
  to: string
  amount: bigint
}

interface Amount { name: string, amount: bigint }

function descending(a: Amount, b: Amount) {
  return Number(b.amount - a.amount) || a.name.localeCompare(b.name)
}

// Aggregate only the long tail, never lose its money. Distinct internal
// names keep a category called "Income" or "Spending" from forming a cycle.
function branches(rows: Amount[], limit: number, prefix: string, other: string) {
  const sorted = rows.filter(item => item.amount > 0n).sort(descending)
  const result = sorted.slice(0, limit).map(({ name, amount }) => ({ name: prefix + name, amount }))
  const rest = sorted.slice(limit).reduce((sum, row) => sum + row.amount, 0n)
  if (rest) result.push({ name: other, amount: rest })
  return result
}

export function categoryFlow(income: Amount[], spending: Amount[]) {
  const links: FlowLink[] = []
  const paid = branches(spending, 6, 'Spent · ', 'Other expenses')
  const total = paid.reduce((sum, item) => sum + item.amount, 0n)
  const refunds = spending.reduce((sum, row) => sum + (row.amount < 0n ? -row.amount : 0n), 0n)
  let balance = refunds - total
  for (const { name, amount } of branches(income, 4, 'Source · ', 'Other income')) {
    links.push({ from: name, to: 'Cash flow', amount })
    balance += amount
  }
  if (refunds) links.push({ from: 'Net refunds', to: 'Cash flow', amount: refunds })
  if (balance < 0n) links.push({ from: 'Shortfall', to: 'Cash flow', amount: -balance })
  if (total) links.push({ from: 'Cash flow', to: 'Spending', amount: total })
  if (balance > 0n) links.push({ from: 'Cash flow', to: 'Left over', amount: balance })
  for (const { name, amount } of paid) links.push({ from: 'Spending', to: name, amount })
  return links
}

export function flowLinks(records: FlowRecord[]) {
  const income = new Map<string, bigint>()
  for (const row of records) {
    if (row.treatment !== 'income') continue
    const name = row.entry.category
    income.set(name, (income.get(name) ?? 0n) + cents(row.contribution!))
  }
  return categoryFlow(Array.from(income, ([name, amount]) => ({ name, amount })), spendingBy(records, r => r.entry.category))
}

// Use actual positive purchase portions. A refund cannot be assigned to a
// specific purchase from a merchant name, so keep it in the net flow only.
export function purchaseLinks(records: FlowRecord[]) {
  const paid = records.filter(row => row.treatment === 'spending' && cents(row.contribution!) > 0n)
  const categories = spendingBy(paid, r => r.entry.category)
  const merchants = spendingBy(paid, r => r.entry.description)
  const leading = (rows: Amount[]) => new Set(rows.slice(0, 6).map(row => row.name))
  const categoryNames = leading(categories)
  const merchantNames = leading(merchants)
  const links: FlowLink[] = branches(categories, 6, 'Spent · ', 'Other expenses')
    .map(({ name, amount }) => ({ from: 'Purchases', to: name, amount }))
  const destinations = new Map<string, Map<string, bigint>>()
  for (const row of paid) {
    const { category, description } = row.entry
    const from = categoryNames.has(category) ? 'Spent · ' + category : 'Other expenses'
    const to = merchantNames.has(description) ? 'Merchant · ' + description : 'Other merchants'
    const outgoing = destinations.get(from) ?? new Map<string, bigint>()
    outgoing.set(to, (outgoing.get(to) ?? 0n) + cents(row.contribution!))
    destinations.set(from, outgoing)
  }
  for (const [from, items] of destinations) {
    for (const [to, amount] of items) links.push({ from, to, amount })
  }
  return links
}

export function flowLabel(id: string) {
  if (id === 'Source · ') return 'Income'
  return id.replace(/^(Source|Spent|Merchant) · /, '') || 'Uncategorized'
}
