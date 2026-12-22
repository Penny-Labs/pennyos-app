import type { Account, Book } from './finance'
import type { Schedule } from './schedule'

export type ExpenseAlerts = {
  scheduleVersion: number
  expenses: { id: string, accountId: string, revision: number, date: string, description: string, contribution: string }[]
}

export type AlertState = { version: number, hidden: Record<string, string> }
export type AlertEvent = (string | number | null)[]
export type LocalAlert = { event: AlertEvent, text: string, action: string, to: ReturnType<Book['link']> }

export function balanceEvent(a: Account, limits: Schedule['thresholds']): AlertEvent {
  return ['balance', a.id, a.effective, a.balance, a.kind === 'bank' ? limits.minimumCash : limits.maximumCard]
}

// Use stable event fields so a wording change or a sort does not resurface
// an alert. Keep financial text and navigation URLs out of saved preferences.
export async function alertKey(event: AlertEvent) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(event)))
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('')
}

export function alertHidden(state: AlertState | undefined, key: string, today: string) {
  const until = state?.hidden[key]
  return until !== undefined && (!until || until > today)
}
