import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alertHidden, alertKey, balanceEvent } from '../app/utils/alerts.ts'

test('a changed balance, limit, account or date produces a fresh alert and a snooze expires', async () => {
  const a = { id: 'sample', kind: 'bank', balance: '100.00', effective: '2026-04-30' }
  const key = (fields = {}, minimumCash = '200.00') => alertKey(balanceEvent({ ...a, ...fields }, { minimumCash }))
  const original = await key()
  const state = { version: 1, hidden: { [original]: '2026-05-02' } }
  assert.match(original, /^[a-f0-9]{64}$/)
  assert.ok(alertHidden(state, await key(), '2026-05-01'))
  assert.ok(!alertHidden(state, original, '2026-05-02'))
  state.hidden[original] = ''
  assert.ok(alertHidden(state, original, '2026-05-02'))
  for (const fields of [{ id: 'second' }, { balance: '110.00' }, { effective: '2026-05-01' }]) {
    assert.ok(!alertHidden(state, await key(fields), '2026-05-02'))
  }
  assert.ok(!alertHidden(state, await key({}, '160.00'), '2026-05-02'))
})
