import assert from 'node:assert/strict'
import { test } from 'node:test'
import { balanceMix, distribution } from '../app/utils/distribution.ts'

test('distribution keeps negative categories out of wedge sizes and in the exact total', () => {
  const items = Array.from({ length: 10 }, (_, i) => ({ name: 'Cat' + i, amount: 99n }))
  items.push({ name: 'Refund', amount: -882n }, { name: 'Zero', amount: 0n })
  const ring = distribution(items)
  assert.equal(ring.net, 108n)
  assert.equal(ring.remainder, 396n)
  assert.equal(ring.positive, 990n)
  assert.equal(ring.wedges.length, 7)
  assert.ok(Math.abs(ring.wedges.reduce((sum, item) => sum + item.length, 0) - 100) < 1e-6)
  assert.equal(distribution([{ name: 'Refund', amount: -14n }]).wedges.length, 0)
  const large = 999999999999999999n
  assert.equal(distribution([{ name: 'Other', amount: large }, { name: 'One cent', amount: 1n }]).net, large + 1n)
})

test('composition uses known signed assets and positive amounts owed without double counting', () => {
  const line = (kind, treatment, contribution) => ({ account: { kind }, treatment, contribution })
  const mix = balanceMix([
    line('bank', 'asset', '200.00'), line('bank', 'asset', '-20.35'),
    line('card', 'debt', '-56.01'), line('property', 'asset', null),
    line('bank', 'excluded', '12000.00'), line('loan', 'embedded', '-400.00'),
    line('ownership', 'underlying_business', '300.00'),
  ])
  assert.deepEqual(mix, [
    { treatment: 'asset', items: [{ name: 'Bank', amount: 17965n }], missing: 1 },
    { treatment: 'debt', items: [{ name: 'Credit card', amount: 5601n }], missing: 0 },
  ])
})
