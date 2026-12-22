import assert from 'node:assert/strict'
import { test } from 'node:test'
import { estimateBudget } from '../app/utils/budgetHistory.ts'
import { allocationTotals } from '../app/utils/planning.ts'

test('monthly estimates combine child spending at the parent, reserve unlabeled spending and round once', () => {
  const labels = [{ name: 'Food', parent: '' }, { name: 'Groceries', parent: 'Food' }]
  const history = {
    months: [{ month: '2026-01' }, { month: '2026-03' }],
    income: '2000.01', spending: '115.01', categories: [
      { category: 'Groceries', amount: '75.00' }, { category: 'Food', amount: '25.01' },
      { category: 'food', amount: '5.00' }, { category: '', amount: '10.00' },
    ],
  }
  const estimate = estimateBudget(history, labels)
  assert.equal(estimate.earnings, '1000.01')
  assert.equal(estimate.target, '57.51')
  assert.deepEqual(estimate.allocations, [{ category: 'Food', amount: '50.01' }])
  assert.equal(allocationTotals(labels, estimate).remaining, 750n)
})

test('refunds in other categories never cause over-allocation or negative targets', () => {
  const history = { months: [{}], income: '0.00', spending: '1.50',
    categories: [{ category: 'Cafe', amount: '2.00' }, { category: 'Refund', amount: '-0.50' }] }
  assert.deepEqual(estimateBudget(history, []).allocations, [{ category: 'Cafe', amount: '1.50' }])
  assert.equal(estimateBudget({ ...history, months: [] }, []), undefined)
  assert.deepEqual(estimateBudget({ ...history, spending: '-1.00', categories: [{ category: 'Cafe', amount: '-1.00' }] }, []),
    { target: '0.00', earnings: '0.00', allocations: [] })
})
