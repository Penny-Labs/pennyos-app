import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

test('print a scoped statement and download accurate balances and dated history without reloading the ledger', async ({ page }) => {
  await enroll(page)
  const { account, send, path } = await finance(page)
  const bank = await account('Checking', 'bank', '350')
  const card = await account('Card', 'card', '20')
  const fund = await account('Index', 'brokerage', '320')
  for (const [item, amount] of [[bank, '375'], [card, '45'], [fund, '270']] as const) {
    await send('finance/accounts/' + item.id + '/valuations', { sourceId: item.sources[0]!.id, date: '2026-04-01', amount })
  }
  await send('finance/accounts/' + bank.id + '/valuations', { sourceId: bank.sources[0]!.id, date: '2026-04-15', amount: '380' })
  const reports: string[] = []
  page.on('request', (request) => {
    if (/\/finance\/(activity|overview|balance-sheet)$/.test(new URL(request.url()).pathname)) reports.push(request.url())
  })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const csv = async (name: string) => {
    const file = page.waitForEvent('download')
    await button(name).click()
    return readFile(await (await file).path(), 'utf8')
  }
  await page.goto(path('net-worth'))
  await button('Statement').click()
  const statement = page.getByRole('region', { name: 'Net worth statement' })
  await expect(statement).toContainText('$650.00')
  await expect(statement).toContainText('+$50.00')
  await expect(statement).toContainText('Unavailable')
  await checkWidths(page, 'net-worth-statement')
  expect(await csv('Export balances CSV')).toContain('USD,20.00,"Deducted once",-20.00,2026-04-01,2026-04-30,25.00')
  expect(await csv('Export history CSV')).toContain('2026-04-15,1,3,\r\n')
  await page.emulateMedia({ media: 'print' })
  await expect(statement).toBeVisible()
  await expect(page.locator('aside')).toBeHidden()
  await expect(button('Export balances CSV')).toBeHidden()
  await expect(button('Dates and accounts')).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await button('Breakdown').click()
  await expect(page.getByRole('heading', { name: 'Net worth breakdown' })).toBeVisible()
  expect(reports).toHaveLength(1)
  await page.goBack()
  await expect(statement).toBeVisible()
  await button('Dates and accounts').click()
  await page.getByRole('checkbox', { name: /Checking/ }).uncheck()
  await button('Apply filters').click()
  await expect(statement).toContainText('$300.00')
  await expect(statement).not.toContainText('Checking')
  expect(await csv('Export balances CSV')).not.toContain('Checking')
  await page.goto(path('portfolio', '&section=statement'))
  const investments = page.getByRole('region', { name: 'Portfolio statement' })
  await expect(investments).toContainText('$320.00')
  await expect(investments).not.toContainText('Checking')
  await expect(investments).not.toContainText('Card')
  const history = await csv('Export history CSV')
  expect(history).toContain('2026-04-01,1,1,270.00')
  expect(history).not.toContain('2026-04-15')
  expect(reports.every(url => url.includes('balance-sheet'))).toBe(true)
})
