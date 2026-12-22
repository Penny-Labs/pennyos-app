import type { ActivityReport, ReportPeriod } from './reports'
import type { Category, BudgetPeriod } from './planning'
import { cents } from './ledger.ts'
import { fromCents } from './charts.ts'
import { distribute } from './splits.ts'

export type BudgetHistory = {
  period: ReportPeriod
  months: { month: string, income: string, spending: string }[]
  categories: ActivityReport['categories']
  income: string
  spending: string
  bills: string
  pending: number
  ignored: number
  uncertain: number
}
export type BudgetEstimate = Pick<BudgetPeriod, 'earnings' | 'target' | 'allocations'>

export function estimateBudget(history: BudgetHistory, categories: Category[]): BudgetEstimate | undefined {
  if (!history.months.length) return
  const divisor = BigInt(history.months.length)
  const average = (amount: string) => (cents(amount) + divisor / 2n) / divisor
  const target = cents(history.spending) > 0n ? average(history.spending) : 0n
  const known = new Map(categories.map(c => [c.name.toLowerCase(), c]))
  const totals = new Map<string, bigint>()
  for (const row of history.categories) {
    const existing = known.get(row.category.toLowerCase())
    // Actuals match exact labels. Leave conflicting capitalization unallocated.
    const name = existing && existing.name !== row.category ? '' : existing?.parent || row.category
    if (name && !existing) known.set(name.toLowerCase(), { name, parent: '' })
    totals.set(name, (totals.get(name) ?? 0n) + cents(row.amount))
  }
  const groups = [...totals].filter(([, amount]) => amount > 0n).sort((a, b) => Number(b[1] - a[1]))
  // A refund in another category can reduce the target. Scale positive
  // groups to the net amount, including the unallocated share.
  const portions = distribute(target, groups.map(([, amount]) => amount))
  const allocations = groups.flatMap(([category], i) => {
    const amount = portions[i]!
    return category && amount !== '0.00' ? [{ category, amount }] : []
  })
  return { earnings: fromCents(average(history.income)), target: fromCents(target), allocations }
}
