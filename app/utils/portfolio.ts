import type { Account, Position } from './finance'
import type { CompositionLine } from './reports'
import { accountLabel } from './finance.ts'
import { cents, csvText } from './ledger.ts'
import { distribute } from './splits.ts'
import { fromCents } from './charts.ts'

export type TargetWeight = { symbol: string, percent: string }
export type TargetMix = { version: number, targets: TargetWeight[] }
type Lot = { account: Account, position: Position }
type Holding = {
  symbol: string
  lots: Lot[]
  value: bigint | null
  basis: bigint | null
  gain: bigint | null
}

// Position values describe the selected statements. They do not replace a
// reported account balance or add to it, even if the two disagree.
export function combineHoldings(lines: CompositionLine[]) {
  const accounts = lines.filter(l => l.treatment === 'asset' && l.account.capabilities.holdings).map(l => l.account)
  const grouped = new Map<string, Lot[]>()
  const missing = accounts.filter(a => a.positions === null)
  let known = 0
  let unknown = 0
  let knownValue = 0n
  for (const account of accounts) {
    for (const position of account.positions ?? []) {
      if (position.value === null) unknown++
      else {
        known++
        knownValue += cents(position.value)
      }
      const lots = grouped.get(position.symbol) ?? []
      lots.push({ account, position })
      grouped.set(position.symbol, lots)
    }
  }
  const sum = (lots: Lot[], field: 'value' | 'basis') => {
    let amount = 0n
    for (const { position } of lots) {
      const n = position[field]
      if (n === null) return null
      amount += cents(n)
    }
    return amount
  }
  const holdings: Holding[] = Array.from(grouped, ([symbol, lots]) => {
    const value = sum(lots, 'value')
    const basis = symbol === 'CASH' ? null : sum(lots, 'basis')
    return { symbol, lots, value, basis, gain: value !== null && basis !== null ? value - basis : null }
  })
  holdings.sort((a, b) => Number((b.value ?? -1n) - (a.value ?? -1n)) || a.symbol.localeCompare(b.symbol))
  const weights = new Map<string, string>()
  if (!missing.length && !unknown && knownValue > 0n) {
    const percentages = distribute(10000n, holdings.map(h => h.value!))
    holdings.forEach((h, i) => weights.set(h.symbol, percentages[i]!))
  }
  const dates = [...new Set(accounts.map(a => a.positionsDate).filter(Boolean))].sort()
  const subtotal = !known && (unknown || missing.length || !accounts.length) ? null : knownValue
  return { accounts, missing, holdings, knownValue: subtotal, unknown, weights, dates }
}

export type RecordedHoldings = ReturnType<typeof combineHoldings>

export function compareWeights(weights: Map<string, string>, targets: TargetWeight[]) {
  const planned = new Map(targets.map(t => [t.symbol, t.percent]))
  return Array.from(new Set([...weights.keys(), ...planned.keys()]), (symbol) => {
    const current = weights.get(symbol) ?? '0.00'
    const target = planned.get(symbol) ?? '0.00'
    return { symbol, current, target, difference: fromCents(cents(current) - cents(target)) }
  })
}

export function holdingCSV(holdings: Holding[]) {
  const parts = ['\uFEFFStatement date,Account,Symbol,Units,Currency,Value,Cost basis,Unrealized gain or loss\r\n']
  for (const { symbol, lots } of holdings) {
    for (const { account, position: p } of lots) {
      const gain = p.value !== null && p.basis !== null && symbol !== 'CASH' ? fromCents(cents(p.value) - cents(p.basis)) : ''
      parts.push([account.positionsDate, csvText(accountLabel(account)), csvText(symbol), p.quantity, account.currency,
        p.value ?? '', p.basis ?? '', gain].join(',') + '\r\n')
    }
  }
  return parts
}
