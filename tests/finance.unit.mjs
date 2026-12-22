import assert from 'node:assert/strict'
import { test } from 'node:test'
import { activityPoints, priceScale, unitPrices } from '../app/utils/charts.ts'
import { newDefinition, previewClass, transferSuggestion } from '../app/utils/rules.ts'

test('daily and monthly charts separate signed flows and include only recorded USD activity', () => {
  const row = (date, amount, treatment) => ({ entry: { date, amount }, treatment })
  const records = [
    row('2026-05-10', '0.01', 'income'),
    row('2026-04-25', '-0.01', 'uncertain'),
    row('2026-04-01', '9007199254740993.00', 'income'),
    row('2026-04-25', '-25.90', 'movement'),
    row('2026-04-25', '0.23', 'income'),
    row('2026-04-25', '2.00', 'unsupported_fx'),
    row("2026-04-25", "-123.45", "ignored"),
    row("2026-04-25", "18.00", "pending"),
    row('2026-04-27', '-3.50', 'excluded'),
  ]
  assert.deepEqual(activityPoints({ records }, false), [
    { date: '2026-04-01', value: '9007199254740993.00', out: '0.00' },
    { date: '2026-04-25', value: '0.23', out: '-25.91' },
    { date: '2026-05-10', value: '0.01', out: '0.00' },
  ])
  assert.deepEqual(activityPoints({ records }, true), [
    { date: '2026-04-01', value: '9007199254740993.23', out: '-25.91' },
    { date: '2026-05-01', value: '0.01', out: '0.00' },
  ])
})

test('a one-cent move remains visible even above the safe integer range', () => {
  const scale = priceScale([{ value: null }, { value: '9007199254740993.45' }])
  assert.equal(scale.offset, '9007199254740993.45')
  assert.equal(scale.coordinate('9007199254740993.46'), 0.01)
  assert.equal(scale.coordinate('9007199254740993.44'), -0.01)
  assert.equal(priceScale([{ value: '10.00' }]).coordinate('10.00'), 10)
})

test('prices use the latest selected statement each day, retaining gaps and real zeroes', () => {
  const statement = (date, value, quantity = '2', sourceId = 'bank') => ({
    date, sourceId,
    positions: value === undefined ? [] : [{ symbol: 'FUND', value, quantity }],
  })
  const account = {
    sources: [{ id: 'bank', fields: ['holdings'] }, { id: 'other', fields: [] }],
    statements: [
      statement('2026-05-01', '50.00'),
      statement('2026-04-30', '200.00', '2', 'other'),
      statement('2026-04-30', '19.99'),
      statement('2026-04-30', '14.00'),
      statement('2026-04-25', null),
      statement('2026-04-24', '0.00'),
      statement('2026-04-22'),
      statement('2026-04-01', '0.01', '0.00000001'),
      statement('2026-03-30', '40.00'),
    ],
  }
  assert.deepEqual(unitPrices(account, 'FUND', '2026-04-01', '2026-04-30'), [
    { date: '2026-04-01', value: '1000000.00' },
    { date: '2026-04-22', value: null },
    { date: '2026-04-24', value: '0.00' },
    { date: '2026-04-25', value: null },
    { date: '2026-04-30', value: '10.00' },
  ])
})

test('an applied classification or a preview correction takes priority over a rule', () => {
  const entry = { kind: 'unclassified', category: 'Bank label', reference: 'pair-1' }
  const rule = { kind: 'expense', category: '' }
  const correction = { kind: 'transfer', category: 'Savings', reference: 'new-pair' }
  const current = { kind: 'transfer', category: '', reference: 'new-pair' }
  assert.deepEqual(previewClass({ entry, rule }), { ...entry, kind: 'expense' })
  assert.deepEqual(previewClass({ entry, rule, correction }), correction)
  assert.deepEqual(previewClass({ entry, rule, correction, current }), current)
})

test('a transfer description is a suggestion until the user selects a classification', () => {
  const entry = { description: 'Recurring transfer to savings', amount: '-15.00', kind: 'unclassified' }
  assert.equal(transferSuggestion(entry), true)
  assert.equal(transferSuggestion({ ...entry, kind: 'expense' }), false)
  const draft = newDefinition(entry)
  assert.equal(draft.kind, '')
  assert.equal(draft.direction, 'out')
  assert.equal(draft.source, 'import')
  const selected = newDefinition({ ...entry, kind: 'transfer', category: 'Savings' }, true)
  assert.equal(selected.source, 'manual')
  assert.equal(selected.kind, 'transfer')
  assert.equal(selected.category, 'Savings')
})
