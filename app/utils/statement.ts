import type { SourceEntry } from './activity'

export function originalValues(row: SourceEntry) {
  return [
    row.date, row.description, row.memo, row.amount, row.direction,
    row.debit && 'Money out ' + row.debit, row.credit && 'Money in ' + row.credit,
    row.currency, row.kind, row.category, row.reference && 'Reference ' + row.reference,
    row.basis && 'Basis ' + row.basis,
  ].filter(Boolean).join(' · ')
}
