import { test, expect } from '@playwright/test'
import { enroll, navigate } from './enrollment'
import { checkWidths, finance } from './finance'

test('dashboard drill downs, account groups and utility pages use workspace data', async ({ page }) => {
  await enroll(page)
  const { account, rows, path } = await finance(page)
  const bank = await account('Everyday', 'bank', '1200')
  await account('Travel card', 'card', '48.97')
  await rows(bank, 'food,2026-04-18,Neighborhood bakery,-32,USD,expense,Dining,,')
  await page.goto(path('overview'))
  await expect(page.getByRole('region', { name: 'Recent transactions' })).toContainText('Neighborhood bakery')
  await page.getByRole('button', { name: 'Dining', exact: true }).click()
  await expect(page.getByRole('table', { name: 'Filtered transactions' })).toContainText('Neighborhood bakery')
  await navigate(page, 'Accounts')
  await page.getByRole('button', { name: 'By type' }).click()
  await expect(page.getByRole('region', { name: 'Breakdown by type' })).toContainText('-$48.97')
  await expect(page.getByRole('region', { name: 'Asset distribution' })).toContainText('$1,200.00')
  await page.getByRole('button', { name: 'Show debt' }).click()
  await expect(page.getByRole('region', { name: 'Debt by type' })).toContainText('$48.97')
  await checkWidths(page, 'accounts')
  await navigate(page, 'Runtime')
  await expect(page.getByText('PennyOS API is ready.')).toBeVisible()
  await navigate(page, 'Help')
  await page.getByText('How do I fix a statement?').click()
  await page.getByRole('link', { name: 'Review statements' }).click()
  await expect(page.getByRole('heading', { name: 'Imports', exact: true })).toBeVisible()
})
