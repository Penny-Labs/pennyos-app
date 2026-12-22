import { test, expect } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

test('reconcile the scheduled bill budget and open an individual payment', async ({ page }) => {
  await enroll(page)
  const { account, rows, send, path } = await finance(page)
  const bank = await account('Everyday', 'bank', '1000')
  await rows(bank, 'fitness,2026-04-01,Studio REF 45678,-12,USD,expense,Sports,,\ncoffee,2026-04-02,Coffee,-3,USD,expense,Dining,,')
  await send('finance/schedule', {
    version: 0, goals: [], thresholds: {}, items: [{
      id: 'club', accountId: bank.id, name: 'Fitness club', kind: 'subscription', currency: 'USD', amount: '10.00',
      frequency: 'weekly', status: 'active', start: '2026-04-01', paidThrough: '2026-04-01', match: 'studio', reminder: 3,
    }],
  }, '', 'PUT')
  await send('finance/planning', {
    version: 0, categories: [], tags: [], budgets: [{
      id: 'plan', name: 'April', currency: 'USD', periods: [{ from: '2026-04-01', through: '2026-04-30', target: '150', earnings: '200', allocations: [], closed: false }],
    }],
  }, '', 'PUT')
  await page.goto(path('budgets'))
  const table = page.getByRole('table', { name: 'Bills and other spending' })
  const bills = table.getByRole('row', { name: /Bills and subscriptions/ })
  await expect(bills).toContainText('$50.00')
  await expect(bills).toContainText('$12.00')
  await expect(bills).toContainText('$38.00')
  await expect(table.getByRole('row', { name: /Other spending/ })).toContainText('$97.00')
  await page.getByText('How planned bills add up').click()
  await expect(page.getByText('5 × $10.00')).toBeVisible()
  await checkWidths(page, 'bill-budget')
  await bills.getByRole('button').click()
  await page.getByRole('link', { name: 'Studio REF 45678' }).click()
  await expect(page.getByRole('dialog')).toContainText('Sports')
})
