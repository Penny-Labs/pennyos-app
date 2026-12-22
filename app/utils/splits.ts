import type { SplitPart, Transaction } from './activity'
import type { FlowRecord } from './reports'
import { amountInput, cents, transactionIgnored } from './ledger.ts'
import { fromCents } from './charts.ts'

export function canSplit(row: Transaction) {
  if (row.entry.basis || !cents(row.entry.amount)) return false
  return row.entry.kind === 'expense' ? cents(row.entry.amount) < 0n
    : ['refund', 'income', 'interest', 'dividend'].includes(row.entry.kind) && cents(row.entry.amount) > 0n
}

// Allocate whole cents by largest remainder. Ties go to earlier rows so
// repeated previews always distribute the last cent the same way.
export function distribute(total: bigint, weights: bigint[]) {
  const divisor = weights.reduce((a, b) => a + b, 0n)
  const amounts = weights.map(w => total * w / divisor)
  const order = weights.map((w, index) => ({ index, tail: total * w % divisor }))
    .sort((a, b) => a.tail > b.tail ? -1 : a.tail < b.tail ? 1 : a.index - b.index)
  const leftover = Number(total - amounts.reduce((a, b) => a + b, 0n))
  for (const { index } of order.slice(0, leftover)) amounts[index] = amounts[index]! + 1n
  return amounts.map(fromCents)
}

export function percentageAmounts(total: bigint, values: string[]) {
  const weights = values.map(v => amountInput(v) ?? 0n)
  if (weights.some(n => n <= 0n) || weights.reduce((a, b) => a + b, 0n) !== 10000n) return
  return distribute(total, weights)
}

// The ledger and edits use one transaction ID. Category reports and exports
// use the individual allocations, with the sign of the original entry.
function portion(row: FlowRecord, part: SplitPart, index: number): FlowRecord {
  const ignored = transactionIgnored(row) || !!part.ignored
  const contribution = ignored || row.contribution === null ? null
    : row.entry.kind === 'refund' ? '-' + part.amount : part.amount
  const amount = row.entry.amount.startsWith('-') ? '-' + part.amount : part.amount
  const notes = [row.details.notes, part.notes].filter(Boolean).join('\n')
  return {
    ...row, split: undefined, portion: index + 1,
    entry: { ...row.entry, amount, category: part.category },
    details: { ...row.details, ignored, notes },
    treatment: ignored && !['excluded', 'unsupported_fx'].includes(row.treatment) ? 'ignored' : row.treatment, contribution,
  }
}

export function allocatedRows(rows: FlowRecord[]) {
  const result: FlowRecord[] = []
  for (const row of rows) {
    if (!row.split || row.split.needsReview) result.push(row)
    else row.split.parts.forEach((part, index) => result.push(portion(row, part, index)))
  }
  return result
}

// Keep the original transaction as the edit target. Narrow only the counted
// and exported parts when filtering by category or report treatment.
export function matchingParts(rows: FlowRecord[], category: string | null, status: string) {
  return allocatedRows(rows).filter(row =>
    (category === null || row.split?.needsReview || row.entry.category === category)
    && (!status || ['tax', 'split', 'split-review'].includes(status) || row.treatment === status))
}
