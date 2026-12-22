import type { CashFlowInterval, FlowRecord } from './reports'
import { cents } from './ledger.ts'
import { fromCents } from './charts.ts'
import { projectedSpending } from './insights.ts'
import { addDays } from './schedule.ts'

export interface TimelineSeries {
  name: string
  color: string
  style: 'bar' | 'line' | 'dashed' | 'step'
}

export interface TimelinePoint {
  label: string
  time?: number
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

// Keep the last observed day as its own point, even for multi-year plans.
// Summing into bounded buckets avoids a second copy of an imported ledger.
export function spendingPace(records: FlowRecord[], from: string, through: string, end: string, target?: bigint) {
  const start = Date.parse(from)
  const day = (iso: string) => (Date.parse(iso) - start) / 86400000 + 1
  const length = day(end)
  const elapsed = day(through)
  const stride = Math.ceil(length / 60)
  const buckets = new Map<number, bigint>()
  for (const row of records) {
    if (row.treatment !== 'spending') continue
    const d = day(row.entry.date)
    if (d < 1 || d > elapsed) continue
    const bucket = d === 1 ? 1 : Math.min(elapsed, Math.ceil(d / stride) * stride)
    buckets.set(bucket, (buckets.get(bucket) ?? 0n) + cents(row.contribution!))
  }
  const actual = [...buckets.values()].reduce((sum, value) => sum + value, 0n)
  const projected = elapsed < length && actual > 0n ? projectedSpending(fromCents(actual), from, through, end) : null
  const days = new Set([1, elapsed, length])
  for (let n = stride; n < length; n += stride) days.add(n)
  let spent = 0n
  const points: TimelinePoint[] = []
  for (const n of [...days].sort((a, b) => a - b)) {
    const iso = addDays(from, n - 1)
    spent += buckets.get(n) ?? 0n
    const values: (bigint | null)[] = [n <= elapsed ? spent : null]
    if (projected !== null) values.push(n >= elapsed ? actual * BigInt(n) / BigInt(elapsed) : null)
    if (target !== undefined) values.push(target * BigInt(n) / BigInt(length))
    points.push({ time: Date.parse(iso), label: iso, range: iso, values })
  }
  return { points, actual, projected, hasActivity: buckets.size > 0 }
}
