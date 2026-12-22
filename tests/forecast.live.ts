import { expect, test } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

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
