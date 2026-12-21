import type { Classification, Entry, ImportRow } from './activity'

export const matchNames = {
  contains: 'Contains', starts_with: 'Starts with', ends_with: 'Ends with', equals: 'Equals',
}
export const ruleSources = { import: 'Imports', manual: 'Manual entries', all: 'Imports and manual entries' }
export const directions = { any: 'Any amount', in: 'Money in', out: 'Money out' }
export interface RuleDefinition {
  name: string
  enabled: boolean
  priority: number
  pattern: string
  match: keyof typeof matchNames
  direction: keyof typeof directions
  source: keyof typeof ruleSources
  minimum: string | null
  maximum: string | null
  kind: Classification['kind'] | ''
  category: string
}
export interface Rule {
  id: string
  version: number
  accountId: string
  definition: RuleDefinition
}
export interface RuleResult extends Pick<RuleDefinition, 'name' | 'category' | 'kind'> {
  id: string
}
export interface RuleReview {
  matched: number
  changes: number
  protected: number
  token: string
  examples: { description: string, amount: string, date: string, before: Classification, after: Classification }[]
}

export function previewClass(row: ImportRow): Classification {
  const { entry, rule } = row
  return row.current ?? row.correction ?? {
    kind: rule?.kind || entry.kind,
    category: rule?.category || entry.category,
    reference: entry.reference,
  }
}

export function classificationLabel(value: Classification) {
  return [actions[value.kind], value.category].filter(Boolean).join(' · ')
}

// Only offer suggestions. A phrase in a bank description is not proof of
// a transfer, and a transfer must stay out of reported spending.
export function transferSuggestion(entry: Entry) {
  return entry.kind === 'unclassified' && /\b(transfer|xfer)\b/i.test(entry.description)
}

export function newDefinition(entry?: Entry, manual = false): RuleDefinition {
  return {
    name: entry?.description.slice(0, 100) || '',
    enabled: true,
    priority: 100,
    pattern: entry?.description || '',
    match: 'contains',
    source: manual ? 'manual' : 'import',
    direction: !entry || entry.amount === '0.00' ? 'any' : entry.amount.startsWith('-') ? 'out' : 'in',
    minimum: null,
    maximum: null,
    kind: entry?.kind === 'unclassified' ? '' : entry?.kind || '',
    category: entry?.category || '',
  }
}
