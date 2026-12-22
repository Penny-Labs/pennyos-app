import { expect, test, type Page } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

async function start(page: Page) {
  page.setDefaultTimeout(10000)
  await enroll(page)
  const { account, path } = await finance(page)
  const bank = await account('Everyday', 'bank', '1500')
  await page.goto(path('imports', '&target=' + bank.id))
}

async function upload(page: Page, name: string, buffer: Buffer) {
  await page.getByLabel('CSV file').setInputFiles({ name, mimeType: 'text/plain', buffer })
  await page.getByRole('button', { name: 'Preview import' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Review columns' })).toBeFocused()
}

test('map a Windows statement with two accounts, ambiguous dates and a decimal comma, then replay', async ({ page }) => {
  await start(page)
  const csv = Buffer.from('sep=;\r\nApril transactions\r\nAccount;Posting date;Payee;Debit;Credit;Category;Memo\r\n'
    + 'Main;04/07/2026;Café;9,20;;Dining;South\r\n'
    + 'Savings;04/09/2026;Other bank;;500,00;Transfer;\r\n'
    + 'Main;04/08/2026;Payroll;;1.230,54;Pay;\r\n', 'latin1')
  const sample = page.getByRole('region', { name: 'Mapped transactions' })
  const save = page.getByRole('button', { name: 'Save preview' })
  async function map() {
    await upload(page, 'april.csv', csv)
    await expect(page.getByText(/april.csv · Windows-1252/)).toBeVisible()
    await expect(save).toBeDisabled()
    await page.getByLabel('Account in file').selectOption('Main')
    await expect(sample).toContainText('choose the date order')
    await expect(save).toBeDisabled()
    await page.getByLabel('Date order').selectOption('mdy')
    await expect(sample).toContainText('2 unclassified')
    await page.getByLabel('If classification is missing').selectOption('by_sign')
    await page.getByText('More fields', { exact: false }).click()
    await page.getByLabel('Append memo').selectOption('7')
    await expect(sample).toContainText('Café South')
    await expect(sample).toContainText('2026-04-07 · Expense')
    await expect(sample).toContainText('-$9.20')
    await expect(sample).toContainText('$1,230.54')
    await expect(sample).toContainText('1 from other accounts left out')
    await expect(page.getByLabel('Money in', { exact: true }).locator('..')).toContainText('1.230,54')
    await expect(sample).not.toContainText('Other bank')
    await expect(save).toBeEnabled()
  }
  await map()
  await expect(page.getByText('No saved imports for this selection.')).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 0))
  await checkWidths(page, 'statement-mapping')
  await save.click()
  await expect(page.getByText(/0 of 2 processed/)).toContainText('2 new')
  await page.reload()
  await page.getByRole('button', { name: 'Apply import' }).click()
  await page.getByRole('link', { name: 'View account activity' }).click()
  await page.getByRole('button', { name: 'Café South' }).click()
  const detail = page.getByRole('dialog')
  await expect(detail).toContainText('Money out 9,20')
  await expect(detail).toContainText('04/07/2026')
  await detail.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('link', { name: 'Import CSV' }).click()
  await map()
  await save.click()
  await expect(page.getByText(/0 of 2 processed/)).toContainText('2 duplicates')
})

test('use an arbitrary separator, a line range and manual columns in a headerless UTF-16 file', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await start(page)
  const csv = Buffer.from('\ufeffStatement title\n42!20260401!Store!1001!P\n43!20260402!Payroll!12345!R\nTotals\n', 'utf16le')
  await upload(page, 'arbitrary.txt', csv)
  const sample = page.getByRole('region', { name: 'Mapped transactions' })
  const save = page.getByRole('button', { name: 'Save preview' })
  await expect(save).toBeDisabled()
  await page.getByRole('combobox', { name: 'Separator', exact: true }).selectOption('custom')
  await page.getByLabel('Custom separator').fill('!')
  await page.getByRole('spinbutton', { name: 'First line', exact: true }).fill('2')
  await page.getByLabel('Last line').fill('3')
  await page.getByLabel('First line contains').selectOption('absent')
  await expect(page.getByText('Line 1 · Outside range')).toBeVisible()
  await expect(page.getByText('Line 4 · Outside range')).toBeVisible()
  await page.getByRole('button', { name: 'Read columns again' }).click()
  await expect(page.getByText(/5 columns/)).toBeVisible()
  await page.getByLabel('Transaction ID').selectOption('1')
  await page.getByLabel('Description', { exact: true }).selectOption('3')
  await page.getByLabel('How amounts are shown').selectOption('direction')
  await page.getByLabel('Amount', { exact: true }).selectOption('4')
  await page.getByLabel('Amounts in cents').check()
  await page.getByLabel('Direction', { exact: true }).selectOption('5')
  await expect(sample).toContainText('Choose the labels')
  await page.getByLabel('Money out label').fill('P')
  await page.getByLabel('Money in label').fill('R')
  await expect(sample).toContainText('-$10.01')
  await expect(sample).toContainText('$123.45')
  await save.click()
  await expect(page.getByText(/0 of 2 processed/)).toContainText('2 new')
  await page.locator('summary').filter({ hasText: 'Source values' }).first().click()
  await expect(page.getByText('Transaction ID · 42')).toBeVisible()
  await page.getByRole('button', { name: 'Apply import' }).click()
  await expect(page.getByText(/2 of 2 processed/)).toBeVisible()
})

