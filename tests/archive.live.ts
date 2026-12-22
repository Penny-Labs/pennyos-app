import { expect, test } from '@playwright/test'
import { enroll } from './enrollment'
import { finance } from './finance'

test('archive removes an account from reports and restores its original transaction', async ({ page }) => {
  await enroll(page)
  const { account, rows, path } = await finance(page)
  const bank = await account('Old checking', 'bank', '800')
  await rows(bank, 'ticket,2026-04-03,Local train,-12.23,USD,expense,Travel,,')
  await page.goto(path('accounts', '&record=' + bank.id + '&accounts=' + bank.id))
  await page.locator('summary').filter({ hasText: 'Edit account' }).click()
  await page.getByRole('button', { name: 'Archive account' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Archive account' }).click()
  const restore = page.getByRole('button', { name: 'Restore Old checking' })
  await expect(restore).toBeVisible()
  expect(new URL(page.url()).searchParams.has('accounts')).toBeFalsy()
  await page.goto(path('overview'))
  await expect(page.getByText('Start with an account')).toBeVisible()
  await page.goto(path('accounts'))
  await restore.click()
  await expect(page.getByRole('heading', { name: 'Old checking' })).toBeVisible()
  await page.goto(path('transactions'))
  await expect(page.getByRole('row', { name: /Local train/ })).toContainText('-$12.23')
})
