import type { CashFlowInterval } from './reports'
import { cents } from './ledger.ts'

export interface TimelineSeries {
  name: string
  color: string
  style: 'bar' | 'line' | 'dashed' | 'step'
}

export interface TimelinePoint {
  label: string
  range: string
  values: (bigint | null)[]
}

const date = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
const month = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', year: '2-digit' })

export function cashGranularity(history: CashFlowInterval[]) {
  if (history.every(h => h.from === h.through)) return 'Daily'
  if (history.every(h => h.from.slice(0, 7) === h.through.slice(0, 7))) return 'Monthly'
  if (history.every(h => h.from.slice(0, 4) === h.through.slice(0, 4))) return 'Yearly'
  return 'By period'
}

export function cashTimeline(history: CashFlowInterval[], cumulative: boolean): TimelinePoint[] {
  let income = 0n
  let spending = 0n
  const unit = cashGranularity(history)
  return history.map((h) => {
    const current = cents(h.income)
    const spent = cents(h.spending)
    income = cumulative ? income + current : current
    spending = cumulative ? spending + spent : spent
    const first = cumulative ? history[0]!.from : h.from
    const label = unit === 'Daily' ? date.format(Date.parse(h.through))
      : unit === 'Monthly' ? month.format(Date.parse(h.through)) : h.through.slice(0, 4)
    return {
      label, range: first === h.through ? first : first + ' – ' + h.through,
      values: [income, spending, income - spending],
    }
  })
}
