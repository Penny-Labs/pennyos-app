import type { RuleResult } from './rules'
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
  columnKey?: string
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
  samples: { line: number, rule?: RuleResult, error?: string, entry: Entry, original: SourceEntry }[]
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

export type StatementData = { csv: string } | { uploadId: string }

// Keep even JSON-escaped control characters within the proxy's per-request
// allowance. TextDecoder carries incomplete characters into the next slice.
const sliceBytes = 128 * 1024

async function* textParts(file: File, encoding: string, signal: AbortSignal) {
  const decoder = new TextDecoder(encoding, { fatal: true })
  for (let start = 0; start < file.size; start += sliceBytes) {
    signal.throwIfAborted()
    const end = Math.min(file.size, start + sliceBytes)
    const data = await file.slice(start, end).arrayBuffer()
    signal.throwIfAborted()
    let text: string
    try {
      text = decoder.decode(data, { stream: end < file.size })
    }
    catch {
      throw new StatementError('Check the file encoding under File options.')
    }
    yield { text, end }
  }
}

type Progress = (phase: 'Reading' | 'Uploading', percent: number) => void

// Test the entire file before uploading any part as UTF-8. A single byte late
// in a Windows export can determine the encoding of every preceding row.
async function detectEncoding(file: File, signal: AbortSignal, progress: Progress) {
  const bom = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  if (bom[0] === 0xff && bom[1] === 0xfe) return 'utf-16le'
  if (bom[0] === 0xfe && bom[1] === 0xff) return 'utf-16be'
  try {
    for await (const { end } of textParts(file, 'utf-8', signal)) {
      progress('Reading', Math.floor(100 * end / file.size))
    }
    return 'utf-8'
  }
  catch (e) {
    if (e instanceof StatementError) return 'windows-1252'
    throw e
  }
}

type SendPart = (content: string, part: number, final: boolean, uploadId?: string) => Promise<string>

export async function readStatement(
  file: File, selected: string, signal: AbortSignal, send: SendPart, progress: Progress,
): Promise<{ data: StatementData, encoding: string }> {
  const encoding = selected || await detectEncoding(file, signal, progress)
  if (file.size > sliceBytes) progress('Uploading', 0)
  let hasText = false
  let uploadId: string | undefined
  let part = 0
  for await (const { text, end } of textParts(file, encoding, signal)) {
    if (text.includes('\0')) throw new StatementError('Choose a different encoding under File options or export a delimited text file.')
    hasText ||= !!text.trim()
    if (!hasText && end === file.size) break
    if (file.size <= sliceBytes) return { data: { csv: text }, encoding }
    // Let the server acknowledge this part before reading more from disk.
    uploadId = await send(text, part++, end === file.size, uploadId)
    signal.throwIfAborted()
    progress('Uploading', Math.floor(100 * end / file.size))
  }
  if (!hasText || !uploadId) throw new StatementError('Choose a file with at least one transaction.')
  return { data: { uploadId }, encoding }
}

export interface SourceLine {
  n: number
  text: string
  included: boolean
}

// Render only the range boundaries. Keep no full-file string or line index
// while the reviewer edits the layout, even for one very long physical line.
export async function sourceLines(file: File, encoding: string, first: number, last: number, signal: AbortSignal) {
  const start = first || 1
  const wanted = new Set([start - 1, start, start + 1])
  if (last) {
    wanted.add(last)
    wanted.add(last + 1)
  }
  const result: SourceLine[] = []
  let n = 1
  let excerpt = ''
  let afterCR = false
  let tail: SourceLine | undefined
  function record() {
    if (wanted.has(n) || (!last && excerpt)) {
      const text = excerpt.length > 120 ? excerpt.slice(0, 120) + '…' : excerpt || 'Blank line'
      const line = { n, text, included: n >= start && (!last || n <= last) }
      if (wanted.has(n)) result.push(line)
      if (!last && excerpt) tail = line
    }
    excerpt = ''
    n++
  }
  for await (const { text } of textParts(file, encoding, signal)) {
    const block = afterCR && text.startsWith('\n') ? text.slice(1) : text
    afterCR = text.endsWith('\r')
    const lines = block.split(/\r\n?|\n/)
    for (let i = 0; i < lines.length; i++) {
      if (i) record()
      if (last && n > Math.max(start, last) + 1) return result
      excerpt += lines[i]!.slice(0, 121 - excerpt.length)
    }
  }
  if (excerpt) record()
  if (tail && !wanted.has(tail.n)) result.push(tail)
  return result
}
