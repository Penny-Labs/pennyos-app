import { expect, test } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'
import { monthRange } from '../app/utils/planning'

test('forecast updates monthly drivers, buffer crossings and refreshed cash without changing accounts', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await enroll(page)
  const { account, path } = await finance(page)
  await account('Cash', 'bank', '1000')
  await page.goto(path('forecast'))
  const start = page.getByLabel('Starting cash')
  await expect(start).toHaveValue('1000.00')
  await page.getByLabel('Safety buffer').fill('500')
  await page.getByLabel('Fixed expenses').fill('250')
  await expect(page.getByText('Month 3', { exact: true })).toBeVisible()
  await expect(page.getByText('500 of 500 simulations')).toBeVisible()
  await page.getByRole('button', { name: 'Stress' }).click()
  await expect(page.getByText('Net per month').locator('..')).toContainText('-$287.50')
  await page.getByLabel('Monthly income').fill('200')
  await page.getByLabel('Variable expenses').fill('120')
  await page.getByLabel('Trading gain or loss').fill('180')
  await expect(page.getByText('Base cash after 12 months')).toContainText('$1,120.00')
  await expect(page.locator('.plot canvas').first()).toBeAttached()
  await checkWidths(page, 'forecast')
  await page.getByRole('button', { name: 'Reset assumptions' }).click()
  await expect(page.getByLabel('Fixed expenses')).toHaveValue('0.00')
  await account('Second bank', 'bank', '500')
  await page.getByRole('button', { name: 'Refresh' }).click()
  await expect(start).toHaveValue('1500.00')
  expect(errors).toEqual([])
})

test('forecast uses posted bill and monthly totals without fetching the ledger', async ({ page }) => {
  await enroll(page)
  const { account, rows, path, send } = await finance(page)
  const bank = await account('Cash', 'bank', '450.25')
  await account('Current card', 'card', '126.75')
  await account('Missing balance', 'card')
  await account('Omitted', 'card', '400', { included: false })
  const today = new Date().toISOString().slice(0, 10)
  const latest = monthRange(today, -1).through
  const earliest = monthRange(today, -3).from
  await rows(bank, [
    'a,' + earliest + ',Salary,2100,USD,income,Pay,,',
    'b,' + earliest + ',Studio REF 12345,-19.98,USD,expense,Fitness,,',
    'c,' + latest + ',Streaming,-10.22,USD,expense,Subscriptions,,',
    'd,' + latest + ',Market,-53.24,USD,expense,Food,,',
    'e,' + today + ',Not a complete month,-1000.00,USD,expense,Utilities,,',
  ].join('\n'))
  await send('finance/schedule', {
    version: 0, goals: [], thresholds: { minimumCash: '250.00', maximumCard: null, largeExpense: null },
    items: [{ id: 'recurring', accountId: bank.id, name: 'Gym', match: 'studio', amount: '30',
      kind: 'bill', start: earliest, currency: 'USD', frequency: 'monthly', status: 'active',
      review: '', notes: '', reminder: 1, paidThrough: '' }],
  }, '', 'PUT')
  const requests: string[] = []
  page.on('request', request => {
    const name = new URL(request.url()).pathname.split('/').at(-1)!
    if (['activity', 'budget-history'].includes(name)) requests.push(name)
  })
  await page.goto(path('forecast'))
  await expect(page.getByLabel('Starting cash')).toHaveValue('450.25')
  await expect(page.getByLabel('Safety buffer')).toHaveValue('250.00')
  await expect(page.getByLabel('Monthly income')).toHaveValue('1050.00')
  await expect(page.getByLabel('Fixed expenses')).toHaveValue('15.10')
  await expect(page.getByLabel('Variable expenses')).toHaveValue('26.62')
  const debt = page.getByText('Debt exposure').locator('..')
  await expect(debt).toContainText('$126.75')
  await expect(debt).toContainText('1 of 2 USD balances known')
  expect(requests).toEqual(['budget-history'])
})
