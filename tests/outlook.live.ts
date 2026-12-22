import { test, expect } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'
import type { Schedule } from '../app/utils/schedule'

test('today’s cash and upcoming payments lead to linked alerts and recurring records', async ({ page }) => {
  await enroll(page)
  const { account, path, send } = await finance(page)
  const bank = await account('Current', 'bank', '1020.60')
  await account('Card', 'card', '100.83')
  await account('Excluded', 'card', '100', { included: false })
  const today = new Date().toISOString().slice(0, 10)
  const schedule: Schedule = {
    version: 0, goals: [], thresholds: { minimumCash: '1200', maximumCard: null, largeExpense: null },
    items: [{
      name: 'Gardening service', amount: '25', start: today, status: 'active', match: '', notes: '', id: 'service',
      frequency: 'monthly', accountId: bank.id, kind: 'bill', review: '', currency: 'USD', reminder: 3, paidThrough: '',
    }],
  }
  await send('finance/schedule', schedule, '', 'PUT')
  const address = new URL(path('overview'), page.url())
  address.searchParams.delete('from')
  address.searchParams.delete('through')
  await page.goto(address.href)
  const snapshot = page.getByRole('region', { name: 'Net cash' })
  await expect(snapshot).toContainText('$919.77')
  await expect(snapshot.getByRole('link', { name: /Review balance alerts/ })).toBeVisible()
  const due = page.getByRole('region', { name: 'Upcoming payments' })
  await expect(due).toContainText('Today · Bill')
  await checkWidths(page, 'outlook')
  await due.getByRole('link', { name: 'View calendar' }).click()
  await expect(page.getByRole('region', { name: 'Payment calendar' })).toBeVisible()
  await page.goto(address.href)
  await due.getByRole('link', { name: 'Gardening service' }).click()
  await expect(page.getByRole('dialog').getByLabel('Name', { exact: true })).toHaveValue('Gardening service')
  await page.goto(path('overview'))
  await expect(snapshot).toBeVisible()
  await expect(due).toHaveCount(0)
})