test('keep the most recent sign choice after a slow inspection and change files without saving', async ({ page }) => {
  await start(page)
  await upload(page, 'statement.tsv', Buffer.from('When\tMerchant\tAmount\n2026-04-09\tBakery\t44.90'))
  const sample = page.getByRole('region', { name: 'Mapped transactions' })
  const save = page.getByRole('button', { name: 'Save preview' })
  await expect(save).toBeEnabled()
  let release!: () => void
  const wait = new Promise<void>((resolve) => { release = resolve })
  await page.route('**/imports/inspect?*', async (route) => {
    const response = await route.fetch()
    await wait
    await route.fulfill({ response })
  }, { times: 1 })
  const request = page.waitForRequest('**/imports/inspect?*')
  await page.getByLabel('How amounts are shown').selectOption('invert')
  const staleRequest = await request
  await expect(save).toBeDisabled()
  await page.getByLabel('How amounts are shown').selectOption('signed')
  await expect(save).toBeEnabled()
  release()
  await expect.poll(() => staleRequest.failure()?.errorText).toMatch(/abort|cancel/i)
  await expect(sample).not.toContainText('-$44.90')
  await expect(sample).toContainText('$44.90')
  await page.getByRole('button', { name: 'Change file or account' }).click()
  await expect(page.getByLabel('CSV file')).toBeFocused()
  await expect(page.getByText('No saved imports for this selection.')).toBeVisible()
  await upload(page, 'invalid.csv', Buffer.from('Date,Merchant,Amount\n' + '2026-04-01,Market,invalid\n'.repeat(7)))
  await expect(save).toBeDisabled()
  await page.getByText('All 7 errors').click()
  await expect(sample.getByText('Line 8', { exact: true })).toBeVisible()
})

test('map the same card type to a classification for every matching row', async ({ page }) => {
  await enroll(page)
  const { account, path } = await finance(page)
  const card = await account('Credit card', 'card', '310')
  await page.goto(path('imports', '&target=' + card.id))
  await upload(page, 'card.csv', Buffer.from('Transaction Date,Post Date,Description,Category,Type,Amount,Memo\n'
    + '04/18/2026,04/19/2026,Bookshop,Books,Sale,-19.25,\n'
    + '04/20/2026,04/21/2026,Bookshop,Books,Sale,-21.99,\n'
    + '04/25/2026,04/26/2026,Payment,,Online Payment,85.00,\n'))
  const sample = page.getByRole('region', { name: 'Mapped transactions' })
  await expect(sample).toContainText('3 unclassified')
  await page.getByText('Classify statement labels', { exact: false }).click()
  await page.getByLabel('Classify Sale').selectOption('expense')
  await page.getByLabel('Classify Online Payment').selectOption('card_payment')
  await expect(sample).toContainText('2026-04-19 · Expense')
  await expect(sample).toContainText('2026-04-21 · Expense')
  await expect(sample).toContainText('2026-04-26 · Card payment')
  await page.getByRole('button', { name: 'Save preview' }).click()
  await page.getByRole('button', { name: 'Apply import' }).click()
  await expect(page.getByText(/3 of 3 processed/)).toBeVisible()
  await page.goto(path('activity'))
  await expect(page.getByText('$41.24', { exact: true }).first()).toBeVisible()
})

