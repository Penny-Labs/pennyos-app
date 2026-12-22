import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

test('trace recorded payouts through partial months and distinguish distributions from dividends', async ({ page }) => {
  await enroll(page)
  const { account, rows, path } = await finance(page)
  const fund = await account('Blue fund', 'brokerage', '1000')
  const ira = await account('Retirement plan', 'retirement', '800')
  const bank = await account('Checking', 'bank', '40')
  await rows(fund, [
    'a,2026-03-01,Earlier payment,10,USD,dividend,Income,,',
    'b,2026-03-25,Small dividend,0.40,USD,dividend,Income,,',
    'c,2026-04-01,Fund dividend,10,USD,dividend,Income,,',
    'd,2026-04-04,Interest,2.55,USD,interest,Income,,',
    'e,2026-04-05,Withdrawal,200,USD,distribution,Plan,,',
    'f,2026-04-17,More dividends,80,USD,dividend,Income,,',
  ].join('\n'))
  await rows(bank, 'b,2026-04-03,Bank interest,2,USD,interest,Other,,')
  await rows(ira, 'b,2026-04-03,IRA dividend,3,USD,dividend,Other,,')
  const view = path('portfolio').replace('2026-04-01', '2026-03-15').replace('2026-04-30', '2026-04-15')
  await page.goto(view)
  await page.getByRole('button', { name: 'Investment income', exact: true }).click()
  const payouts = page.getByRole('region', { name: 'Investment payouts' })
  const totals = page.locator('.metric-row')
  await expect(totals.getByText('Dividend income').locator('..')).toContainText('$13.40')
  await expect(totals.getByText('Total income').locator('..')).toContainText('$15.95')
  await expect(totals.getByText('Distributions').locator('..')).toContainText('$200.00')
  await expect(payouts.locator('canvas').first()).toBeAttached()
  await checkWidths(page, 'portfolio-income')
  const download = page.waitForEvent('download')
  await payouts.getByRole('button', { name: 'Export payouts CSV' }).click()
  const text = await readFile(await (await download).path(), 'utf8')
  expect(text).toContain('2026-03,"Blue fund",dividend,1,0.40,USD,2026-03-15,2026-04-15')
  expect(text).not.toContain('Checking')
  await payouts.getByRole('link', { name: '$10.00', exact: true }).click()
  await expect(page).toHaveURL(/from=2026-04-01.*through=2026-04-15/)
  const ledger = page.getByRole('region', { name: 'Transaction list' })
  await expect(ledger.getByLabel('Type', { exact: true })).toHaveValue('dividend')
  await expect(ledger.getByRole('button', { name: 'Fund dividend', exact: true })).toBeVisible()
  await expect(ledger.getByText('1 transaction', { exact: true })).toBeVisible()
  await expect(page.locator('.metric-row dd').nth(1)).toHaveText('$10.00')
  await page.goBack()
  await expect(payouts).toBeVisible()
  await page.reload()
  await expect(payouts).toBeVisible()
  await expect(totals.getByText('Total income').locator('..')).toContainText('$15.95')
})
