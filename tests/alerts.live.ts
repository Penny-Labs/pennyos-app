import { test, expect } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

test('dismiss, snooze and restore a local alert while a new balance gets independent attention', async ({ page }) => {
  await enroll(page)
  const { account, path, send } = await finance(page)
  const bank = await account('Reserve', 'bank', '350.15')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const active = page.getByRole('link', { name: 'Review balance' })
  const over = new URL(path('overview'), page.url())
  over.searchParams.delete('from')
  over.searchParams.delete('through')
  await page.goto(path('alerts'))
  await page.getByLabel('Bank balance below').fill('400')
  await click('Save alerts')
  await expect(active).toBeVisible()
  await click('Snooze until tomorrow')
  await expect(page.getByText(/Snoozed until/)).toBeVisible()
  await page.reload()
  await expect(page.getByText('You’re caught up.')).toBeVisible()
  await expect(active).toHaveCount(0)
  await click('Set aside (1)')
  await click('Restore')
  await expect(active).toBeVisible()
  await click('Dismiss')
  await expect(page.getByText('Alert dismissed.')).toBeVisible()
  await page.goto(over.href)
  const payments = page.getByRole('region', { name: 'Upcoming payments' })
  await expect(payments.getByText(/No payments/)).toBeVisible()
  await expect(page.getByRole('link', { name: /Review balance alerts/ })).toHaveCount(0)
  await page.goto(path('alerts'))
  await click('Set aside (1)')
  await expect(page.getByText('Dismissed', { exact: true })).toBeVisible()
  await checkWidths(page, 'dismissed')
  await send('finance/accounts/' + bank.id + '/valuations', { sourceId: bank.sources[0]!.id, date: '2026-05-02', amount: '275' })
  await page.reload()
  await expect(active).toBeVisible()
  await expect(page.getByText(/Reserve · \$275.00/)).toBeVisible()
  await page.goto(over.href)
  await expect(page.getByRole('link', { name: /Review balance alerts/ })).toBeVisible()
})

test('expense alerts check only matching local purchases and update after each saved limit', async ({ page }) => {
  await enroll(page)
  const { account, rows, path } = await finance(page)
  const bank = await account('Daily account', 'bank', '350')
  const today = new Date().toISOString().slice(0, 10)
  await rows(bank, [
    'a,' + today + ',Repair,-160.25,USD,expense,Home,,',
    'b,' + today + ',Corner store,-25,USD,expense,Shopping,,',
    'c,' + today + ',Refund,200,USD,refund,Shopping,,',
  ].join('\n'))
  const reports: string[] = []
  page.on('request', request => {
    const name = new URL(request.url()).pathname.split('/').at(-1)!
    if (['activity', 'expense-alerts'].includes(name)) reports.push(name)
  })
  await page.goto(path('alerts'))
  const none = page.getByText('No alerts for your current settings.')
  const review = page.getByRole('link', { name: 'View expense' })
  const change = async (amount: string) => {
    await page.getByLabel('Single expense from').fill(amount)
    const saved = page.waitForResponse(r => r.url().includes('/finance/schedule') && r.request().method() === 'PUT')
    await page.getByRole('button', { name: 'Save alerts' }).click()
    expect((await saved).ok()).toBeTruthy()
  }
  await expect(none).toBeVisible()
  expect(reports).toEqual([])
  await change('160.25')
  await expect(review).toHaveCount(1)
  await expect(page.getByText('Repair · $160.25 spent on ' + today)).toBeVisible()
  await change('160.26')
  await expect(none).toBeVisible()
  await change('25')
  await expect(review).toHaveCount(2)
  await change('')
  await expect(none).toBeVisible()
  expect(reports).toEqual(['expense-alerts', 'expense-alerts', 'expense-alerts'])
  await change('150')
  await review.click()
  await expect(page.getByRole('dialog')).toContainText('Repair')
})
