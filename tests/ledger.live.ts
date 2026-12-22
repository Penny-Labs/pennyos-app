import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

test('search and export transactions across pages using filtered results', async ({ page }) => {
  await enroll(page)
  const { account, rows, path } = await finance(page)
  const bank = await account('Everyday', 'bank', '500')
  const deposits = await account('Savings', 'bank', '750')
  await rows(bank, Array.from({ length: 26 }, (_, i) =>
    'order-' + i + ',2026-04-' + String(i + 1).padStart(2, '0') + ',Market order ' + (i + 1) + ',-' + (i + 1) + '.25,USD,expense,Food,,').join('\n'))
  await rows(deposits, 'salary,2026-04-01,Salary,2200,USD,income,Pay,,')
  await page.goto(path('transactions'))
  const ledger = page.getByRole('region', { name: 'Transaction list' })
  await expect(ledger.getByText('27 transactions')).toBeVisible()
  await checkWidths(page, 'transactions')
  await ledger.getByLabel('Select this page').check()
  await ledger.getByRole('button', { name: 'Last' }).click()
  await ledger.getByLabel('Select Salary').check()
  const download = page.waitForEvent('download')
  await ledger.getByRole('button', { name: 'Export selected (26) as CSV', exact: true }).click()
  const csv = await readFile(await (await download).path(), 'utf8')
  expect(csv).toContain('"Market order 26"')
  expect(csv).toContain('"Salary"')
  expect(csv).not.toContain('"Market order 1"')
  const asJSON = async (label: string) => {
    const result = page.waitForEvent('download')
    await ledger.getByRole('button', { name: label, exact: true }).click()
    const file = await result
    expect(file.suggestedFilename()).toBe('pennyos-transactions-2026-04-30.json')
    return JSON.parse(await readFile(await file.path(), 'utf8')) as Array<{ description: string, amount: string, account: string }>
  }
  const selected = await asJSON('Export selected (26) as JSON')
  expect(selected).toHaveLength(26)
  expect(selected.find(row => row.description === 'Salary')).toMatchObject({ account: 'Savings', amount: '2200.00' })
  expect(selected.some(row => row.description === 'Market order 1')).toBe(false)
  await ledger.getByLabel('Search transactions').fill('market')
  await ledger.getByLabel('Min amount').fill('25.25')
  await expect(ledger.getByText('2 transactions')).toBeVisible()
  await expect(page.getByText('-$51.50', { exact: true })).toBeVisible()
  await ledger.getByRole('button', { name: 'Amount', exact: true }).click()
  await expect(ledger.getByRole('row').nth(1)).toContainText('Market order 26')
  expect((await asJSON('Export JSON')).map(row => row.amount)).toEqual(['-26.25', '-25.25'])
  await ledger.getByRole('button', { name: 'Reset filters' }).click()
  await ledger.getByRole('combobox', { name: 'Account', exact: true }).selectOption(deposits.id)
  await expect(ledger.getByText('1 transaction', { exact: true })).toBeVisible()
  await ledger.getByRole('button', { name: 'Salary', exact: true }).click()
  await page.getByRole('button', { name: 'Edit details' }).click()
  await page.getByLabel('Tax deductible', { exact: true }).check()
  await page.getByRole('button', { name: 'Save details' }).click()
  await ledger.getByRole('combobox', { name: 'Show only' }).selectOption('tax')
  await expect(ledger.getByRole('row', { name: /Salary/ })).toContainText('Tax deductible')
})
