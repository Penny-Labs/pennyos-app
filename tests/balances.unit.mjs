import { test } from 'node:test'
import assert from 'node:assert/strict'
import { balanceStatement, balanceCSV, balanceHistoryCSV } from '../app/utils/balanceExport.ts'

function line(id, balance, treatment = 'asset', holdings = false) {
  return {
    treatment, contribution: treatment === 'debt' ? '-' + balance : treatment === 'asset' ? balance : null,
    account: {
      id, name: id, kind: holdings ? 'brokerage' : treatment === 'debt' ? 'card' : 'bank', method: 'reported',
      valueSource: 'source', sources: [{ id: 'source', label: ' =Bank, "A"' }], balance, effective: '2026-04-25',
      capabilities: { holdings }, currency: treatment === 'unsupported_fx' ? 'GBP' : 'USD', stale: false,
    },
  }
}

const sheet = {
  period: { mode: 'fixture', through: '2026-04-30' },
  composition: [
    line('Fund', '250.05', 'asset', true), line('=Credit', '130.00', 'debt'), line('Other', null),
    line('London', '21.00', 'unsupported_fx'), line('Excluded', '19.99', 'excluded', true),
  ],
  portfolio: { expected: 1 }, netWorth: { expected: 4 }, netChange: null,
  portfolioChange: { from: '2026-04-01', through: '2026-04-25', components: [{ accountId: 'Fund', amount: '-1.50' }] },
  history: [
    { date: '2026-04-01', known: 1, portfolioKnown: 1, portfolio: '251.55', netWorth: null, observations: [{ accountId: 'Fund' }] },
    { date: '2026-04-10', known: 1, portfolioKnown: 0, portfolio: null, netWorth: null, observations: [{ accountId: '=Credit' }] },
    { date: '2026-04-25', known: 2, portfolioKnown: 1, portfolio: '250.05', netWorth: null, observations: [{ accountId: 'Fund' }] },
  ],
}

test('balance exports distinguish same-named accounts without changing the stored name', () => {
  const a = line('first', '10.00')
  const b = line('second', '20.00')
  a.account.name = b.account.name = 'Checking'
  a.account.institution = 'Wells Fargo'
  b.account.institution = 'City, State & Trust'
  const csv = balanceCSV(balanceStatement({ ...sheet, composition: [a, b] }, false)).join('')
  assert.ok(csv.includes('"Checking · Wells Fargo",bank'))
  assert.ok(csv.includes('"Checking · City, State & Trust",bank'))
  assert.equal(a.account.name, 'Checking')
})

test('balance statement protects spreadsheet fields, keeps debt signed and never invents missing values', () => {
  const statement = balanceStatement(sheet, false)
  const csv = balanceCSV(statement).join('')
  assert.ok(csv.includes(`Sample records,2026-04-30,"'=Credit",card,"' =Bank, ""A"""`))
  assert.ok(csv.includes('USD,130.00,"Deducted once",-130.00,,,'))
  assert.ok(csv.includes('GBP,21.00,"No FX conversion",,,,'))
  assert.ok(csv.includes('USD,,"Reported value",,,,'))
  assert.ok(balanceHistoryCSV(statement).join('').includes('2026-04-10,1,4,\r\n'))
})

test('portfolio exports include only investment accounts, compare complete dates and keep excluded rows identifiable', () => {
  const statement = balanceStatement(sheet, true)
  assert.deepEqual(statement.rows.map(r => r.account.id), ['Fund', 'Excluded'])
  const csv = balanceCSV(statement).join('')
  assert.ok(csv.includes('250.05,2026-04-01,2026-04-25,-1.50'))
  assert.ok(csv.includes('19.99,"Excluded by account setting",,'))
  assert.deepEqual(balanceHistoryCSV(statement).slice(1), [
    'Sample records,2026-04-01,1,1,251.55\r\n',
    'Sample records,2026-04-25,1,1,250.05\r\n',
  ])
})
