import type { Transaction } from './activity'
import type { FlowRecord } from './reports'

// Keep cents exact even when an account or a subtotal is above 2^53 cents.
export function cents(amount: string) {
  const [whole, fraction = ''] = amount.split('.')
  return BigInt(whole + fraction.padEnd(2, '0'))
}

export function magnitude(n: bigint) {
  return n < 0n ? -n : n
}

export function amountInput(text: string) {
  return /^[0-9]{1,16}(?:\.[0-9]{1,2})?$/.test(text) ? cents(text) : null
}

export function ratio(part: bigint, whole: bigint) {
  if (whole === 0n) return 0
  return Number(part * 1000n / whole) / 10
}

export function flowSummary(records: FlowRecord[]) {
  let income = 0n
  let spending = 0n
  let pending = 0
  let uncertain = 0
  for (const row of records) {
    if (row.treatment === 'income') income += cents(row.contribution!)
    if (row.treatment === 'spending') spending += cents(row.contribution!)
    if (row.treatment === 'pending') pending++
    if (row.treatment === 'uncertain') uncertain++
  }
  return { income, spending, pending, uncertain, net: income - spending }
}

export function spendingBy(records: FlowRecord[], group: (row: FlowRecord) => string) {
  const lastSplit = new Map<string, string>()
  const groups = new Map<string, { name: string, amount: bigint, count: number }>()
  for (const row of records) {
    if (row.treatment !== 'spending') continue
    const name = group(row)
    const item = groups.get(name) ?? { name, amount: 0n, count: 0 }
    item.amount += cents(row.contribution!)
    if (!row.portion || lastSplit.get(name) !== row.id) item.count++
    if (row.portion) lastSplit.set(name, row.id)
    groups.set(name, item)
  }
  return [...groups.values()].sort((a, b) => Number(b.amount - a.amount) || a.name.localeCompare(b.name))
}

export function transactionCategories(row: Transaction) {
  return row.split ? [...new Set(row.split.parts.map(p => p.category))] : [row.entry.category]
}

export function categoryLabel(row: Transaction) {
  return transactionCategories(row).join(' · ') || 'Uncategorized'
}

export type LedgerOrder = 'date' | 'description' | 'amount' | 'category'

export function sortEntries(records: FlowRecord[], field: LedgerOrder, ascending: boolean) {
  const direction = ascending ? 1 : -1
  return [...records].sort((a, b) => direction * (field === 'amount'
    ? Number(cents(a.entry.amount) - cents(b.entry.amount))
    : field === 'category' ? categoryLabel(a).localeCompare(categoryLabel(b))
      : a.entry[field].localeCompare(b.entry[field])))
}

export function matchesQuery(row: FlowRecord, search: string) {
  if (!search) return true
  const { entry, details } = row
  return [entry.description, entry.category, entry.reference, entry.amount, details.notes, details.channel,
    row.sourceValues?.description, ...transactionTags(row), ...(row.split?.parts.flatMap(p => [p.category, p.notes]) ?? [])].some(text => text?.toLowerCase().includes(search))
}

export function transactionIgnored(row: Transaction) {
  return row.details.ignored ?? row.rule?.ignore ?? false
}

export function transactionTags(row: Transaction) {
  return row.details.tags ?? row.rule?.tags ?? []
}

export const exportHeadings = 'Date,Description,Account,Category,Tags,Amount,Currency,Kind,Treatment,Channel,Notes,Pending,Ignored,Tax deductible,Reference,Split part,Split review,Reviewed\r\n'

// Spreadsheets interpret formulas even inside quoted CSV cells. Only the
// API-validated signed decimal is written as a numeric field.
export function csvText(value = '') {
  const safe = /^[\s\uFEFF]*[=+\-@]/u.test(value) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function exportRow(row: FlowRecord, account: string) {
  const { entry, details } = row
  return [
    entry.date, csvText(entry.description), csvText(account), csvText(entry.category), csvText(transactionTags(row).join(', ')),
    entry.amount, entry.currency, entry.kind, row.treatment, csvText(details.channel), csvText(details.notes),
    !!details.pending, transactionIgnored(row), !!details.taxDeductible, csvText(entry.reference), row.portion ?? '', !!row.split?.needsReview, !!details.reviewed,
  ].join(',') + '\r\n'
}

export function downloadEntries(records: FlowRecord[], accountName: (id: string) => string, date: string) {
  const parts = ['\uFEFF', exportHeadings]
  for (let start = 0; start < records.length; start += 512) {
    parts.push(records.slice(start, start + 512).map(row => exportRow(row, accountName(row.accountId))).join(''))
  }
  downloadCSV(parts, 'transactions', date)
}

export function downloadCSV(parts: string[], report: string, date: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(parts, { type: 'text/csv;charset=utf-8' }))
  link.download = 'pennyos-' + report + '-' + date + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
