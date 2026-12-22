import { test, expect } from '@playwright/test'
import { enroll } from './enrollment'
import { finance } from './finance'

test('save classification and review in one action without dropping an edit', async ({ page }) => {
  await enroll(page)
  const { account, rows, path } = await finance(page)
  const bank = await account('Daily', 'bank', '200')
  await rows(bank, 'one,2026-04-03,Market,-23.50,USD,unclassified,,,')
  await page.goto(path('transactions', '&review=open'))
  const editor = page.getByRole('dialog')
  const ledger = page.getByRole('region', { name: 'Transaction list' })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('Market')
  await editor.getByLabel('Classification').selectOption('expense')
  await editor.getByLabel('Category', { exact: true }).fill('Groceries')
  await expect(editor.getByRole('button', { name: 'Mark reviewed', exact: true })).toHaveCount(0)
  await click('Save and mark reviewed')
  await expect(ledger.getByText('All transactions in this list have been reviewed.')).toBeVisible()
  await page.reload()
  await click('Reviewed (1)')
  await expect(ledger.getByRole('row', { name: /Market/ })).toContainText('Groceries')
  await expect(page.locator('.metric-row dd').first()).toHaveText('$23.50')
  await click('Market')
  await editor.getByLabel('Category', { exact: true }).fill('Supplies')
  await click('Save and mark unreviewed')
  await click('Unreviewed (1)')
  await expect(ledger.getByRole('row', { name: /Market/ })).toContainText('Supplies')
})
