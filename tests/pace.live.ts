import { test, expect } from '@playwright/test'
import { addDays } from '../app/utils/schedule'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

test('budget pace shares the cutoff, refunds and target with Insights', async ({ page }) => {
  await enroll(page)
  const { account, rows, send, path } = await finance(page)
  const bank = await account('Everyday', 'bank', '500')
  await account('Savings', 'bank', '200')
  const today = new Date().toISOString().slice(0, 10)
  const from = addDays(today, -9)
  const through = addDays(today, 10)
  await rows(bank, [
    'start,' + from + ',Market,-80.34,USD,expense,Groceries,,',
    'credit,' + today + ',Market,5,USD,refund,Groceries,,',
    'excluded,' + addDays(from, -1) + ',Shop,-101,USD,expense,Groceries,,',
  ].join('\n'))
  await send('finance/planning', {
    version: 0, categories: [], tags: [], budgets: [{
      id: 'plan', name: 'Household', currency: 'USD', periods: [{ from, through, target: '200', earnings: '300', allocations: [], closed: false }],
    }],
  }, '', 'PUT')
  await page.goto(path('budgets'))
  const pace = page.getByRole('region', { name: 'Spending pace' })
  await expect(pace).toContainText('Projected $49.32 under target')
  await expect(pace.locator('canvas').first()).toBeAttached()
  await pace.getByText('View spending pace as a table').click()
  await expect(pace.getByRole('row', { name: new RegExp(today) }).getByRole('cell')).toHaveText([today, '$75.34', '$75.34', '$100.00'])
  await expect(pace.getByRole('row').last().getByRole('cell')).toHaveText([through, '—', '$150.68', '$200.00'])
  await checkWidths(page, 'pace')
  await page.getByRole('link', { name: 'View spending insights' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Insights')
  await expect(pace).toContainText('Projected $49.32 under target')
  await page.getByLabel('Include bills').uncheck()
  await expect(pace).toHaveCount(0)
  await expect(page.locator('.metric-row')).not.toContainText('Planned')
  const selected = new URL(page.url())
  selected.searchParams.set('accounts', bank.id)
  await page.goto(selected.href)
  await expect(page.getByLabel('Include bills')).toBeEnabled()
  await expect(page.locator('.metric-row')).not.toContainText('Planned')
  await expect(pace.getByText('Budget pace', { exact: true })).toHaveCount(0)
})
