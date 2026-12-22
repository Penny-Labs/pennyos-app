import { cents } from './ledger.ts'
import type { Account } from './finance'

export const frequencies = {
  once: 'One time', weekly: 'Weekly', biweekly: 'Every two weeks', monthly: 'Monthly',
  quarterly: 'Quarterly', semiannual: 'Every six months', annual: 'Yearly',
}
export const recurringKinds = { bill: 'Bill', subscription: 'Subscription', income: 'Income' }
export const reviews = { cancel: 'Review cancellation', negotiate: 'Review price', trial: 'Trial ending' }
export type RecurringItem = {
  id: string
  name: string
  kind: keyof typeof recurringKinds
  accountId: string
  amount: string
  currency: string
  frequency: keyof typeof frequencies
  start: string
  status: 'active' | 'paused' | 'cancelled' | 'dismissed'
  match: string
  review: keyof typeof reviews | ''
  notes: string
  reminder: number
  paidThrough: string
}
export type RecurringSeries = Pick<RecurringItem, 'accountId' | 'name' | 'kind' | 'match' | 'currency' | 'frequency'> & {
  trackedOnly?: boolean
  trackedBy?: string[]
  history: { date: string, entryId: string, amount: string }[]
}
export type SavingsGoal = {
  id: string, name: string, accountId: string, target: string, by: string, saved: string, monthly: string, currency: string
}
export type Schedule = {
  version: number
  items: RecurringItem[]
  goals: SavingsGoal[]
  thresholds: { minimumCash: string | null, maximumCard: string | null, largeExpense: string | null }
}
export type SaveSchedule = (value: Schedule) => Promise<boolean>
export type Due = { item: RecurringItem, date: string }

export function addDays(iso: string, count: number) {
  const date = new Date(iso + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

export function monthDistance(start: string, end: string) {
  return (Number(end.slice(0, 4)) - Number(start.slice(0, 4))) * 12 + Number(end.slice(5, 7)) - Number(start.slice(5, 7))
}

// Always calculate dates from the original anchor. A Jan 31 charge can
// fall on Feb 28 and still return to Mar 31.
export function nextDue(item: RecurringItem, from: string) {
  if (item.status !== 'active') return ''
  if (item.paidThrough && item.paidThrough >= from) from = addDays(item.paidThrough, 1)
  if (item.start >= from) return item.start
  if (item.frequency === 'once') return ''
  if (item.frequency === 'weekly' || item.frequency === 'biweekly') {
    const interval = item.frequency === 'weekly' ? 7 : 14
    const days = (Date.parse(from) - Date.parse(item.start)) / 86400000
    return addDays(item.start, Math.ceil(days / interval) * interval)
  }
  const step = { monthly: 1, quarterly: 3, semiannual: 6, annual: 12 }[item.frequency]
  const periods = Math.floor(monthDistance(item.start, from) / step)
  function onMonth(offset: number) {
    const date = new Date(item.start + 'T00:00:00Z')
    const day = date.getUTCDate()
    date.setUTCMonth(date.getUTCMonth() + offset * step + 1, 0)
    date.setUTCDate(Math.min(day, date.getUTCDate()))
    return date.toISOString().slice(0, 10)
  }
  const date = onMonth(periods)
  return date >= from ? date : onMonth(periods + 1)
}

// Count the full plan independently of payments already recorded. A weekly
// charge can occur four or five times in a calendar month.
export function plannedCount(item: RecurringItem, from: string, through: string) {
  const plan = { ...item, paidThrough: '' }
  const first = nextDue(plan, from)
  if (!first || first > through) return 0
  if (item.frequency === 'once') return 1
  if (item.frequency === 'weekly' || item.frequency === 'biweekly') {
    const days = (Date.parse(through) - Date.parse(first)) / 86400000
    return 1 + Math.floor(days / (item.frequency === 'weekly' ? 7 : 14))
  }
  const step = { monthly: 1, quarterly: 3, semiannual: 6, annual: 12 }[item.frequency]
  const distance = monthDistance(first, through)
  const next = nextDue(plan, through.slice(0, 8) + '01')
  return 1 + Math.floor(distance / step) - (distance % step === 0 && next > through ? 1 : 0)
}

export function upcoming(items: RecurringItem[], from: string, through: string) {
  const list: Due[] = []
  for (const item of items) {
    let date = nextDue(item, from)
    while (date && date >= from && date <= through) {
      list.push({ item, date })
      if (date >= through) break
      date = nextDue(item, addDays(date, 1))
    }
  }
  return list.sort((a, b) => a.date.localeCompare(b.date) || a.item.name.localeCompare(b.item.name))
}

export function monthlyCost(item: RecurringItem) {
  const perYear = { weekly: 52n, biweekly: 26n, monthly: 12n, quarterly: 4n, semiannual: 2n, annual: 1n, once: 0n }
  return item.status === 'active' ? (cents(item.amount) * perYear[item.frequency] + 6n) / 12n : 0n
}

export function matchesSeries(item: RecurringItem, series: RecurringSeries) {
  return item.accountId === series.accountId && (series.trackedBy?.includes(item.id) || (item.match || item.name.toLowerCase()) === series.match)
    && (item.kind === 'income') === (series.kind === 'income')
}

// A statement may confirm a newer payment than the manually saved schedule.
export function effectiveSchedule(items: RecurringItem[], series: RecurringSeries[]) {
  return items.map((item) => {
    const paid = series.find(s => matchesSeries(item, s))?.history[0]?.date
    return paid && paid > item.paidThrough ? { ...item, paidThrough: paid } : item
  })
}

export function balanceWarnings(accounts: Account[], limits: Schedule['thresholds']) {
  return accounts.filter((a) => {
    if (!a.included || a.currency !== 'USD' || a.balance === null) return false
    return (a.kind === 'bank' && limits.minimumCash && cents(a.balance) < cents(limits.minimumCash))
      || (a.kind === 'card' && limits.maximumCard && cents(a.balance) > cents(limits.maximumCard))
  })
}

export function goalProgress(goal: SavingsGoal, accounts: Map<string, Account>, today: string) {
  const account = accounts.get(goal.accountId)
  const balance = goal.accountId ? account?.balance : goal.saved
  if (balance == null) return null
  const saved = cents(balance)
  const target = cents(goal.target)
  const remaining = saved >= target ? 0n : target - saved
  const months = BigInt(Math.max(1, monthDistance(today, goal.by) + 1))
  const required = (remaining + months - 1n) / months
  const planned = cents(goal.monthly)
  return { saved, target, remaining, required, planned, onTrack: planned >= required && today <= goal.by, account }
}
