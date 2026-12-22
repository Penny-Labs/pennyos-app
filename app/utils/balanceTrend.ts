import type { Snapshot } from './reports'
import { cents } from './ledger.ts'

// The caller supplies the interval between complete snapshots. Preserve
// irregular spacing and start a new segment after every incomplete date.
export function balanceTrend(history: Snapshot[], portfolio: boolean, from: string, through: string) {
  const start = Date.parse(from)
  const span = Date.parse(through) - start
  let low: bigint | undefined
  let high: bigint | undefined
  const points = []
  for (const p of history) {
    if (p.date < from || p.date > through) continue
    const value = portfolio ? p.portfolio : p.netWorth
    if (value === null) {
      points.push(null)
      continue
    }
    const n = cents(value)
    if (low === undefined || n < low) low = n
    if (high === undefined || n > high) high = n
    points.push({ x: 4 + (Date.parse(p.date) - start) * 132 / span, n })
  }
  let line = ''
  let draw = false
  for (const point of points) {
    if (point === null) {
      draw = false
      continue
    }
    const y = high === low ? 20 : 35 - Number((point.n - low!) * 3000n / (high! - low!)) / 100
    // Round end caps keep isolated observations visible.
    line += (draw ? 'L' : 'M') + point.x.toFixed(2) + ' ' + y + (draw ? '' : 'h0')
    draw = true
  }
  return line
}
