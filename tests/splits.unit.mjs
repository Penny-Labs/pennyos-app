import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allocatedRows, canSplit, distribute, matchingParts, percentageAmounts } from '../app/utils/splits.ts'
import { categoryLabel, cents, exportRow, flowSummary, matchesQuery, spendingBy } from '../app/utils/ledger.ts'
import { activityPoints } from '../app/utils/charts.ts'
import { budgetResults } from '../app/utils/planning.ts'
import { flowLinks } from '../app/utils/insights.ts'

const row = {
  id: 'order',
  entry: { amount: '-52.01', date: '2026-04-10', category: 'Other', kind: 'expense', description: 'Grocery store', currency: 'USD' },
  split: { amount: '-52.01', kind: 'expense', parts: [
    { category: 'Food', amount: '24.01' }, { category: 'Supplies', amount: '4.00', notes: 'Personal', ignored: true },
    { category: 'Food', amount: '24.00', notes: 'Lunch' },
  ] },
  details: { notes: 'Receipt' }, treatment: 'spending', contribution: '48.01',
}

test('equal and percent splits assign every cent and leave incomplete percentages unsaved', () => {
  assert.deepEqual(distribute(101n, [1n, 1n, 1n]), ['0.34', '0.34', '0.33'])
  assert.deepEqual(percentageAmounts(5201n, ['60', '40']), ['31.21', '20.80'])
  assert.deepEqual(percentageAmounts(101n, ['33.33', '33.33', '33.34']), ['0.34', '0.33', '0.34'])
  assert.equal(percentageAmounts(1200n, ['34.00', '']), undefined)
  assert.equal(percentageAmounts(1200n, ['100', '0']), undefined)
  const total = 900719925474099301n
  assert.equal(distribute(total, [4n, 3n, 10n]).reduce((sum, a) => sum + cents(a), 0n), total)
  assert.ok(canSplit(row))
  assert.ok(!canSplit({ ...row, entry: { ...row.entry, kind: 'transfer' } }))
})

test('split categories, ignored portions, refunds, exports and budget totals agree', () => {
  const parts = allocatedRows([row])
  assert.equal(categoryLabel(row), 'Food · Supplies')
  assert.equal(matchesQuery(row, 'lunch'), true)
  assert.deepEqual(spendingBy(parts, r => r.entry.category), [{ name: 'Food', amount: 4801n, count: 1 }])
  assert.equal(flowSummary(parts).spending, 4801n)
  assert.equal(matchingParts([row], 'Food', 'spending').length, 2)
  assert.equal(matchingParts([row], 'Supplies', 'spending').length, 0)
  assert.equal(matchingParts([row], null, 'ignored').length, 1)
  assert.equal(flowLinks(parts)[0].amount, 4801n)
  assert.equal(budgetResults([{ name: 'Food' }], { target: '60.00', allocations: [{ category: 'Food', amount: '60.00' }] }, parts)[0].spent, 4801n)
  assert.equal(activityPoints({ records: [row] }, false)[0].out, '-48.01')
  assert.ok(exportRow(parts[1], 'Bank').includes('"Supplies","",-4.00,USD,expense,ignored'))
  assert.equal(parts[1].details.notes, 'Receipt\nPersonal')
  assert.equal(parts[1].portion, 2)
  const refund = { ...row, entry: { ...row.entry, kind: 'refund', amount: '52.01' }, contribution: '-48.01' }
  assert.equal(flowSummary(allocatedRows([refund])).spending, -4801n)
  assert.equal(activityPoints({ records: [refund] }, false)[0].value, '48.01')
})

test('hold a changed statement out of charts and export its actual amount until reviewed', () => {
  const changed = { ...row, entry: { ...row.entry, amount: '-62.70' }, treatment: 'uncertain', contribution: null, split: { ...row.split, needsReview: true } }
  assert.deepEqual(activityPoints({ records: [changed] }, false), [])
  assert.deepEqual(matchingParts([changed], 'Food', 'split-review'), [changed])
  assert.equal(flowSummary(allocatedRows([changed])).spending, 0n)
  assert.ok(exportRow(changed, 'Bank').includes(',-62.70,USD'))
})
