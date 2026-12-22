import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allocationTotals, budgetResults, monthRange } from '../app/utils/planning.ts'

test('a subcategory consumes its parent once, including when refunds exceed expenses', () => {
  const categories = [{ name: 'Food', parent: '' }, { name: 'Produce', parent: 'Food' }]
  const period = { target: '200.00', allocations: [{ category: 'Food', amount: '100.00' }, { category: 'Produce', amount: '99.99' }] }
  const row = (category, contribution) => ({ entry: { category }, contribution, treatment: 'spending' })
  const totals = allocationTotals(categories, period)
  assert.equal(totals.remaining, 10000n)
  assert.equal(totals.used.get('Food'), 9999n)
  assert.equal(totals.warning, '')
  const results = budgetResults(categories, period, [row('Food', '70.00'), row('Produce', '-10.25'), row('', '30.00')])
  assert.deepEqual(results.map(r => r.spent), [5975n, -1025n, 3000n])
  period.allocations[1].amount = '100.01'
  assert.match(allocationTotals(categories, period).warning, /exceed/)
})

test('calendar periods honor leap days and year boundaries', () => {
  assert.deepEqual(monthRange('2024-01-31', 1), { from: '2024-02-01', through: '2024-02-29' })
  assert.equal(monthRange('2027-01-30', -1).from, '2026-12-01')
})
