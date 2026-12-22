import { expect, type Page } from '@playwright/test'
import type { Account, AccountInput, Kind } from '../app/utils/finance'
import type { ImportJob } from '../app/utils/activity'

export async function finance(page: Page) {
  const headers = { 'X-PennyOS': '1', 'Origin': new URL(page.url()).origin }
  const workspaces = await page.request.get('/api/v1/workspaces', { headers })
  expect(workspaces.status()).toBe(200)
  const [{ workspaceId }] = await workspaces.json()
  const root = '/api/v1/workspaces/' + workspaceId
  async function send<T>(path: string, data: object, query = '', method = 'POST') {
    const response = await page.request.fetch(root + '/' + path + '?' + query, { method, headers, data })
    expect(response.ok(), path + ' returned ' + response.status()).toBeTruthy()
    return await response.json() as T
  }
  function account(name: string, kind: Kind, amount?: string, fields: Partial<AccountInput> = {}, query = '') {
    return send<Account>('finance/accounts', {
      name, kind, currency: 'USD', owner: 'personal', included: true, method: 'reported', ...fields,
      opening: amount ? { amount, date: '2026-04-30' } : undefined,
    }, query)
  }
  async function rows(item: Account, body: string, query = '') {
    const csv = 'external_id,date,description,amount,currency,kind,category,reference,basis\n' + body
    const preview = await send<ImportJob>('finance/accounts/' + item.id + '/imports',
      { sourceId: item.sources[0]!.id, csv }, query)
    expect(preview.status).toBe('preview')
    const job = await send<ImportJob>('finance/imports/' + preview.id + '/apply', {}, query)
    expect(job.status).toBe('applied')
  }
  function path(screen: string, query = '') {
    return '/?workspace=' + workspaceId + '&page=' + screen + '&from=2026-04-01&through=2026-04-30' + query
  }
  return { account, rows, send, path, root }
}

export async function checkWidths(page: Page, screen: string) {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    expect(await page.locator('body').evaluate(body => body.scrollWidth), screen + ' width').toBeLessThanOrEqual(width)
    const destination = process.env.PENNYOS_SCREENSHOTS
    if (destination) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
      await page.screenshot({ path: destination + '/' + screen + '-' + width + '.png', fullPage: true })
    }
  }
}
