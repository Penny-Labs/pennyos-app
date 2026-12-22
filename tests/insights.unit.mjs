import assert from 'node:assert/strict'
import { test } from 'node:test'
import { categoryFlow, compareDates, comparisons, flowLinks, projectedSpending, purchaseLinks } from '../app/utils/insights.ts'

const expense = (category, contribution) => ({ entry: { category }, contribution, treatment: 'spending' })
test('month comparisons include leap days and custom ranges compare equal days', () => {
  assert.deepEqual(compareDates('2024-03-01', '2024-03-31'), { from: '2024-02-01', through: '2024-02-29' })
  assert.deepEqual(compareDates('2025-06-02', '2025-06-04'), { from: '2025-05-30', through: '2025-06-01' })
  assert.equal(compareDates('0001-01-01', '2026-06-30'), undefined)
  assert.equal(projectedSpending('50.05', '2026-06-01', '2026-06-15', '2026-06-30'), 10010n)
})
test('spending flow reconciles net refunds, overspending and discontinued categories', () => {
  const rows = [expense('Food', '35.12'), expense('Clothes', '-12.01'), { treatment: 'income', contribution: '20.05', entry: { category: 'Paycheck' } }]
  const links = flowLinks(rows)
  assert.equal(links.find(l => l.from === 'Shortfall').amount, 306n)
  assertBalanced(links)
  assert.deepEqual(links[0], { from: 'Source · Paycheck', to: 'Cash flow', amount: 2005n })
  assert.equal(links.find(l => l.to === 'Spent · Food').amount, 3512n)
  assert.equal(comparisons(rows, [expense('Travel', '12.43')]).find(c => c.name === 'Travel').change, -1243n)
})

function assertBalanced(links) {
  const stages = new Set(links.map(edge => edge.to))
  for (const node of stages) {
    const outgoing = links.filter(l => l.from === node)
    if (!outgoing.length) continue
    const sum = rows => rows.reduce((total, l) => total + l.amount, 0n)
    assert.equal(sum(links.filter(l => l.to === node)), sum(outgoing), node)
  }
  assert.ok(links.every(l => l.amount > 0n && l.from !== l.to))
}

test('full-period flows bound both tails and do not mistake the remainder for a bank balance', () => {
  const sources = Array.from({ length: 11 }, (_, i) => ({ name: String(i), amount: 100n }))
  const expenses = Array.from({ length: 12 }, (_, i) => ({ name: String(i), amount: 25n }))
  const links = categoryFlow(sources, expenses)
  assertBalanced(links)
  assert.equal(links.find(e => e.from === 'Other income').amount, 700n)
  assert.equal(links.find(e => e.to === 'Other expenses').amount, 150n)
  assert.equal(links.find(e => e.to === 'Left over').amount, 800n)
  assert.deepEqual(categoryFlow([], [{ name: 'Returns', amount: -430n }]), [
    { from: 'Net refunds', to: 'Cash flow', amount: 430n },
    { from: 'Cash flow', to: 'Left over', amount: 430n },
  ])
  assert.deepEqual(categoryFlow([], []), [])
})

test('merchant flows follow paid portions, even if names repeat across columns', () => {
  const items = Array.from({ length: 240 }, (_, i) => ({
    entry: { category: String(i % 12), description: String(i % 10) }, treatment: 'spending', contribution: '40.21',
  }))
  const links = purchaseLinks([...items, expense('1', '-2.55'), { treatment: 'ignored', contribution: '900.00' }])
  assertBalanced(links)
  assert.equal(links.filter(e => e.from === 'Purchases').reduce((n, e) => n + e.amount, 0n), 240n * 4021n)
  assert.ok(links.length <= 7 + 49)
  assert.ok(links.some(l => l.to === 'Other merchants'))
  assert.ok(links.some(l => l.from === 'Other expenses'))
  assert.deepEqual(purchaseLinks([expense('1', '-4.33')]), [])
})

test('category comparisons rank changes and distinguish an absent category from a net zero', () => {
  const changes = comparisons(
    [expense('Food', '12.00'), expense('Food', '-12.00'), expense('Books', '-1.10'), expense('Bills', '2000')],
    [expense('Bills', '2000.01'), expense('Travel', '80'), expense('Food', '6.40')],
  )
  assert.deepEqual(changes.map(r => [r.name, r.change, r.count, r.priorCount]), [
    ['Travel', -8000n, 0, 1], ['Food', -640n, 2, 1], ['Books', -110n, 1, 0], ['Bills', -1n, 1, 1],
  ])
})
