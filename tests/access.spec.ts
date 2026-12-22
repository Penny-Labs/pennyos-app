import { expect, test } from '@playwright/test'

const primary = { userId: 'one', workspaceId: 'private', name: 'Daily money', features: { personal: true, household: false, business: false } }
const other = { ...primary, workspaceId: 'another', name: 'Other books' }

test('keeps workspaces out of SSR and rejects an unlisted deep link', async ({ page }) => {
  await page.route('**/api/v1/workspaces', route => route.fulfill({ json: [primary] }))
  const response = await page.goto('/?workspace=another')
  expect(await response?.text()).not.toContain('Daily money')
  await expect(page.getByText('You don’t have access to this workspace.')).toBeVisible()
  await expect(page.getByText('Daily money')).toHaveCount(0)
  await page.getByRole('button', { name: 'Open first workspace' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Daily money')
})

test('a delayed workspace list cannot restore revoked data after sign-out', async ({ page }) => {
  let checks = 0
  let finish!: () => void
  const held = new Promise<void>((resolve) => { finish = resolve })
  await page.route('**/api/v1/workspaces', async (route) => {
    checks++
    if (checks === 2) await held
    await route.fulfill({ json: [primary, other] }).catch(() => {})
  })
  await page.route('**/api/v1/auth/logout', route => route.fulfill({ status: 204 }))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Daily money')
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect.poll(() => checks).toBe(2)
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  finish()
  await expect(page.getByText('Other books')).toHaveCount(0)
})

test('mobile workspace creation and feature errors preserve form and server state', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.route('**/api/v1/workspaces', route => route.request().method() === 'POST'
    ? route.fulfill({ status: 409, json: { code: 'conflict' } })
    : route.fulfill({ json: [primary] }))
  await page.route('**/api/v1/workspaces/private/features/household', route => route.fulfill({ status: 503, json: { code: 'unavailable' } }))
  await page.goto('/?workspace=private&page=settings')
  await page.locator('.picker summary').press('Enter')
  await page.getByRole('button', { name: 'Create workspace' }).press('Enter')
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Workspace name').fill('Duplicate')
  await dialog.getByRole('button', { name: 'Create workspace' }).press('Enter')
  await expect(dialog.getByRole('alert')).toContainText('already')
  await expect(dialog.getByLabel('Workspace name')).toHaveValue('Duplicate')
  await page.keyboard.press('Escape')
  await page.locator('.picker summary').press('Enter')
  const toggle = page.getByRole('switch', { name: 'Household' })
  await toggle.press('Space')
  await page.getByRole('button', { name: 'Enable Household' }).click()
  await expect(page.getByRole('region', { name: 'Financial views' }).getByRole('alert')).toContainText('connection')
  await expect(toggle).not.toBeChecked()
  expect(await page.locator('body').evaluate(body => body.scrollWidth)).toBeLessThanOrEqual(320)
})

test('the UI proxy refuses foreign form posts and does not cache denials', async ({ request }) => {
  const response = await request.post('/api/v1/auth/logout', { form: {} })
  expect(response.status()).toBe(403)
  expect(response.headers()['cache-control']).toBe('no-store')
  expect(await response.json()).toEqual({ code: 'invalid_request_origin' })
})

test('activity passes through incrementally and closes the upstream request on cancellation', async ({ baseURL, request }) => {
  const endpoint = baseURL + '/api/v1/workspaces/stream/finance/activity'
  const upstream = 'http://127.0.0.1:43129/activity-stream'
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(5000) })
  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toContain('application/json')
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(response.headers.has('x-private')).toBe(false)
  const reader = response.body!.getReader()
  const first = await reader.read()
  expect(first.done).toBe(false)
  await request.post(upstream)
  const bytes = [first.value!]
  for (;;) {
    const part = await reader.read()
    if (part.done) break
    bytes.push(part.value)
  }
  expect(JSON.parse(Buffer.concat(bytes).toString())).toEqual({ records: [{ description: 'Café' }] })
  const status = async () => (await request.get(upstream)).text()
  await expect.poll(status).toBe('closed')
  const cancel = new AbortController()
  const next = await fetch(endpoint, { signal: AbortSignal.any([cancel.signal, AbortSignal.timeout(5000)]) })
  expect(await status()).toBe('active')
  cancel.abort()
  await expect.poll(status).toBe('closed')
  await expect(next.json()).rejects.toThrow()
})

test('activity keeps authorization errors and rejects upstream error pages', async ({ request }) => {
  const denial = await request.get('/api/v1/workspaces/denied/finance/activity')
  expect(denial.status()).toBe(403)
  expect(await denial.json()).toEqual({ code: 'workspace_access_denied' })
  const upstream = await request.get('/api/v1/workspaces/broken/finance/activity')
  expect(upstream.status()).toBe(502)
  expect(await upstream.json()).toEqual({ code: 'unavailable' })
})

test('disabled financial links never request or render optional records', async ({ page }) => {
  await page.route('**/api/v1/workspaces', route => route.fulfill({ json: [primary] }))
  const requests: string[] = []
  page.on('request', request => { if (request.url().includes('/finance/')) requests.push(request.url()) })
  for (const views of ['household', 'personal,other-business']) {
    const response = await page.goto('/?workspace=private&page=imports&views=' + views)
    expect(await response?.text()).not.toContain('Daily money')
    await expect(page.getByRole('alert')).toContainText('disabled')
    await expect(page.getByRole('button', { name: 'Personal' })).toHaveCount(0)
  }
  expect(requests).toEqual([])
})

test('sign-out retry still revokes all devices after an interrupted response', async ({ page }) => {
  let attempts = 0
  await page.route('**/api/v1/workspaces', route => route.fulfill({ json: [primary] }))
  await page.route('**/api/v1/auth/passkeys', route => route.fulfill({ json: [] }))
  await page.route('**/api/v1/auth/logout-all', (route) => {
    attempts++
    return attempts === 1 ? route.abort() : route.fulfill({ status: 204 })
  })
  await page.goto('/?page=settings')
  await page.getByRole('button', { name: 'Sign out on all devices' }).click()
  await expect(page.getByRole('heading', { name: 'Sign-out unconfirmed' })).toBeVisible()
  await expect(page.getByText('Daily money')).toHaveCount(0)
  await page.getByRole('button', { name: 'Retry sign out on all devices' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  expect(attempts).toBe(2)
})

test('ambiguous sample links are blocked before loading actual accounts', async ({ page }) => {
  await page.route('**/api/v1/workspaces', route => route.fulfill({ json: [primary] }))
  let calls = 0
  page.on('request', request => { if (request.url().includes('/finance/')) calls++ })
  for (const query of ['mode=simulation', 'mode=fixture&mode=actual', 'views=personal&views=household']) {
    await page.goto('/?workspace=private&page=accounts&record=new&' + query)
    await expect(page.getByRole('alert')).toContainText('invalid data mode or filter')
    await expect(page.getByLabel('Account name')).toHaveCount(0)
  }
  expect(calls).toBe(0)
})
