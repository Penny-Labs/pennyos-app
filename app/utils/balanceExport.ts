import type { BalanceSheet, CompositionLine } from './reports'
import { csvText } from './ledger.ts'
import { accountLabel, sourceName } from './finance.ts'

export function balanceTreatment(line: CompositionLine, embeddedIn?: string) {
  switch (line.treatment) {
    case 'asset': return line.account.method === 'reported' ? 'Reported value' : 'Sum of positions'
    case 'debt': return 'Deducted once'
    case 'embedded': return 'Already in ' + embeddedIn
    case 'underlying_business': return 'Replaced by selected business accounts'
    case 'excluded': return 'Excluded by account setting'
    case 'unsupported_fx': return 'No FX conversion'
  }
}

export function balanceStatement(report: BalanceSheet, portfolio: boolean) {
  const measure = portfolio ? report.portfolio : report.netWorth
  const change = portfolio ? report.portfolioChange : report.netChange
  const changes = new Map(change?.components.map(c => [c.accountId, c.amount]))
  const lines = report.composition.filter(line => !portfolio || line.account.capabilities.holdings)
  const names = new Map(lines.map(({ account: a }) => [a.id, accountLabel(a)]))
  const rows = lines.map(line => ({
    account: line.account,
    value: line.contribution,
    counted: line.treatment === 'asset' || line.treatment === 'debt',
    source: sourceName(line.account, line.account.valueSource),
    treatment: balanceTreatment(line, names.get(line.account.embeddedIn ?? '')),
    change: changes.get(line.account.id),
  }))
  const history = report.history.filter(point => !portfolio || point.observations.some(o => names.has(o.accountId)))
    .map(point => ({
      date: point.date,
      value: portfolio ? point.portfolio : point.netWorth,
      known: portfolio ? point.portfolioKnown : point.known,
    }))
  const mode = report.period.mode === 'fixture' ? 'Sample records' : 'My records'
  return { rows, history, mode, change, measure, period: report.period }
}

type Statement = ReturnType<typeof balanceStatement>

export function balanceCSV({ rows, mode, period, change }: Statement) {
  const parts = ['\uFEFFData,Through,Account,Type,Source,Valuation date,Stale,Currency,Balance,Treatment,USD contribution,Change from,Change through,USD change\r\n']
  for (const item of rows) {
    const a = item.account
    parts.push([
      mode, period.through, csvText(accountLabel(a)), a.kind, csvText(item.source), a.effective, a.stale, a.currency,
      a.balance ?? '', csvText(item.treatment), item.value ?? '', change?.from ?? '', change?.through ?? '', item.change ?? '',
    ].join(',') + '\r\n')
  }
  return parts
}

export function balanceHistoryCSV({ history, mode, measure }: Statement) {
  const parts = ['\uFEFFData,Observation date,Accounts valued,Accounts expected,USD total\r\n']
  for (const point of history) {
    parts.push([mode, point.date, point.known, measure.expected, point.value ?? ''].join(',') + '\r\n')
  }
  return parts
}
