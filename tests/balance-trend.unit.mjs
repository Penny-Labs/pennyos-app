import { test } from 'node:test'
import assert from 'node:assert/strict'
import { balanceTrend } from '../app/utils/balanceTrend.ts'

test('the balance summary shows gaps, actual dates and cent differences in large balances', () => {
  const history = [
    { date: '2024-02-25', netWorth: '0.00' },
    { date: '2024-02-27', netWorth: '100000000000000.01', portfolio: '42.00' },
    { date: '2024-02-28', netWorth: '100000000000000.02', portfolio: '42.00' },
    { date: '2024-02-29', netWorth: null, portfolio: '42.00' },
    { date: '2024-03-02', netWorth: '100000000000000.03', portfolio: '42.00' },
  ]
  assert.equal(balanceTrend(history, false, '2024-02-27', '2024-03-02'), 'M4.00 35h0L37.00 20M136.00 5h0')
  assert.equal(balanceTrend(history, true, '2024-02-27', '2024-03-02'), 'M4.00 20h0L37.00 20L70.00 20L136.00 20')
})
