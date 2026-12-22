import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cashGranularity, cashTimeline } from '../app/utils/timeline.ts'
import { demoActivity, demoHistory } from '../app/utils/demoData.ts'
import { flowSummary } from '../app/utils/ledger.ts'

test('cash flow separates daily refunds and preserves exact cumulative amounts and zero days', () => {
  const history = [
    { from: '2024-02-28', through: '2024-02-28', income: '9999999999999999.99', spending: '50.00' },
    { from: '2024-02-29', through: '2024-02-29', income: '0.00', spending: '0.00' },
    { from: '2024-03-01', through: '2024-03-01', income: '0.02', spending: '-3.46' },
  ]
  assert.equal(cashGranularity(history), 'Daily')
  const daily = cashTimeline(history, false)
  assert.equal(daily[1].label, 'Feb 29')
  assert.deepEqual(daily[1].values, [0n, 0n, 0n])
  assert.deepEqual(daily[2].values, [2n, -346n, 348n])
  const cumulative = cashTimeline(history, true)
  assert.equal(cumulative.at(-1).range, '2024-02-28 – 2024-03-01')
  assert.deepEqual(cumulative.at(-1).values, [1000000000000000001n, 4654n, 999999999999995347n])
  assert.equal(cashGranularity([{ from: '2024-01-25', through: '2024-01-31' }]), 'Monthly')
  assert.equal(cashGranularity([{ from: '2024-01-25', through: '2024-12-31' }]), 'Yearly')
  assert.equal(cashGranularity([{ from: '2000-01-25', through: '2010-12-31' }]), 'By period')
})

test('demo timeline uses the exact visible 30 days and recomputes after edits', () => {
  const today = '2026-01-18'
  const records = demoActivity(today)
  records[0].treatment = 'ignored'
  const history = demoHistory(records, today)
  const { income, spending, net } = flowSummary(records)
  assert.equal(history.length, 30)
  assert.equal(history[0].from, '2025-12-20')
  assert.equal(history.at(-1).through, today)
  assert.deepEqual(cashTimeline(history, true).at(-1).values, [income, spending, net])
})
