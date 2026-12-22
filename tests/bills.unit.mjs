import assert from 'node:assert/strict'
import { test } from 'node:test'
import { billBudget } from '../app/utils/insights.ts'
import { plannedCount, upcoming } from '../app/utils/schedule.ts'

const bill = {
  name: 'The studio', match: 'studio', accountId: 'bank', kind: 'subscription', currency: 'USD',
  frequency: 'weekly', amount: '10', status: 'active', start: '2026-04-01', paidThrough: '2026-04-08',
}
test('budget counts actual due dates, including paid dates and irregular calendar endings', () => {
  for (const frequency of ['once', 'weekly', 'biweekly', 'monthly', 'quarterly', 'annual', 'semiannual']) {
    const item = { ...bill, start: '2024-01-31', frequency }
    for (const [from, through] of [['2024-01-31', '2024-02-28'], ['2024-02-15', '2025-02-28'], ['2025-01-01', '2026-05-19'], ['2024-01-01', '2024-01-03']]) {
      const count = upcoming([{ ...item, paidThrough: '' }], from, through).length
      assert.equal(plannedCount(item, from, through), count, frequency)
    }
  }
})

test('bill totals reconcile without including unrelated merchants, pending entries or other accounts', () => {
  const row = (description, category, contribution) => ({ treatment: 'spending', contribution, accountId: 'bank', entry: { description, category, currency: 'USD' } })
  const rows = [
    row('Studio Ref 12345', 'Sports', '10.00'), row('Phone', 'Bills', '5.00'), row('Rental rebate', 'Utilities', '-0.75'),
    row('Studio Pottery', 'Leisure', '12.25'), { ...row('Studio', 'Sports', '10'), accountId: 'card' },
    { ...row('Studio', 'Sports', '10'), treatment: 'pending' },
  ]
  const result = billBudget(rows, [bill, { ...bill, status: 'cancelled' }, { ...bill, kind: 'income' }], '2026-04-01', '2026-04-30', 15000n)
  assert.equal(result.plans.length, 1)
  assert.equal(result.plans[0].count, 5)
  assert.deepEqual(result.rows.map(row => [row.planned, row.spent]), [[5000n, 1425n], [10000n, 2225n]])
})
