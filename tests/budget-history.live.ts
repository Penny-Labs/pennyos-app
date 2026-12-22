import { test, expect } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

test('suggest a monthly plan from local records, preview its savings and drill down from Overview', async ({ page }) => {
  await enroll(page)
  const { account, rows, path } = await finance(page)
  const bank = await account('Everyday', 'bank', '500')
  await rows(bank, [
    'pay,2026-01-01,Salary,1800.01,USD,income,Pay,,',
    'market,2026-01-03,Market,-60.01,USD,expense,Groceries,,',
    'pay2,2026-03-01,Salary,2200,USD,income,Pay,,',
    'bus,2026-03-08,Bus,-30,USD,expense,Transit,,',
    'xfer,2026-03-09,To checking,-500,USD,transfer,,,',
    'latest,2026-04-06,May fare,-5,USD,expense,Transit,,',
  ].join('\n'))
  await page.goto(path('budgets'))
  const dialog = page.getByRole('dialog')
  const click = (name: string) => dialog.getByRole('button', { name, exact: true }).click()
  await page.getByRole('button', { name: 'Create budget' }).click()
  await dialog.getByLabel('Budget name').fill('April spending')
  await dialog.getByLabel('Start date').fill('2026-04-01')
  await dialog.getByLabel('End date').fill('2026-04-30')
  await click('Suggest from past activity')
  await dialog.getByLabel('Last month to include').fill('2026-03')
  await click('Preview estimates')
  await expect(dialog).toContainText('2 of 3 months had income or spending')
  await dialog.getByText('Review monthly amounts').click()
  await expect(dialog.getByRole('row', { name: /2026-03/ })).toContainText('$30.00')
  await checkWidths(page, 'budget-starter')
  await click('Use estimates')
  await expect(dialog.getByLabel('Expected earnings')).toHaveValue('2000.01')
  await expect(dialog.getByLabel('Spending target')).toHaveValue('45.01')
  await expect(dialog).toContainText('$1,955.00')
  await dialog.getByLabel('Spending target').fill('25')
  await expect(dialog.getByRole('button', { name: 'Create budget' })).toBeDisabled()
  await dialog.getByLabel('Spending target').fill('50')
  await click('Create budget')
  const table = page.getByRole('table', { name: /Planned versus actual/ })
  await expect(table.getByRole('row', { name: /Groceries/ })).toContainText('$30.01')
  await expect(table.getByRole('row', { name: /Transit/ })).toContainText('$15.00')
  await page.goto(path('overview'))
  await expect(page.getByText('$45.00 remaining')).toBeVisible()
  await page.getByRole('link', { name: 'April spending' }).click()
  await expect(table.getByRole('row', { name: /Transit/ })).toContainText('$5.00')
})
