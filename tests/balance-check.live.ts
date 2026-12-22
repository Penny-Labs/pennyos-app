import { test, expect } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

test('compare posted balances without adjusting them, then record an observed closing value and investigate', async ({ page }) => {
  await enroll(page)
  const { account, path, rows, send } = await finance(page)
  const bank = await account('Reserve', 'bank', '350.15')
  const card = await account('Card', 'card', '25.00')
  await rows(bank, [
    'opening,2026-04-30,Already posted,-100.00,USD,expense,Food,,',
    'xfer,2026-05-01,Transfer,-50,USD,transfer,,,',
    'new,2026-05-07,Market,-25,USD,expense,Groceries,,',
  ].join('\n'))
  await page.goto(path('accounts', '&record=' + bank.id))
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const summary = page.getByText('Compare balances with posted transactions')
  await summary.click()
  await page.getByLabel('Through date').fill('2026-05-31')
  await click('Check balance')
  await expect(page.getByText('Estimate only')).toBeVisible()
  await expect(page.getByText('$275.15', { exact: true })).toBeVisible()
  await expect(page.getByText(/2 posted/)).toBeVisible()
  await click('Record closing balance')
  await expect(page.getByLabel('Valuation date')).toHaveValue('2026-05-31')
  const amount = page.getByLabel('Balance (USD)', { exact: true })
  await expect(amount).toBeFocused()
  await expect(amount).toHaveValue('')
  await amount.fill('270.15')
  await click('Save valuation')
  await expect(page.getByText(/Valuation recorded/)).toBeVisible()
  await expect(page.getByText('Estimate only')).toHaveCount(0)
  await click('Check balance')
  await expect(page.getByText('-$5.00 difference', { exact: true })).toBeVisible()
  await checkWidths(page, 'bank-check')
  await page.getByRole('link', { name: 'View period transactions' }).click()
  const ledger = page.getByRole('region', { name: 'Transaction list' })
  await expect(ledger.getByText('2 transactions', { exact: true })).toBeVisible()
  await expect(ledger.getByText('Already posted')).toHaveCount(0)
  await rows(card, 'purchase,2026-05-03,Coffee,-5,USD,expense,Food,,\npayment,2026-05-30,Payment,10,USD,card_payment,,,')
  await send('finance/accounts/' + card.id + '/valuations', { sourceId: card.sources[0]!.id, date: '2026-05-31', amount: '20' })
  await page.goto(path('accounts', '&record=' + card.id))
  await summary.click()
  await click('Check balance')
  await expect(page.getByText('Balances match')).toBeVisible()
  await expect(page.getByText('Payments and credits')).toBeVisible()
})
