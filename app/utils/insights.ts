import type { FlowRecord } from './reports'
import type { RecurringItem } from './schedule'
import { addDays } from './schedule.ts'
import { monthRange } from './planning.ts'
import { cents, spendingBy } from './ledger.ts'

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
  const name = row.entry.description.toLowerCase()
  return scheduled.some(item => item.kind !== 'income' && item.status !== 'dismissed'
    && (!item.accountId || item.accountId === row.accountId)
    && (item.name.toLowerCase() === name || (!!item.match && name.startsWith(item.match))))
}

export function comparisons(records: FlowRecord[], previous: FlowRecord[]) {
  const key = (row: FlowRecord) => row.entry.category
  const byName = new Map(spendingBy(previous, key).map(item => [item.name, item.amount]))
  const current = spendingBy(records, key).map((item) => {
    const before = byName.get(item.name) ?? 0n
    byName.delete(item.name)
    return { ...item, before, change: item.amount - before }
  })
  for (const [name, before] of byName) current.push({ name, before, amount: 0n, change: -before, count: 0 })
  return current
}

export function projectedSpending(actual: string, from: string, through: string, end: string) {
  const days = (date: string) => BigInt(1 + Math.round((Date.parse(date) - Date.parse(from)) / 86400000))
  return cents(actual) * days(end) / days(through)
}

export function flowLinks(records: FlowRecord[]) {
  // Category refunds can be net positive. Show them entering the flow so
  // the two sides reconcile even if one category has a negative total.
  const categories = spendingBy(records, row => row.entry.category)
  const income = records.reduce((sum, row) => sum + (row.treatment === 'income' ? cents(row.contribution!) : 0n), 0n)
  const links: { from: string, to: string, amount: bigint }[] = []
  let balance = income
  if (income > 0n) links.push({ from: 'Income', to: 'Cash flow', amount: income })
  const paid = categories.filter(c => c.amount > 0n)
  const refunds = categories.reduce((sum, c) => sum + (c.amount < 0n ? -c.amount : 0n), 0n)
  if (refunds) links.push({ from: 'Net refunds', to: 'Cash flow', amount: refunds })
  balance += refunds
  let rest = 0n
  paid.forEach(({ name, amount }, index) => {
    balance -= amount
    if (index < 6) links.push({ from: 'Cash flow', to: 'Spent · ' + (name || 'Uncategorized'), amount })
    else rest += amount
  })
  if (rest) links.push({ from: 'Cash flow', to: 'Other expenses', amount: rest })
  if (balance > 0n) links.push({ from: 'Cash flow', to: 'Left over', amount: balance })
  if (balance < 0n) links.push({ from: 'Shortfall', to: 'Cash flow', amount: -balance })
  return links
}
