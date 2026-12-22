import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareDates, comparisons, flowLinks, projectedSpending } from '../app/utils/insights.ts'

const expense = (category, contribution) => ({ entry: { category }, contribution, treatment: 'spending' })
test('month comparisons include leap days and custom ranges compare equal days', () => {
  assert.deepEqual(compareDates('2024-03-01', '2024-03-31'), { from: '2024-02-01', through: '2024-02-29' })
  assert.deepEqual(compareDates('2025-06-02', '2025-06-04'), { from: '2025-05-30', through: '2025-06-01' })
  assert.equal(compareDates('0001-01-01', '2026-06-30'), undefined)
  assert.equal(projectedSpending('50.05', '2026-06-01', '2026-06-15', '2026-06-30'), 10010n)
})
test('spending flow reconciles net refunds, overspending and discontinued categories', () => {
  const rows = [expense('Food', '35.12'), expense('Clothes', '-12.01'), { treatment: 'income', contribution: '20.05' }]
  const links = flowLinks(rows)
  assert.equal(links.find(l => l.from === 'Shortfall').amount, 306n)
  assert.equal(links.reduce((sum, l) => sum + (l.from === 'Cash flow' ? l.amount : -l.amount), 0n), 0n)
  assert.equal(comparisons(rows, [expense('Travel', '12.43')]).find(c => c.name === 'Travel').change, -1243n)
})
