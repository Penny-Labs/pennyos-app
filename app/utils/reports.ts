import type { Transaction } from './activity'

export interface ReportPeriod {
  from: string
  through: string
  accountIds: string[]
  mode: 'actual' | 'fixture'
  currency: 'USD'
  views: string[]
}

export interface FlowTotals {
  income: string
  spending: string
  net: string
  proceeds: string
  knownGain: string | null
  distributions: string
  unknownBasis: number
  records: number
  uncertain: number
  unmatched: number
  noActivity: number
  stale: number
  excluded: number
  unsupportedFx: number
  latest: string
}
export const treatments = {
  income: 'Income', spending: 'Spending', movement: 'Movement', investment: 'Investment purchase',
  distribution: 'Distribution', proceeds: 'Sale proceeds', uncertain: 'Needs classification or sign review',
  excluded: 'Excluded account', unsupported_fx: 'No FX conversion',
}
export interface FlowRecord extends Transaction {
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

export function activityWarnings(t: FlowTotals) {
  const warnings = []
  if (t.noActivity) warnings.push(t.noActivity + ' accounts without activity')
  if (t.stale) warnings.push(t.stale + ' stale sources')
  if (t.uncertain) warnings.push(t.uncertain + ' to classify or review')
  if (t.unmatched) warnings.push(t.unmatched + ' unmatched movements')
  if (t.excluded) warnings.push(t.excluded + ' excluded accounts')
  if (t.unsupportedFx) warnings.push(t.unsupportedFx + ' accounts without FX conversion')
  return warnings.join(' · ')
}
