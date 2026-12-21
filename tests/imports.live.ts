import { expect, test } from '@playwright/test'
import { enroll } from './enrollment'

test('recover an applied file after a lost response, then reconcile an overlap with a correction', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await enroll(page)
  await page.getByRole('link', { name: 'Add your first account' }).click()
  await page.getByLabel('Account name').fill('Checking')
  await page.getByLabel('Opening balance').fill('1450.20')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByRole('link', { name: 'Import CSV' }).click()
  const header = 'external_id,date,description,amount,currency,kind,category,reference,basis\n'
  const row = 'a,2026-04-01,Market,-15.63,USD,expense,Other,,\n'
  const preview = async (body: string) => {
    await page.getByLabel('CSV file').setInputFiles({
      name: 'test.csv', mimeType: 'text/csv', buffer: Buffer.from(header + body),
    })
    await page.getByRole('button', { name: 'Preview import' }).press('Enter')
  }
  await preview(row + 'broken,row')
  await expect(page.getByText('Nothing applied.', { exact: false })).toBeVisible()
  await expect(page.getByText('Expected 9 columns.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Apply import' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Preview another file' }).click()
  await preview(row)
  await expect(page.getByText('Nothing applied yet.', { exact: false })).toBeVisible()
  await page.reload()
  await page.route('**/imports/*/apply?*', async (route) => {
    const response = await route.fetch()
    expect(response.status()).toBe(200)
    await route.abort()
  }, { times: 1 })
  await page.getByRole('button', { name: 'Apply import' }).press('Enter')
  await page.getByRole('button', { name: 'Check saved status' }).click()
  await expect(page.getByText('1 of 1 processed', { exact: false })).toBeVisible()
  await page.getByRole('link', { name: 'View account activity' }).click()
  await page.getByRole('button', { name: 'Market' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Category').fill('Groceries')
  await dialog.getByRole('button', { name: 'Save correction' }).click()
  await expect(page.getByText('CSV · Corrected')).toBeVisible()
  await page.getByRole('link', { name: 'Import CSV' }).click()
  await preview(row + 'b,2026-04-03,Salary,1500,USD,income,Pay,,\n')
  await page.getByRole('button', { name: 'Apply import' }).click()
  await expect(page.getByText('2 of 2 processed', { exact: false })).toContainText('1 duplicate')
  await expect(page.getByText('1 correction preserved', { exact: false })).toBeVisible()
  await page.reload()
  await page.getByRole('link', { name: 'View account activity' }).click()
  await expect(page.getByRole('button', { name: 'Market' })).toHaveCount(1)
  await expect(page.getByText('Expense · Groceries', { exact: false })).toBeVisible()
  await page.getByText('Add transaction', { exact: true }).click()
  await page.getByLabel('Description').fill('Toll')
  await page.getByLabel('Signed amount').fill('-2.25')
  await page.getByLabel('Classification').selectOption('expense')
  await page.getByRole('button', { name: 'Save transaction' }).click()
  await expect(page.getByRole('button', { name: 'Toll' })).toBeVisible()
  expect(await page.locator('body').evaluate(body => body.scrollWidth)).toBeLessThanOrEqual(390)
})
