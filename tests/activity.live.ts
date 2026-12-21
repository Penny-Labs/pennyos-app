import { test, expect } from '@playwright/test'
import { enroll, navigate } from './enrollment'
import { checkWidths, finance } from './finance'

test('reconcile transfers, card debt and investment results and update totals after a correction', async ({ page }) => {
  await enroll(page)
  const { account, rows, path } = await finance(page)
  const bank = await account('Checking', 'bank', '1250')
  const reserves = await account('Savings', 'bank', '500')
  const card = await account('Rewards card', 'card', '25')
  const fund = await account('Index account', 'brokerage', '3500')
  await rows(bank, [
    'a,2026-04-01,Payday,1500,USD,income,Salary,,',
    'b,2026-04-02,Move to savings,-500,USD,transfer,,save-1,',
    'c,2026-04-04,Pay my card,-100,USD,card_payment,,card-1,',
    'd,2026-05-01,Next payday,1500,USD,income,Salary,,',
  ].join('\n'))
  await rows(reserves, 'e,2026-04-03,Savings deposit,500,USD,transfer,,save-1,')
  await rows(card, [
    'f,2026-04-03,Running shoes,-100,USD,expense,Clothing,,',
    'g,2026-04-04,Payment received,100,USD,card_payment,,card-1,',
  ].join('\n'))
  await rows(fund, [
    'a,2026-04-11,Dividend payment,10,USD,dividend,Returns,,',
    'b,2026-04-11,Reinvest,-10,USD,reinvestment,,,',
    'c,2026-04-20,Fund sale,275,USD,sale,,,200',
    'd,2026-04-30,Stock sale,100,USD,sale,,,',
  ].join('\n'))
  await page.goto(path('activity'))
  const flow = page.getByRole('region', { name: 'Income and spending' })
  const records = page.getByRole('region', { name: 'Supporting records' })
  const dialog = page.getByRole('dialog')
  await expect(flow.getByText('$1,510.00', { exact: true })).toBeVisible()
  await expect(flow.getByText('$100.00', { exact: true })).toBeVisible()
  await expect(flow.getByText('+$1,410.00', { exact: true })).toBeVisible()
  await expect(page.getByText('$25.00 USD').first()).toBeVisible()
  await expect(page.getByText('$375.00', { exact: true })).toBeVisible()
  await expect(page.getByText('$75.00', { exact: true })).toBeVisible()
  await expect(page.getByText('Sales with unknown basis', { exact: false })).toBeVisible()
  await checkWidths(page, 'activity')
  await records.getByRole('button', { name: 'Move to savings' }).press('Enter')
  await expect(dialog.getByText('Matched to Savings · $500.00 USD')).toBeVisible()
  await dialog.getByRole('button', { name: /Savings deposit/ }).click()
  await expect(dialog.getByText('Matched to Checking · -$500.00 USD')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Show payments (1)' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Supporting records' })).toBeFocused()
  await expect(records.getByRole('button', { name: 'Payment received' })).toBeVisible()
  await expect(records.getByRole('button', { name: 'Running shoes' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Clothing' }).click()
  await records.getByRole('button', { name: 'Running shoes' }).click()
  await dialog.getByLabel('Classification').selectOption('unclassified')
  await page.route('**/classification?*', route => route.fulfill({ status: 409, json: { code: 'conflict' } }), { times: 1 })
  await dialog.getByRole('button', { name: 'Save correction' }).click()
  await expect(dialog.getByRole('alert')).toContainText('changed')
  await expect(flow.getByText('$100.00', { exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: 'Save correction' }).click()
  await expect(flow.getByText('$0.00', { exact: true })).toBeVisible()
  await expect(flow.getByText('1 to classify or review', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Dates and accounts' }).press('Enter')
  await dialog.getByRole('button', { name: 'Clear selection' }).press('Enter')
  await dialog.getByRole('checkbox', { name: /Checking/ }).press('Space')
  await dialog.getByLabel('Through').fill('2026-04-03')
  await dialog.getByRole('button', { name: 'Apply filters' }).press('Enter')
  await expect(records.getByText('Missing counterpart')).toBeVisible()
  await expect(flow.getByText('$1,500.00', { exact: true })).toBeVisible()
  await expect(flow.getByText('+$1,500.00', { exact: true })).toBeVisible()
  await navigate(page, 'Accounts')
  await navigate(page, 'Activity')
  await expect(records.getByText('Missing counterpart')).toBeVisible()
  await expect(page).toHaveURL(new RegExp('accounts=' + bank.id))
})
