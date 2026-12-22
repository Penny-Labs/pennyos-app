import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextDue, upcoming, monthlyCost, goalProgress } from '../app/utils/schedule.ts'

const rent = { start: '2024-01-31', status: 'active', frequency: 'monthly', amount: '741.34' }

test('recurring dates keep their original anchor after short months and leap years', () => {
  assert.equal(nextDue(rent, '2024-02-01'), '2024-02-29')
  assert.equal(nextDue(rent, '2024-03-01'), '2024-03-31')
  assert.equal(nextDue(rent, '2025-02-28'), '2025-02-28')
  assert.equal(nextDue({ ...rent, paidThrough: '2025-02-28' }, '2025-02-01'), '2025-03-31')
  assert.equal(nextDue({ ...rent, frequency: 'annual', start: '2024-02-29' }, '2025-02-01'), '2025-02-28')
  assert.equal(nextDue({ ...rent, frequency: 'quarterly' }, '2024-04-01'), '2024-04-30')
  assert.equal(nextDue({ ...rent, frequency: 'once' }, '2024-04-01'), '')
  assert.equal(nextDue({ ...rent, status: 'paused' }, '2024-04-01'), '')
})

test('calendar shows weekly amounts separately and never bills a cancelled item', () => {
  const weekly = { ...rent, frequency: 'weekly', amount: '6.00' }
  assert.deepEqual(upcoming([weekly], '2024-02-01', '2024-02-29').map(o => o.date), ['2024-02-07', '2024-02-14', '2024-02-21', '2024-02-28'])
  assert.equal(monthlyCost(weekly), 2600n)
  assert.equal(monthlyCost({ ...rent, status: 'cancelled' }), 0n)
})

test('goal progress uses linked values and rounds the required contribution up', () => {
  const goal = { saved: '0', target: '100', by: '2026-03-31', monthly: '30' }
  assert.equal(goalProgress(goal, new Map(), '2026-01-15').required, 3334n)
  const linked = { ...goal, accountId: 'bank' }
  assert.equal(goalProgress(linked, new Map(), '2026-01-15'), null)
  assert.equal(goalProgress(linked, new Map([['bank', { balance: '10' }]]), '2026-01-15').onTrack, true)
})
