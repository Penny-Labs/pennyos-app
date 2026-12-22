import type { AccountDetail } from './finance'
import type { ActivityReport } from './reports'

export interface ChartPoint {
  date: string
  value: string | null
  out?: string
}

export function fromCents(cents: bigint) {
  const digits = (cents < 0n ? -cents : cents).toString().padStart(3, '0')
  return (cents < 0n ? '-' : '') + digits.slice(0, -2) + '.' + digits.slice(-2)
}

// A chart draws with floating-point coordinates. Subtract the starting
// amount in integer cents if large balances would hide penny changes.
// Labels and tables always use the original decimal strings.
export function priceScale(points: ChartPoint[]) {
  const first = points.find(point => point.value !== null)?.value
  const offset = first && points.some(p => p.value !== null && Math.abs(Number(p.value)) >= 2 ** 45)
    ? first
    : null
  const origin = offset ? BigInt(offset.replace('.', '')) : 0n
  return {
    offset,
    coordinate: (amount: string) => Number(BigInt(amount.replace('.', '')) - origin) / 100,
  }
}

// Group only observed dates. Each signed, included USD entry is counted
// once, even before a user has decided how to classify it.
export function activityPoints(report: ActivityReport, monthly: boolean): ChartPoint[] {
  const sums = new Map<string, { incoming: bigint, outgoing: bigint }>()
  for (const record of report.records) {
    if (['excluded', 'unsupported_fx', 'pending', 'ignored'].includes(record.treatment)) continue
    const date = monthly ? record.entry.date.slice(0, 7) + '-01' : record.entry.date
    const current = sums.get(date) ?? { incoming: 0n, outgoing: 0n }
    if (record.split?.needsReview) continue
    const amount = record.split && record.contribution !== null
      ? (record.treatment === 'spending' ? -1n : 1n) * BigInt(record.contribution.replace('.', ''))
      : BigInt(record.entry.amount.replace('.', ''))
    if (amount > 0n) current.incoming += amount
    else current.outgoing += amount
    sums.set(date, current)
  }
  return Array.from(sums, ([date, total]) => ({
    date,
    value: fromCents(total.incoming),
    out: fromCents(total.outgoing),
  })).sort((a, b) => a.date.localeCompare(b.date))
}

// The API returns statements newest first, including corrections on the
// same date. A missing symbol is an observation gap, not a zero price.
export function unitPrices(account: AccountDetail, symbol: string, from: string, through: string) {
  const source = account.sources.find(s => s.fields.includes('holdings'))?.id
  const seen = new Set<string>()
  const points: ChartPoint[] = []
  for (const statement of account.statements) {
    const date = statement.date
    if (statement.sourceId !== source || date < from || date > through || seen.has(date)) continue
    seen.add(date)
    const position = statement.positions.find(p => p.symbol === symbol)
    let value = null
    if (position?.value) {
      const [whole, fraction = ''] = position.quantity.split('.')
      const quantity = BigInt(whole + fraction.padEnd(8, '0'))
      const cents = BigInt(position.value.replace('.', ''))
      if (quantity > 0n) value = fromCents((cents * 100000000n + quantity / 2n) / quantity)
    }
    points.push({ date, value })
  }
  return points.reverse()
}
