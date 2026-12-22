import type { CompositionLine } from './reports'
import { cents } from './ledger.ts'
import { kinds } from './finance.ts'
import { chartColors } from './chartColors.ts'

export interface ShareItem {
  name: string
  amount: bigint
  percentage?: string
}

// Only geometry uses floating point. Net amounts and the grouped tail are
// exact even for totals above Number.MAX_SAFE_INTEGER cents.
export function distribution(items: ShareItem[]) {
  const positives = items.filter(i => i.amount > 0n)
  const positive = positives.reduce((sum, i) => sum + i.amount, 0n)
  const net = items.reduce((sum, i) => sum + i.amount, 0n)
  const limit = chartColors.length - 1
  const main = positives.slice(0, limit)
  const rest = positives.slice(limit)
  const remainder = rest.reduce((sum, i) => sum + i.amount, 0n)
  const wedges: { key: string | null, amount: bigint, color: string, offset: number, length: number }[] = []
  let offset = 0
  function add(key: string | null, amount: bigint) {
    const length = Number(amount) / Number(positive) * 100
    wedges.push({ key, amount, color: chartColors[wedges.length]!, offset, length })
    offset += length
  }
  for (const item of main) add(item.name, item.amount)
  if (remainder) add(null, remainder)
  return { positive, net, remainder, wedges, main, rest }
}

// Use net-worth contributions, which already omit embedded loans, duplicate
// business stakes and balances outside the selected currency.
export function balanceMix(composition: CompositionLine[]) {
  return (['asset', 'debt'] as const).flatMap((treatment) => {
    const totals = new Map<string, bigint>()
    let missing = 0
    for (const line of composition) {
      if (line.treatment !== treatment) continue
      if (line.contribution === null) {
        missing++
        continue
      }
      const name = kinds[line.account.kind]
      const signed = cents(line.contribution)
      const amount = treatment === 'debt' ? -signed : signed
      totals.set(name, (totals.get(name) ?? 0n) + amount)
    }
    const items = Array.from(totals, ([name, amount]) => ({ name, amount })).sort((a, b) => Number(b.amount - a.amount))
    return items.length ? [{ treatment, items, missing }] : []
  })
}
