import { amountInput, cents, spendingBy } from './ledger.ts'
import type { FlowRecord } from './reports'

export type Category = { name: string, parent: string }
export type Allocation = { category: string, amount: string }
export interface BudgetPeriod {
  from: string
  through: string
  target: string
  earnings: string
  closed: boolean
  allocations: Allocation[]
}
export interface Budget { id: string, name: string, currency: string, periods: BudgetPeriod[] }
export interface FinancialPlan { version: number, categories: Category[], tags: string[], budgets: Budget[] }
export type LabelUsage = { kind: 'category' | 'tag', name: string, transactions: number, rules: number }
export type SavePlan = (draft: FinancialPlan) => Promise<boolean>
export const currencies = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'CHF']
export const commonCategories = [
  'Childcare', 'Clothing', 'Dining', 'Education', 'Entertainment', 'Fees', 'Gifts',
  'Groceries', 'Healthcare', 'Housing', 'Insurance', 'Interest', 'Investments', 'Paycheck',
  'Savings', 'Shopping', 'Subscriptions', 'Taxes', 'Transfers', 'Transportation', 'Travel', 'Utilities',
]

export function monthRange(iso: string, offset = 0) {
  const date = new Date(iso.slice(0, 8) + '01T00:00:00Z')
  date.setUTCMonth(date.getUTCMonth() + offset)
  const from = date.toISOString().slice(0, 10)
  date.setUTCMonth(date.getUTCMonth() + 1, 0)
  return { from, through: date.toISOString().slice(0, 10) }
}

export function currentPeriod(budget: Budget, today: string) {
  return budget.periods.find(p => p.from <= today && p.through >= today)
    ?? budget.periods.findLast(p => p.from <= today) ?? budget.periods[0]
}

export function allocationTotals(categories: Category[], period: BudgetPeriod) {
  const parents = new Map(categories.map(c => [c.name, c.parent]))
  const amounts = new Map(period.allocations.map(a => [a.category, amountInput(a.amount)]))
  const used = new Map<string, bigint>()
  let warning = ''
  const target = amountInput(period.target)
  for (const a of period.allocations) {
    const name = parents.get(a.category) ?? ''
    const amount = amounts.get(a.category)
    if (!a.category || amount === null) warning = 'Choose a category and enter an amount for every allocation.'
    used.set(name, (used.get(name) ?? 0n) + (amount ?? 0n))
  }
  for (const [name, amount] of used) {
    if (!name) continue
    const parent = amounts.get(name)
    if (parent == null) warning = 'Allocate ' + name + ' before adding its subcategories.'
    else if (amount > parent) warning = 'Subcategories exceed the allocation for ' + name + '.'
  }
  const allocated = used.get('') ?? 0n
  if (amounts.size !== period.allocations.length) warning = 'Use each category once per period.'
  if (target === null) warning = 'Enter a spending target.'
  else if (allocated > target) warning = 'Allocations exceed the spending target.'
  return { allocated, remaining: (target ?? 0n) - allocated, used, warning }
}

export function budgetResults(categories: Category[], p: BudgetPeriod, records: FlowRecord[]) {
  const amounts = new Map(p.allocations.map(a => [a.category, cents(a.amount)]))
  const parents = new Map(categories.map(c => [c.name, c.parent]))
  const byCategory = spendingBy(records, row => row.entry.category)
  const totals = new Map<string, bigint>()
  const individual = new Map(byCategory.map(item => [item.name, item.amount]))
  for (const item of byCategory) {
    const name = parents.get(item.name) || item.name
    const group = amounts.has(name) ? name : ''
    totals.set(group, (totals.get(group) ?? 0n) + item.amount)
  }
  const rows = []
  let allocated = 0n
  for (const [name, planned] of amounts) {
    if (parents.get(name)) continue
    allocated += planned
    rows.push({ name, planned, spent: totals.get(name) ?? 0n, child: false })
    for (const [child, planned] of amounts) {
      if (parents.get(child) === name) rows.push({ name: child, planned, spent: individual.get(child) ?? 0n, child: true })
    }
  }
  const rest = cents(p.target) - allocated
  if (rest || totals.has('')) rows.push({ name: '', planned: rest, spent: totals.get('') ?? 0n, child: false })
  return rows
}
