import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { enroll } from './enrollment'
import { finance } from './finance'

function restore() {
  const container = process.env.PENNYOS_PAIRED_POSTGRES
  if (!container || !/^[a-f0-9]{64}$/.test(container)) throw new Error('Use yarn test:paired to run the restore test.')
  const label = execFileSync('docker', ['inspect', '--format', '{{index .Config.Labels "pennyos-test"}}', container], { encoding: 'utf8' })
  if (label.trim() !== 'paired') throw new Error('Expected the disposable test container.')
  // The dump stays inside this disposable container. pg_restore targets
  // the second, empty database and never overwrites an existing schema.
  const run = (...args: string[]) => execFileSync('docker', ['exec', container, ...args])
  run('pg_dump', '-U', 'postgres', '-Fc', '--exclude-table-data=pennyos.import_uploads',
    '--exclude-table-data=pennyos.import_parts', '--file=/tmp/checkpoint.dump', 'pennyos')
  run('pg_restore', '-U', 'postgres', '--exit-on-error', '-d', 'restored', '/tmp/checkpoint.dump')
  const drafts = run('psql', '-U', 'postgres', '-qAt', '-d', 'restored', '-c',
    'SELECT (SELECT count(*) FROM pennyos.import_uploads) + (SELECT count(*) FROM pennyos.import_parts)')
  expect(drafts.toString().trim()).toBe('0')
  run('psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-d', 'restored', '-c',
    'BEGIN; DELETE FROM pennyos.sessions; DELETE FROM pennyos.auth_flows; COMMIT;')
}

test('restore to a second database and sign in with the original authenticator and encryption key', async ({ page, request }) => {
  test.setTimeout(90000)
  const { email, password, generator } = await enroll(page, 'Recovery check')
  const step = Math.floor(Date.now() / 30000)
  const { account, rows, send, root } = await finance(page)
  for (const feature of ['household', 'business']) await send('features/' + feature, { previous: false, enabled: true }, '', 'PUT')
  const item = await account('Test account', 'bank', '900.50', { owner: 'joint' })
  const business = await send<{ id: string }>('finance/businesses', { name: 'Studio', ownershipPercent: null })
  await account('Studio checking', 'bank', '100', { owner: 'business', businessId: business.id }, 'views=' + business.id)
  const sources = 'finance/accounts/' + item.id + '/sources'
  const proposed = await send<typeof item>(sources, { label: 'Statement', reference: 'review' })
  const candidate = proposed.sources.find(source => !source.verified)!
  await rows(item, 'entry,2026-04-25,Purchase,-30,USD,expense,Books,,')
  await send('finance/accounts/' + item.id + '/imports/uploads', {
    sourceId: item.sources[0]!.id, content: 'Date,Name,Amount\n2026-04-01,Draft,1', part: 0, final: true,
  })
  const connection = await send<{ id: string }>('connections', { label: 'Encrypted fixture' })
  const restored = 'http://127.0.0.1:43132'
  const workspace = restored + root.slice('/api'.length)
  const headers = { Origin: 'http://localhost:43131' }
  expect((await request.get(restored + '/readyz')).status()).toBe(503)
  restore()
  expect((await request.get(restored + '/readyz')).status()).toBe(200)
  expect((await request.get(workspace)).status()).toBe(401)
  // Enrollment used the adjacent step for login. Wait for a new, unused
  // authenticator interval without changing the server clock or replay rules.
  await expect.poll(() => Math.floor(Date.now() / 30000), { timeout: 35000 }).toBeGreaterThan(step)
  const start = await request.post(restored + '/v1/auth/password/start', { headers, data: { email, password } })
  expect(start.status()).toBe(200)
  const { token } = await start.json()
  const login = await request.post(restored + '/v1/auth/password/finish', {
    headers, data: { token, code: generator.generate({ timestamp: Date.now() + 30000 }) },
  })
  expect(login.status()).toBe(204)
  const list = await request.get(restored + '/v1/workspaces')
  expect(await list.json()).toMatchObject([{
    name: 'Recovery check', workspaceId: root.split('/').at(-1),
    features: { personal: true, household: true, business: true },
  }])
  const result = await request.get(workspace + '/finance/overview?through=2026-04-30')
  expect(await result.json()).toMatchObject({
    netWorth: { value: '900.50' }, flow: { spending: '30.00' },
    composition: [{ account: { id: item.id, owner: 'joint' } }],
  })
  const combined = await request.get(workspace + '/finance/overview?through=2026-04-30&views=personal,household,' + business.id)
  expect(await combined.json()).toMatchObject({ netWorth: { value: '1000.50', expected: 2 }, flow: { spending: '30.00' } })
  const decline = await request.delete(workspace + '/' + sources + '/' + candidate.id, { headers })
  expect(await decline.json()).toMatchObject({ sources: [{ id: item.sources[0]!.id, verified: true }] })
  expect((await request.delete(workspace + '/' + sources + '/' + item.sources[0]!.id, { headers })).status()).toBe(409)
  const imports = await request.get(workspace + '/finance/imports')
  const [job] = await imports.json()
  const saved = await request.get(workspace + '/finance/imports/' + job.id + '?limit=1')
  expect(await saved.json()).toMatchObject({ status: 'applied', rows: [{ entry: { description: 'Purchase' } }] })
  const fixture = workspace + '/connections/' + connection.id
  expect((await request.post(fixture + '/fixture-read', { headers, data: {} })).status()).toBe(204)
  expect((await request.delete(fixture, { headers })).status()).toBe(204)
  expect((await request.post(fixture + '/fixture-read', { headers, data: {} })).status()).toBe(404)
})
