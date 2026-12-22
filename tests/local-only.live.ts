import { expect, test } from '@playwright/test'
import { enroll } from './enrollment'
import { finance } from './finance'

test('charts and financial reports run on local records without cross-origin requests', async ({ baseURL, context, page }) => {
  const local = new URL(baseURL!).origin
  const external = new Set<string>()
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await context.route(/^https?:/, (route) => {
    const { origin } = new URL(route.request().url())
    if (origin === local) return route.continue()
    external.add(origin)
    return route.abort()
  })

  await enroll(page)
  const { account, rows, path, send } = await finance(page)
  const bank = await account('Checking', 'bank', '550')
  await rows(bank, 'a,2026-04-01,Pay,200,USD,income,Pay,,\nb,2026-04-02,Market,-50,USD,expense,Food,,')
  const fund = await account('Savings fund', 'brokerage', '120')
  for (const [date, value] of [['2026-04-01', '100'], ['2026-04-30', '120']]) {
    await send('finance/accounts/' + fund.id + '/positions', {
      sourceId: fund.sources[0]!.id, date, positions: [{ symbol: 'FUND', quantity: '2', value, basis: null }],
    })
  }
  await page.goto(path('overview'))
  await expect(page.getByRole('region', { name: 'Net worth', exact: true })).toContainText('$670.00')
  await page.goto(path('insights'))
  await expect(page.locator('.flow-area canvas').first()).toBeAttached()
  await page.getByText('View flows as a table').click()
  await expect(page.locator('.flow-area + details table')).toContainText('$50.00')
  await page.goto(path('forecast'))
  await expect(page.getByLabel('Starting cash')).toHaveValue('550.00')
  await expect(page.locator('.plot canvas').first()).toBeAttached()
  const reports: string[] = []
  page.on('request', (request) => {
    const endpoint = new URL(request.url()).pathname.split('/').at(-1)!
    if (['balance-sheet', 'overview', 'activity'].includes(endpoint)) reports.push(endpoint)
  })
  await page.goto(path('accounts'))
  await expect(page.getByText('Net account value', { exact: true })).toBeVisible()
  await page.goto(path('net-worth'))
  await expect(page.getByRole('heading', { name: 'Net worth breakdown' })).toBeVisible()
  await page.goto(path('portfolio'))
  await page.getByRole('button', { name: 'View FUND price history' }).click()
  const plot = page.getByRole('group', { name: 'FUND recorded unit prices' })
  await expect(plot.locator('canvas').first()).toBeAttached()
  await page.getByText('View statement prices').click()
  const table = page.getByRole('dialog').getByRole('table')
  await expect(table.getByRole('row', { name: /2026-04-01/ })).toContainText('$50.00')
  await expect(table.getByRole('row', { name: /2026-04-30/ })).toContainText('$60.00')
  expect(reports).toEqual(['balance-sheet', 'balance-sheet', 'balance-sheet'])
  expect([...external]).toEqual([])
  expect(errors).toEqual([])
})
