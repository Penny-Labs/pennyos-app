import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test, type APIRequestContext } from '@playwright/test'

const apiURL = 'http://127.0.0.1:43129'
const disabledURL = 'http://127.0.0.1:43128'

async function selectApiScenario(request: APIRequestContext, scenario: string) {
  const result = await request.post(apiURL + '/scenario/' + scenario)
  expect(result.status()).toBe(204)
}

test('shows database readiness and reconnects on retry', async ({ page, request }) => {
  await selectApiScenario(request, 'not-ready')
  await page.goto('/status')
  const status = page.getByRole('region', { name: 'API connection' }).getByRole('status')
  await expect(status).toContainText('reachable and still waiting for its database')
  await selectApiScenario(request, 'ready')
  await page.getByRole('button', { name: 'Check again' }).click()
  await expect(status).toHaveText('PennyOS API is ready.')
})

for (const [scenario, message] of [
  ['timeout', 'took too long'],
  ['unavailable', 'Could not reach'],
  ['malformed', 'unexpected response'],
  ['empty', 'unexpected response'],
]) {
  test(`shows the ${scenario} outcome`, async ({ page, request }) => {
    await selectApiScenario(request, scenario)
    await page.goto('/status')
    await expect(page.getByRole('region', { name: 'API connection' }).getByRole('status')).toContainText(message)
  })
}

test('keeps the preview disabled and reports missing runtime configuration', async ({ page, request }) => {
  await page.goto(disabledURL + '/status')
  await expect(page.getByRole('region', { name: 'API connection' }).getByRole('status')).toContainText('connection is missing or invalid')
  await expect(page.getByRole('link', { name: 'Component preview' })).toHaveCount(0)
  expect((await request.get(disabledURL + '/preview')).status()).toBe(404)
  expect((await request.get(disabledURL + '/personal-preview')).status()).toBe(404)
  expect(await (await request.get(disabledURL + '/healthz')).text()).toBe('OK')
})

test('keeps the API origin private in assets, page content, and browser requests', async ({ page, request }) => {
  await selectApiScenario(request, 'ready')
  const browserURLs: string[] = []
  page.on('request', browserRequest => browserURLs.push(browserRequest.url()))

  const statusResponse = page.waitForResponse(response => response.url().endsWith('/api/status'))
  const pageResponse = await page.goto('/status')
  const status = await statusResponse
  await expect(page.getByRole('region', { name: 'API connection' }).getByRole('status')).toHaveText('PennyOS API is ready.')
  expect(status.headers()['cache-control']).toBe('no-store')
  expect(await status.json()).toEqual({ status: 'ready' })
  expect(await pageResponse?.text()).not.toContain(apiURL)
  expect(await page.content()).not.toContain(apiURL)
  expect(browserURLs.some(url => url.startsWith(apiURL))).toBe(false)

  const publicDir = '.output/public'
  const assets = await readdir(publicDir, { recursive: true, withFileTypes: true })
  for (const asset of assets.filter(entry => entry.isFile())) {
    const contents = await readFile(join(asset.parentPath, asset.name))
    expect(contents.includes(apiURL), asset.name).toBe(false)
  }
})

for (const width of [390, 768, 1440]) {
  test(`supports keyboard navigation and transaction notes at ${width}px`, async ({ page, request }) => {
    await selectApiScenario(request, 'ready')
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/status')
    const skipLink = page.getByRole('link', { name: 'Skip to content' })
    await page.keyboard.press('Tab')
    await expect(skipLink).toBeFocused()
    await skipLink.press('Enter')
    await expect(page.getByRole('main')).toBeFocused()

    const previewLink = page.getByRole('link', { name: 'Component preview' })
    await previewLink.focus()
    await expect(previewLink).toHaveCSS('outline-style', 'solid')
    await previewLink.press('Enter')
    await expect(page.getByText('Sample data')).toBeVisible()
    const table = page.getByRole('table', { name: 'Sample transactions' })
    await expect(table.getByRole('cell', { name: '-$34.82' })).toBeVisible()
    expect(await page.locator('body').evaluate(body => body.scrollWidth)).toBeLessThanOrEqual(width)
    const tableRight = await table.evaluate(element => element.getBoundingClientRect().right)
    const regionRight = await page.getByRole('region', { name: 'Transactions table' })
      .evaluate(element => element.getBoundingClientRect().right)
    expect(tableRight).toBeLessThanOrEqual(regionRight)

    const details = table.getByRole('button', { name: 'Details for Grocery market' })
    await expect(details).toBeInViewport({ ratio: 1 })
    await details.focus()
    await details.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Grocery market' })
    await expect(dialog).toBeVisible()
    const note = dialog.getByRole('textbox', { name: 'Note (required)' })
    await expect(note).toBeFocused()
    await dialog.getByRole('button', { name: 'Save note' }).press('Enter')
    await expect(dialog.getByRole('alert')).toHaveText('Enter a note.')
    await expect(note).toBeFocused()
    await note.fill('Weekly groceries')
    await page.keyboard.press('Tab')
    await expect(dialog.getByRole('button', { name: 'Save note' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(dialog).toBeHidden()
    await expect(details).toBeFocused()
    await expect(table.getByText('Weekly groceries')).toBeVisible()
    await details.press('Enter')
    await expect(note).toHaveValue('Weekly groceries')
    await expect(note).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(details).toBeFocused()
  })
}

test('renders empty and access examples with a visible sample data label', async ({ page }) => {
  await page.goto('/preview')
  const example = page.getByLabel('Example')
  await example.selectOption('empty')
  await expect(page.getByText('No sample transactions to display.')).toBeVisible()
  await example.selectOption('unauthorized')
  await expect(page.getByText('Sign in to view transactions.', { exact: false })).toBeVisible()
  await example.selectOption('forbidden')
  await expect(page.getByText('You don’t have access to these transactions.', { exact: false })).toBeVisible()
  await expect(page.getByText('Sample data')).toBeVisible()
})