test('upload a multi-megabyte statement once and reuse its parts for mapping and preview', async ({ page }) => {
  await start(page)
  const prefix = 'Date,Balance,Merchant,Amount\r\n2026-04-01,100,First,-1.20\r\n2026-04-02,'
  // Put the first byte of é at the end of a slice. Quotes, CRLF, a large
  // ignored column and the last transaction must survive the same upload.
  const pad = '0'.repeat(128 * 1024 - Buffer.byteLength(prefix + ',"Caf') - 1)
  const rows = Array.from({ length: 601 }, (_, n) => '2026-04-03,' + '9'.repeat(3500) + ',Market ' + n + ',-4.20')
  const data = Buffer.from(prefix + pad + ',"Café\r\nMarket",-3.00\r\n' + rows.join('\r\n'))
  expect(data.length).toBeGreaterThan(2 * 1024 * 1024)
  const parts: number[] = []
  const drafts = new Set<string>()
  let largestRequest = 0
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (request.method() !== 'POST' || !path.includes('/imports')) return
    const body = request.postDataJSON()
    largestRequest = Math.max(largestRequest, request.postDataBuffer()?.length || 0)
    if (path.endsWith('/uploads')) parts.push(body.part)
    else drafts.add(body.uploadId)
  })
  await upload(page, 'year.csv', data)
  const sample = page.getByRole('region', { name: 'Mapped transactions' })
  await expect(sample).toContainText('603 transactions')
  await expect(sample).toContainText('Café Market')
  await page.getByText('File layout', { exact: true }).click()
  await expect(page.getByText('Line 605', { exact: true })).toBeVisible()
  await page.getByLabel('If classification is missing').selectOption('by_sign')
  await expect(sample).toContainText('2026-04-02 · Expense')
  await page.getByRole('button', { name: 'Save preview' }).click()
  await expect(page.getByText(/0 of 603 processed/)).toContainText('603 new')
  expect(parts).toEqual(Array.from({ length: Math.ceil(data.length / (128 * 1024)) }, (_, i) => i))
  expect(drafts.size).toBe(1)
  expect([...drafts][0]).toBeTruthy()
  expect(largestRequest).toBeLessThan(256 * 1024)
  await page.getByRole('button', { name: 'Last', exact: true }).click()
  await expect(page.getByRole('table')).toContainText('Market 600')
  await page.getByRole('button', { name: 'Apply import' }).click()
  await expect(page.getByText(/603 of 603 processed/)).toBeVisible()
})

test('cancel a slow upload without sending more parts or saving a preview', async ({ page }) => {
  await start(page)
  let release!: () => void
  const wait = new Promise<void>((resolve) => { release = resolve })
  let parts = 0
  await page.route('**/imports/uploads?*', async (route) => {
    parts++
    const response = await route.fetch()
    await wait
    await route.fulfill({ response })
  })
  const started = page.waitForRequest('**/imports/uploads?*')
  const removed = page.waitForResponse(r => r.url().includes('/imports/uploads/') && r.request().method() === 'DELETE')
  await page.getByLabel('CSV file').setInputFiles({
    name: 'long.csv', mimeType: 'text/csv', buffer: Buffer.from('Date,Payee,Amount\n' + '2026-04-01,Shop,1\n'.repeat(20000)),
  })
  await page.getByRole('button', { name: 'Preview import' }).click()
  await started
  await expect(page.getByRole('progressbar', { name: 'Uploading statement' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  release()
  expect((await removed).status()).toBe(200)
  expect(parts).toBe(1)
  await expect(page.getByRole('button', { name: 'Preview import' })).toBeEnabled()
  await expect(page.getByText('No saved imports for this selection.')).toBeVisible()
})

test('browse validation issues beyond the first hundred without saving a job', async ({ page }) => {
  await start(page)
  const data = 'Date,Payee,Amount\n' + '2026-04-01,Valid,12\n'.repeat(501) + '2026-04-02,Invalid,invalid\n'.repeat(103)
  await upload(page, 'issues.csv', Buffer.from(data))
  const sample = page.getByRole('region', { name: 'Mapped transactions' })
  await expect(sample).toContainText('Showing the first 5 of 103 errors')
  await sample.getByText('All 103 errors').click()
  await sample.getByRole('button', { name: 'Next errors' }).click()
  await expect(sample.getByText('Line 605', { exact: true })).toBeVisible()
  await expect(sample).toContainText('101–103 of 103')
  await expect(sample.getByRole('button', { name: 'Save preview' })).toBeDisabled()
  await sample.getByRole('button', { name: 'Previous errors' }).click()
  await expect(sample).toContainText('1–100 of 103')
  await expect(page.getByText('No saved imports for this selection.')).toBeVisible()
})
