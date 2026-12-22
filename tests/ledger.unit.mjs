import assert from 'node:assert/strict'
import { test } from 'node:test'
import { amountInput, cents, exportRow, flowSummary, sortEntries, spendingBy, transactionFile, transactionIgnored } from '../app/utils/ledger.ts'

function record(description, amount, treatment, contribution) {
  return {
    entry: { description, amount, date: '2026-04-01', category: 'Food', currency: 'USD', kind: 'expense' },
    treatment, details: { tags: ['Trip'], notes: 'Two "quoted", lines\nhere' }, contribution,
  }
}

test('JSON exports exact user values across chunks without revision metadata', () => {
  const note = 'A, "quote"\nand more'
  const rows = Array.from({ length: 1030 }, (_, index) => {
    const row = record('=Shop ' + index, '-9007199254740993.45', 'spending', '9007199254740993.45')
    row.details.notes = note
    row.reviewKey = 'private'
    row.sourceValues = { description: 'Source name' }
    return row
  })
  const json = transactionFile(rows, () => '@Bank', 'json').join('')
  const data = JSON.parse(json)
  assert.equal(data.length, 1030)
  assert.equal(data[1024].description, '=Shop 1024')
  assert.equal(data[1029].amount, '-9007199254740993.45')
  assert.equal(data[0].account, '@Bank')
  assert.equal(data[0].notes, note)
  assert.deepEqual(data[0].tags, ['Trip'])
  assert.ok(!json.includes('private') && !json.includes('Source name'))
  assert.deepEqual(JSON.parse(transactionFile([], () => '', 'json').join('')), [])
})

test('export quotes multiline fields, guards formulas and retains signed amounts', () => {
  const row = exportRow(record('=1+1', '-12.01', 'spending', '12.01'), '  @account')
  assert.ok(row.startsWith("2026-04-01,\"'=1+1\",\"'  @account\",\"Food\",\"Trip\",-12.01,USD"))
  assert.ok(row.includes('"Two ""quoted"", lines\nhere"'))
  assert.ok(row.endsWith('\r\n'))
})

test('rule exclusions appear in CSV until an explicit report inclusion overrides them', () => {
  const row = record('Art school', '-12.01', 'ignored', null)
  row.rule = { ignore: true }
  assert.equal(transactionIgnored(row), true)
  assert.match(exportRow(row, 'Bank'), /,false,true,false,/)
  row.details.ignored = false
  assert.equal(transactionIgnored(row), false)
  assert.match(exportRow(row, 'Bank'), /,false,false,false,/)
})

test('filter amounts and aggregate refunds without floating point approximations', () => {
  const records = [
    record('Refund', '0.02', 'spending', '-0.02'),
    record('Breakfast', '-9007199254740993.01', 'spending', '9007199254740993.01'),
    record('Transfer', '-123.45', 'movement', null),
    record('Pending', '54.00', 'pending', null),
  ]
  assert.equal(cents('-0.01'), -1n)
  assert.equal(amountInput('1.2'), 120n)
  assert.equal(amountInput('1.222'), null)
  assert.equal(amountInput(''), null)
  assert.equal(flowSummary(records).net, -900719925474099299n)
  assert.deepEqual(spendingBy(records, r => r.entry.category), [{ name: 'Food', amount: 900719925474099299n, count: 2 }])
  assert.equal(sortEntries(records, 'amount', true)[0].entry.description, 'Breakfast')
})
