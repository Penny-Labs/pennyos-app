import { test, expect } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

test('overview history includes older rows, separates refunds and keeps drill-down scope', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await enroll(page)
  const { account, rows, path } = await finance(page)
  const bank = await account('Everyday', 'bank', '350')
  const other = await account('Unselected', 'bank', '50')
  await rows(other, '0,2026-04-03,From other bank,-999,USD,expense,Shopping,,')
  await rows(bank, [
    '0,2026-04-01,Paycheck,795.01,USD,income,Pay,,',
    '1,2026-04-02,Supermarket,-66,USD,expense,Food,,',
    '2,2026-04-03,Returned item,19.12,USD,refund,Food,,',
    '3,2026-04-04,Store,-28.50,USD,expense,Food,,',
    '4,2026-04-05,To savings,-200,USD,transfer,,,',
    '5,2026-04-06,Metro,-10,USD,expense,Travel,,',
    '6,2026-04-07,Metro,-15,USD,expense,Travel,,',
  ].join('\n'))
  await page.goto(path('overview', '&accounts=' + bank.id))
  const report = page.getByRole('region', { name: 'Income and spending' })
  await expect(report.locator('.timeline-plot canvas').first()).toBeAttached()
  await expect(report).toContainText('+$694.63')
  await expect(report).not.toContainText('999')
  await report.getByText('View cash flow as a table').click()
  const table = report.getByRole('table', { name: 'Cash flow over time' })
  await expect(table.getByRole('row')).toHaveCount(31)
  await expect(table.getByRole('row').last()).toContainText('$694.63')
  await expect(table.getByRole('row').nth(1)).toContainText('$795.01')
  await report.getByRole('button', { name: 'Daily' }).click()
  await expect(table.getByRole('row').nth(3)).toContainText('-$19.12')
  await expect(table.getByRole('row').nth(5)).toContainText('$0.00')
  await checkWidths(page, 'cash-timeline')
  await table.getByRole('button', { name: 'Activity for 2026-04-03' }).click()
  await expect(page).toHaveURL(/page=activity/)
  await expect(page.getByRole('region', { name: 'Supporting records' }).getByRole('button', { name: 'Returned item' })).toBeVisible()
  await expect(page.getByText('From other bank')).toHaveCount(0)
  expect(new URL(page.url()).searchParams.get('accounts')).toBe(bank.id)
  expect(new URL(page.url()).searchParams.get('from')).toBe('2026-04-03')
  expect(new URL(page.url()).searchParams.get('through')).toBe('2026-04-03')
  await page.goto(path('overview', '&accounts=' + bank.id).replace('2026-04-01', '2026-01-15'))
  await expect(report.getByRole('button', { name: 'Monthly' })).toBeVisible()
  await page.goto(path('overview').replace('2026-04-01', '2026-04-08'))
  await expect(report).toContainText('No included USD activity')
  await expect(page.locator('.timeline-plot, .flow-area, .distribution')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('684 purchases reconcile on daily rows, category totals and both flow diagrams', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', err => errors.push(err.message))
  await enroll(page)
  const { account, rows, path } = await finance(page)
  const bank = await account('Summer', 'bank', '1300')
  const purchases = Array.from({ length: 684 }, (_, i) =>
    ['id' + i, '2026-04-' + String(i % 30 + 1).padStart(2, '0'), 'Store ' + (i % 35), '-1.25', 'USD', 'expense', 'Category ' + (i % 9), '', ''].join(','))
  await rows(bank, purchases.join('\n'))
  await rows(bank, purchases.join('\n'))
  await page.goto(path('overview'))
  const cash = page.getByRole('region', { name: 'Income and spending' })
  await expect(cash).toContainText('684 included records')
  await cash.getByText('View cash flow as a table').click()
  const table = page.getByRole('table', { name: 'Cash flow over time' })
  await expect(table.getByRole('row')).toHaveCount(31)
  await expect(table.getByRole('row').last()).toContainText('$855.00')
  await cash.getByRole('button', { name: 'Daily' }).click()
  await expect(table.getByRole('row').last()).toContainText('$27.50')
  await expect(page.getByRole('region', { name: 'Spending by category' })).toContainText('$855.00')
  await page.getByText('View flows as a table').click()
  await expect(page.getByRole('row', { name: /Shortfall Cash flow/ })).toContainText('$855.00')
  await page.goto(path('insights'))
  await page.getByRole('button', { name: 'By merchant' }).click()
  await page.getByText('View flows as a table').click()
  const flow = page.getByRole('table', { name: 'Spending flow amounts' })
  await expect(flow.getByRole('row', { name: /Purchases Other expenses/ })).toContainText('$285.00')
  const amounts = await flow.getByRole('row').filter({ hasNotText: /Purchases|From/ }).locator('td:last-child').allInnerTexts()
  const total = amounts.reduce((sum, value) => sum + Number(value.replace(/[$,]/g, '')), 0)
  expect(total).toBe(855)
  expect(errors).toEqual([])
})
