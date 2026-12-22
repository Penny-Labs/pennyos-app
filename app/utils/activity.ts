import type { RuleResult } from './rules'

export const actions = {
  income: 'Income', expense: 'Expense', refund: 'Refund', transfer: 'Transfer',
  card_payment: 'Card payment', loan_payment: 'Loan payment', interest: 'Interest received',
  deposit: 'Brokerage deposit', withdrawal: 'Brokerage withdrawal',
  buy: 'Purchase of investments', sale: 'Sale proceeds', dividend: 'Dividend',
  distribution: 'Distribution', reinvestment: 'Reinvestment',
  owner_contribution: 'Owner contribution', owner_withdrawal: 'Owner withdrawal',
  unclassified: 'Unclassified',
}

export type Classification = { kind: keyof typeof actions, category: string, reference: string }
export interface Entry extends Classification {
  externalId: string
  date: string
  description: string
  amount: string
  currency: string
  basis: string | null
}
export interface SourceEntry extends Omit<Entry, 'kind'> {
  kind: string
  memo?: string
  direction?: string
  debit?: string
  credit?: string
}
interface Revision {
  revision: number
  observedAt: string
  importId?: string
  original: SourceEntry
}
export interface TransactionDetails {
  description?: string
  date?: string
  amount?: string
  channel?: string
  notes?: string
  tags?: string[]
  pending?: boolean
  ignored?: boolean
  taxDeductible?: boolean
  reviewed?: boolean
}
export type SplitPart = { category: string, amount: string, notes?: string, ignored?: boolean }
export type SplitPlan = { amount: string, kind: Classification['kind'], parts: SplitPart[], needsReview?: boolean }
export interface Transaction {
  split?: SplitPlan
  id: string
  accountId: string
  sourceId: string
  revision: number
  importId?: string
  observedAt: string
  entry: Entry
  corrected: boolean
  details: TransactionDetails
  detailVersion: number
  reviewKey: string
  recurringMatch?: string
  sourceValues?: Pick<Entry, 'description' | 'date' | 'amount'>
  rule?: RuleResult
  history?: Revision[]
}

export interface ImportJob {
  rowOffset?: number
  filteredTotal?: number
  reviewVersion: number
  id: string
  accountId: string
  sourceId: string
  createdAt: string
  appliedAt: string | null
  status: 'invalid' | 'preview' | 'applied' | 'stale'
  counts: { total: number, insert: number, update: number, duplicates: number, failed: number, preserved: number, processed: number }
  rows?: {
    position?: number
    line: number
    action: 'error' | 'insert' | 'update' | 'duplicate'
    error?: string
    original: SourceEntry
    entry: Entry
    preserved: boolean
    manualTags?: boolean
    manualName?: boolean
    manualIgnore?: boolean
    previousRevision: number
    transactionId?: string
    current?: Classification
    split?: SplitPlan
    rule?: RuleResult
    correction?: Classification
  }[]
}

export type ImportRow = NonNullable<ImportJob['rows']>[number]
