import type { Account, Business } from './finance'
import type { Transaction } from './activity'

export interface ReportPeriod {
  importId?: string
  from: string
  through: string
  accountIds: string[]
  mode: 'actual' | 'fixture'
  currency: string
  views: string[]
}

export interface FlowTotals {
  income: string
  incomeCount: number
  spendingCount: number
  spending: string
  net: string
  proceeds: string
  knownGain: string | null
  distributions: string
  unknownBasis: number
  records: number
  pending: number
  ignored: number
  uncertain: number
  unreviewed?: number
  unmatched: number
  noActivity: number
  stale: number
  excluded: number
  unsupportedFx: number
  latest: string
}
export const treatments = {
  pending: 'Pending', ignored: 'Ignored',
  income: 'Income', spending: 'Spending', movement: 'Movement', investment: 'Investment purchase',
  distribution: 'Distribution', proceeds: 'Sale proceeds', uncertain: 'Needs classification or sign review',
  excluded: 'Excluded account', unsupported_fx: 'No FX conversion',
}
export interface FlowRecord extends Transaction {
  portion?: number
  treatment: keyof typeof treatments
  contribution: string | null
  gain: string | null
  match?: 'matched' | 'unmatched' | 'ambiguous'
  counterpart?: string
}
type Omission = 'excluded' | 'unsupported_fx'
export interface Debt {
  accountId: string
  owed: string | null
  effective: string
  stale: boolean
  embeddedIn?: string
  omitted?: Omission | 'missing'
  payments: string[]
}
export interface ActivityReport {
  period: ReportPeriod
  totals: FlowTotals
  categories: { treatment: 'income' | 'spending', category: string, amount: string, count: number }[]
  records: FlowRecord[]
  coverage: { accountId: string, sourceId: string, count: number, first: string, latest: string, stale: boolean, omitted?: Omission }[]
  grossDebt: string | null
  debts: Debt[]
}

export function countLabel(count: number | string, item: string) {
  return count + ' ' + item + (String(count) === '1' ? '' : 's')
}

export function activityWarnings(t: FlowTotals) {
  const warnings = []
  if (t.pending) warnings.push(t.pending + ' pending')
  if (t.ignored) warnings.push(t.ignored + ' ignored')
  if (t.noActivity) warnings.push(countLabel(t.noActivity, 'account') + ' without activity')
  if (t.stale) warnings.push(countLabel(t.stale, 'stale source'))
  if (t.uncertain) warnings.push(t.uncertain + ' to classify or review')
  if (t.unmatched) warnings.push(countLabel(t.unmatched, 'unmatched movement'))
  if (t.excluded) warnings.push(countLabel(t.excluded, 'excluded account'))
  if (t.unsupportedFx) warnings.push(countLabel(t.unsupportedFx, 'account') + ' without FX conversion')
  return warnings.join(' · ')
}

export interface Measure {
  value: string | null
  knownValue: string | null
  expected: number
  known: number
  unsupportedFx: number
  stale: number
  earliest: string
  latest: string
}

export interface CompositionLine {
  account: Account
  treatment: 'asset' | 'debt' | 'excluded' | 'embedded' | 'underlying_business' | 'unsupported_fx'
  contribution: string | null
  business?: Business
  positionsStale: boolean
  unknownBasis: number
}

interface AccountAmount { accountId: string, amount: string | null }
export interface Snapshot {
  date: string
  netWorth: string | null
  portfolio: string | null
  known: number
  portfolioKnown: number
  observations: AccountAmount[]
}

interface ValueChange {
  from: string
  through: string
  amount: string
  components: AccountAmount[]
}

export interface CashFlowInterval {
  from: string
  through: string
  income: string
  spending: string
}

export interface Overview extends BalanceSheet {
  flow: FlowTotals
  cashFlowHistory?: CashFlowInterval[]
  recent: FlowRecord[]
  categories: ActivityReport['categories']
}

export interface BalanceSheet {
  period: ReportPeriod
  netWorth: Measure
  portfolio: Measure
  assets: Measure
  deductions: Measure
  composition: CompositionLine[]
  history: Snapshot[]
  netChange: ValueChange | null
  portfolioChange: ValueChange | null
}

export function isPositive(value: string) {
  return !value.startsWith('-') && value !== '0.00'
}

export function signedCash(value: string | null) {
  return value && isPositive(value) ? '+' + cash(value) : cash(value)
}

export function measureLabel(value: Measure) {
  if (!value.expected) return 'None selected'
  return cash(value.knownValue)
}

export function measureDate(value: Measure) {
  if (!value.latest) return 'No known USD valuations'
  if (value.earliest === value.latest) return 'Valued ' + value.latest
  return 'Mixed dates · ' + value.earliest + ' – ' + value.latest
}
