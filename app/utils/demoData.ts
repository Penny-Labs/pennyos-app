import type { CashFlowInterval, FlowRecord } from './reports'
import type { RecurringItem } from './schedule'
import { addDays } from './schedule.ts'
import { cents } from './ledger.ts'
import { fromCents } from './charts.ts'

// Only the standalone demo uses these fictional records. IDs deliberately
// differ from the database identifiers used in authenticated workspaces.
const purchases = [
  [0, 'Orchard market', '-43.82', 'Groceries'],
  [1, 'Maple Street books', '-28.00', 'Shopping'],
  [2, 'Crossing café', '-12.50', 'Dining'],
  [4, 'City transit', '-35.00', 'Transportation'],
  [5, 'North Shore payroll', '2100.00', 'Paycheck'],
  [7, 'Studio membership', '-49.00', 'Subscriptions'],
  [9, 'Brightline power', '-126.25', 'Utilities'],
  [11, 'Orchard market', '-102.76', 'Groceries'],
  [12, 'Crossing café', '-27.50', 'Dining'],
  [14, 'Canal Street rent', '-1480.00', 'Housing'],
  [15, 'Market square pharmacy', '-18.48', 'Healthcare'],
  [17, 'Coastal internet', '-65.00', 'Utilities'],
  [19, 'North Shore payroll', '2100.00', 'Paycheck'],
  [22, 'City transit', '-35.00', 'Transportation'],
  [23, 'Riverfront cinema', '-34.75', 'Entertainment'],
  [25, 'Orchard market', '-94.81', 'Groceries'],
  [27, 'Harbor kitchen', '-62.16', 'Dining'],
] as const

export function demoActivity(today: string): FlowRecord[] {
  return purchases.map(([days, description, amount, category], index) => {
    const expense = amount.startsWith('-')
    const date = addDays(today, -days)
    const id = 'example-' + index
    return {
      id, accountId: 'checking', sourceId: 'demo', entry: {
        date, description, amount, category, currency: 'USD', kind: expense ? 'expense' : 'income',
        reference: '', basis: null, externalId: id,
      },
      revision: 1, detailVersion: 0, reviewKey: '', details: {}, corrected: false, observedAt: date,
      contribution: expense ? amount.slice(1) : amount, treatment: expense ? 'spending' : 'income', gain: null,
    }
  })
}

export function demoHistory(records: FlowRecord[], today: string): CashFlowInterval[] {
  const days = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29))
  const amounts = new Map(days.map(date => [date, { income: 0n, spending: 0n }]))
  for (const row of records) {
    const day = amounts.get(row.entry.date)
    if (day && (row.treatment === 'income' || row.treatment === 'spending')) {
      day[row.treatment] += cents(row.contribution!)
    }
  }
  return Array.from(amounts, ([date, day]) => ({
    from: date, through: date, income: fromCents(day.income), spending: fromCents(day.spending),
  }))
}

export function demoSchedule(today: string): RecurringItem[] {
  const choices = [
    ['Music club', 'subscription', '11.50', 0, 'monthly'],
    ['North Shore payroll', 'income', '2100.00', 9, 'biweekly'],
    ['Coastal internet', 'bill', '65.00', 13, 'monthly'],
    ['Canal Street rent', 'bill', '1480.00', 16, 'monthly'],
    ['Brightline power', 'bill', '126.25', 21, 'monthly'],
    ['Studio membership', 'subscription', '49.00', 23, 'monthly'],
  ] as const
  return choices.map(([name, kind, amount, days, frequency], index) => ({
    id: 'plan-' + index, name, kind, amount, accountId: 'checking', currency: 'USD', frequency,
    start: addDays(today, days), status: 'active', match: '', review: '', notes: '', reminder: 3, paidThrough: '',
  }))
}
