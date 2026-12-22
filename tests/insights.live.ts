import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

test('spending insights compare prior categories, filter bills and drill down by merchant', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await enroll(page)
  const { account, rows, path } = await finance(page)
  const bank = await account('Current', 'bank', '1120')
  await rows(bank, [
    'last,2026-03-09,Market,-80,USD,expense,Food,,',
    'a,2026-04-01,Pay,1600,USD,income,Salary,,',
    'b,2026-04-02,Network,-45,USD,expense,Utilities,,',
    'c,2026-04-08,Market,-22,USD,expense,Food,,',
    'd,2026-04-20,Market,-10,USD,expense,Food,,',
    'e,2026-04-21,Garden,-30,USD,expense,Home,,',
    'f,2026-04-22,Market,-9,USD,expense,Subscriptions,,',
  ].join('\n'))
  await page.goto(path('insights'))
  await expect(page.getByRole('table', { name: 'Spending changes' }).getByRole('row', { name: /Food/ })).toContainText('-$48.00')
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(page.getByText('125%')).toBeVisible()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.getByRole('button', { name: 'Zoom out' }).click()
  for (let step = 0; step < 3; step++) await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeDisabled()
  await page.getByRole('button', { name: 'Reset zoom' }).click()
  await expect(page.getByRole('button', { name: 'Zoom out' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Reset zoom' })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeFocused()
  await checkWidths(page, 'insights')
  const diagram = page.getByRole('region', { name: 'Spending flow', exact: true })
  await diagram.getByText('View flows as a table').click()
  await expect(diagram.getByRole('row', { name: /Salary Cash flow/ })).toContainText('$1,600.00')
  await expect(diagram.getByRole('row', { name: /Cash flow Left over/ })).toContainText('$1,484.00')
  await diagram.getByRole('button', { name: 'By merchant' }).click()
  await expect(diagram.getByRole('row', { name: /Food Market/ })).toContainText('$32.00')
  await expect(diagram.getByRole('row', { name: /Subscriptions Market/ })).toContainText('$9.00')
  await diagram.getByText('View flows as a table').click()
  await page.getByLabel('Include bills').uncheck()
  await expect(page.locator('.metric-row').getByText('$62.00', { exact: true })).toBeVisible()
  await diagram.getByText('View flows as a table').click()
  await expect(diagram.getByRole('row', { name: /Subscriptions Market/ })).toHaveCount(0)
  await diagram.getByRole('button', { name: 'Cash flow' }).click()
  await expect(diagram.getByRole('row', { name: /Cash flow Left over/ })).toContainText('$1,538.00')
  await page.getByRole('region', { name: 'Top merchants' }).getByRole('button', { name: 'Market' }).click()
  await expect(page.getByText('2 transactions', { exact: true })).toBeVisible()
  const exclude = page.getByLabel('Exclude bills and subscriptions')
  await expect(exclude).toBeChecked()
  await expect(page.locator('.metric-row dd').first()).toHaveText('$32.00')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export CSV' }).click()
  const csv = await readFile(await (await download).path(), 'utf8')
  expect(csv).toContain('"Food"')
  expect(csv).not.toContain('"Subscriptions"')
  await exclude.uncheck()
  await expect(page.getByText('3 transactions', { exact: true })).toBeVisible()
  await expect(page.locator('.metric-row dd').first()).toHaveText('$41.00')
  expect(errors).toEqual([])
})
