import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spendingPace } from '../app/utils/timeline.ts'

const row = (date, contribution, treatment = 'spending') => ({ entry: { date }, contribution, treatment })

test('spending pace uses the inclusive period, keeps refunds and stops actuals at the cutoff', () => {
  const pace = spendingPace([
    row('2024-02-26', '44.00'),
    row('2024-02-27', '10.01'),
    row('2024-02-27', '12.00', 'income'),
    row('2024-02-28', null, 'ignored'),
    row('2024-02-29', '-3.00'),
    row('2024-03-01', '1.01'),
  ], '2024-02-27', '2024-02-29', '2024-03-02', 2500n)
  assert.equal(pace.actual, 701n)
  assert.equal(pace.projected, 1168n)
  assert.deepEqual(pace.points.map(p => p.values), [
    [1001n, null, 500n], [1001n, null, 1000n], [701n, 701n, 1500n],
    [null, 934n, 2000n], [null, 1168n, 2500n],
  ])
})

test('closed periods and net credits have no forecast, and empty periods have no activity', () => {
  const first = '2026-01-01'
  const end = '2026-01-31'
  const empty = spendingPace([row(first, null, 'pending')], first, first, end)
  assert.equal(empty.hasActivity, false)
  assert.equal(empty.projected, null)
  const credit = spendingPace([row(first, '-13.71')], first, first, end, 0n)
  assert.equal(credit.projected, null)
  assert.deepEqual(credit.points[0].values, [-1371n, 0n])
  const closed = spendingPace([row(first, '12.11')], first, first, first, 1211n)
  assert.equal(closed.projected, null)
  assert.deepEqual(closed.points.map(p => p.values), [[1211n, 1211n]])
})

test('long ranges keep the first, last and exact cutoff day without a point per day', () => {
  const start = '2014-01-01'
  const cutoff = '2026-03-22'
  const end = '2030-10-01'
  const pace = spendingPace([
    row(start, '1000000000000000.01'), row('2014-01-02', '0.42'), row(cutoff, '0.01'),
  ], start, cutoff, end)
  assert.ok(3 <= pace.points.length && pace.points.length <= 62)
  assert.equal(pace.points[0].values[0], 100000000000000001n)
  assert.deepEqual(pace.points.find(p => p.range === cutoff).values, [100000000000000044n, 100000000000000044n])
  assert.equal(pace.points.at(-1).time, Date.parse(end))
  assert.deepEqual(pace.points.at(-1).values, [null, pace.projected])
})
