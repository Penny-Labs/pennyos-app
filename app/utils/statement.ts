import type { Classification, Entry, SourceEntry } from './activity'

export interface CSVFormat {
  delimiter: string
  quote: string
  firstLine: number
  lastLine: number
  header: 'present' | 'absent' | ''
}

export interface CSVKindRule {
  value: string
  kind: Classification['kind'] | ''
}

export interface CSVMapping {
  date: number
  description: number
  memo: number
  amount: number
  debit: number
  credit: number
  direction: number
  currency: number
  externalId: number
  category: number
  kind: number
  reference: number
  basis: number
  account: number
  accountValue: string
  dateOrder: string
  decimalMark: string
  invert: boolean
  minorUnits: boolean
  inflowValue: string
  outflowValue: string
  kindRules?: CSVKindRule[]
  defaultKind: Classification['kind'] | 'by_sign' | ''
  fallbackDescription: string
}

export interface CSVColumn {
  label: string
  example: string
}

export interface CSVInspection {
  format: CSVFormat
  columns: CSVColumn[]
  standard: boolean
  mapping: CSVMapping
  accounts: string[]
  types?: CSVKindRule[]
  skipped: number
  total: number
  failed: number
  unclassified: number
  issues?: { line: number, message: string }[]
  samples: { line: number, error?: string, entry: Entry, original: SourceEntry }[]
}

export function originalValues(row: SourceEntry) {
  return [
    row.date, row.description, row.memo, row.amount, row.direction,
    row.debit && 'Money out ' + row.debit, row.credit && 'Money in ' + row.credit,
    row.currency, row.kind, row.category, row.reference && 'Reference ' + row.reference,
    row.basis && 'Basis ' + row.basis,
  ].filter(Boolean).join(' · ')
}

export const fileEncodings = {
  'utf-8': 'UTF-8',
  'windows-1252': 'Windows-1252',
  'utf-16le': 'UTF-16 LE',
  'utf-16be': 'UTF-16 BE',
  'windows-1250': 'Central European',
  'windows-1251': 'Cyrillic',
  'shift_jis': 'Japanese',
  'gb18030': 'Simplified Chinese',
  'big5': 'Traditional Chinese',
  'euc-kr': 'Korean',
}

export class StatementError extends Error {}

export async function decodeStatement(file: File, encoding: string) {
  const tooLarge = 'Split the file into parts of up to 512 KiB of UTF-8 text.'
  // UTF-16 can take two bytes per ASCII character on disk.
  if (file.size > 1024 * 1024 + 2) throw new StatementError(tooLarge)
  const data = new Uint8Array(await file.arrayBuffer())
  if (!encoding && data[0] === 0xff && data[1] === 0xfe) encoding = 'utf-16le'
  if (!encoding && data[0] === 0xfe && data[1] === 0xff) encoding = 'utf-16be'
  let csv: string
  try {
    csv = new TextDecoder(encoding || 'utf-8', { fatal: true }).decode(data)
  }
  catch {
    if (encoding) throw new StatementError('Check the file encoding under File options.')
    encoding = 'windows-1252'
    csv = new TextDecoder(encoding).decode(data)
  }
  if (csv.includes('\0')) throw new StatementError('Choose a different encoding under File options or export a delimited text file.')
  if (!csv.trim()) throw new StatementError('Choose a file with at least one transaction.')
  if (new TextEncoder().encode(csv).length > 524288) throw new StatementError(tooLarge)
  return { csv, encoding: encoding || 'utf-8' }
}
