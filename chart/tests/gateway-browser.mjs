import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium, expect } from '@playwright/test'
import { enroll, navigate } from '../../tests/enrollment.ts'

const [hostPort, privateOrigin] = process.argv.slice(2)
const publicOrigin = 'http://localhost:' + hostPort
const token = readFileSync(0, 'utf8').trim()
if (!token) throw new Error('Expected the disposable enrollment grant on stdin.')
const browser = await chromium.launch({
  executablePath: process.env.PENNYOS_CHROMIUM_PATH,
  args: ['--no-proxy-server'],
})
try {
  const page = await browser.newPage({ baseURL: publicOrigin })
  const requests = []
  page.on('request', request => requests.push(request.url()))
  const response = await page.goto(publicOrigin + '/status')
  assert.equal(response?.status(), 200)
  assert.ok(!(await response.text()).includes(privateOrigin))
  await expect(page.getByRole('heading', { name: 'Personal', level: 1 })).toBeVisible()
  await expect(page.getByRole('region', { name: 'API connection' }).getByRole('status')).toHaveText('PennyOS API is ready.')
  assert.ok(requests.includes(publicOrigin + '/api/status'))
  await enroll(page, 'First workspace', { email: 'smoke@example.test', token })
  await page.getByRole('combobox', { name: 'Data', exact: true }).selectOption('fixture')
  await expect(page.getByText('Sample data · Separate', { exact: false })).toBeVisible()
  await page.getByRole('link', { name: 'Add your first account' }).click()
  await page.getByLabel('Account name').fill('Demo checking')
  await page.getByLabel('Opening balance').fill('1250.50')
  await page.getByLabel('Valuation date').fill('2026-04-30')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByRole('link', { name: 'Import CSV' }).click()
  await page.getByLabel('CSV file').setInputFiles('public/checking-example.csv')
  await page.getByRole('button', { name: 'Preview import' }).click()
  await page.getByRole('button', { name: 'Apply import' }).click()
  await expect(page.getByText('4 of 4 processed', { exact: false })).toBeVisible()
  await navigate(page, 'Overview')
  await page.getByRole('button', { name: 'Dates and accounts' }).click()
  await page.getByLabel('From', { exact: true }).fill('2026-04-01')
  await page.getByLabel('Through', { exact: true }).fill('2026-04-30')
  await page.getByRole('button', { name: 'Apply filters' }).click()
  await expect(page.getByRole('region', { name: 'Net worth', exact: true })).toContainText('$1,250.50')
  const flow = page.getByRole('region', { name: 'Income and spending' })
  await expect(flow.getByText('+$2,749.50')).toBeVisible()
  await page.reload()
  await expect(flow.getByText('+$2,749.50')).toBeVisible()
  assert.ok(requests.every(url => !url.startsWith(privateOrigin)))
  assert.ok(requests.every(url => !url.includes(token)))
  assert.ok(!(await page.content()).includes(privateOrigin))
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  console.log('Enrollment, MFA, sample account, CSV import, dated overview, reload and logout passed through HTTPRoute.')
} finally {
  await browser.close()
}
