import { test } from 'node:test'
import assert from 'node:assert/strict'
import { combineHoldings, compareWeights, holdingCSV } from '../app/utils/portfolio.ts'

const position = (symbol, value, basis = null) => ({ symbol, quantity: '1', value, basis })
const investment = (name, positions, treatment = 'asset', date = '2026-04-30') => ({
  treatment, account: { name, positionsDate: date, positions, capabilities: { holdings: true }, currency: 'USD' },
})

test('combine recorded positions exactly, report costs only when known, and compare complete percentages', () => {
  const result = combineHoldings([
    investment('A', [position('FUND', '1.25', '1.23'), position('CASH', '0.50')]),
    investment('B', [position('FUND', '0.25', '0.15'), position('BOND', '0.50')], 'asset', '2026-04-29'),
    investment('C', [position('OTHER', '900.00')], 'excluded'),
    investment('D', [position('EUR', '200.00')], 'unsupported_fx'),
  ])
  assert.equal(result.knownValue, 250n)
  assert.equal(result.holdings[0].gain, 12n)
  assert.equal(result.holdings[1].gain, null)
  assert.equal(result.holdings[2].gain, null)
  assert.deepEqual(result.dates, ['2026-04-29', '2026-04-30'])
  assert.deepEqual([...result.weights], [['FUND', '60.00'], ['BOND', '20.00'], ['CASH', '20.00']])
  const rows = compareWeights(result.weights, [{ symbol: 'FUND', percent: '80.00' }, { symbol: 'NEW', percent: '20.00' }])
  assert.deepEqual(rows.map(r => r.difference), ['-20.00', '20.00', '20.00', '-20.00'])
})

test('a missing value or statement withholds weights without losing known amounts or spreadsheet escaping', () => {
  const base = investment('=Example', [position('+ABC', '9007199254740993.45', '9007199254740993.46')])
  const partial = combineHoldings([base, investment('B', [position('+ABC', null, '55.00')])])
  assert.equal(partial.knownValue, 900719925474099345n)
  assert.equal(partial.holdings[0].value, null)
  assert.equal(partial.holdings[0].gain, null)
  assert.equal(partial.weights.size, 0)
  assert.equal(combineHoldings([base, investment('C', null)]).weights.size, 0)
  assert.equal(combineHoldings([investment('C', null)]).knownValue, null)
  assert.equal(combineHoldings([investment('D', [])]).knownValue, 0n)
  assert.equal(combineHoldings([investment('Empty', [position('CASH', '0.00')])]).weights.size, 0)
  const csv = holdingCSV(partial.holdings).join('')
  assert.ok(csv.includes(`"'=Example","'+ABC",1,USD,9007199254740993.45,9007199254740993.46,-0.01`))
  assert.ok(csv.includes('1,USD,,55.00,'))
})
