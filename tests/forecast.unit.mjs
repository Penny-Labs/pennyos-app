import { test } from 'node:test'
import assert from 'node:assert/strict'
import { monthlyDrivers, project } from '../app/utils/forecast.ts'

const example = {
  cash: 100000n, buffer: 50000n, income: 0n, fixed: 25000n, variable: 0n, trading: 0n,
  volatility: 30, months: 6, start: '2026-01-31',
}
test('the first month below the cash floor is counted once per simulation', () => {
  const result = project(example)
  assert.equal(result.runway, 3)
  assert.equal(result.breached, 500)
  assert.equal(result.results[1].date, '2026-02-28')
  assert.equal(result.results[2].base, 50000n)
  assert.equal(result.results[5].p90, -25000n)
  assert.equal(project({ ...example, fixed: 0n }).breached, 0)
  assert.equal(project({ ...example, cash: 0n }).runway, 0)
})

test('seeded scenarios have stable ordered bands and handle trading losses', () => {
  const params = { ...example, income: 30010n, variable: 10000n, trading: -500n }
  const results = project(params).results
  assert.deepEqual(results, project(params).results)
  for (const row of results) {
    assert.ok(row.p10 <= row.p25 && row.p25 <= row.p50 && row.p50 <= row.p75 && row.p75 <= row.p90)
    assert.ok(row.stress <= row.base && row.base <= row.optimistic)
  }
  assert.equal(monthlyDrivers(params, 'base').net, -5490n)
})
