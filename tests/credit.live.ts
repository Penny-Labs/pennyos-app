import { expect, test } from '@playwright/test'
import { enroll } from './enrollment'
import { checkWidths, finance } from './finance'

test('credit history compares like series and alerts stay in Personal actual records', async ({ page }) => {
  await enroll(page)
  const { path } = await finance(page)
  await page.goto(path('credit'))
  const dialog = page.getByRole('dialog')
  async function add(score: string, date: string, model = 'Example A') {
    await page.getByRole('button', { name: 'Add score' }).click()
    await dialog.getByLabel('Score', { exact: true }).fill(score)
    await dialog.getByLabel('Report date').fill(date)
    await dialog.getByLabel('Source').fill('Sample provider')
    await dialog.getByLabel('Scoring model').fill(model)
    await dialog.getByRole('button', { name: 'Save score' }).click()
    await expect(dialog).toHaveCount(0)
  }
  await add('710', '2026-01-01')
  await add('683', '2026-02-01')
  await expect(page.getByText('-27 points')).toBeVisible()
  await page.getByLabel('Alert when a score').fill('20')
  await page.getByRole('button', { name: 'Save reminders' }).click()
  await expect(page.getByText('Reminders saved.')).toBeVisible()
  await checkWidths(page, 'credit')
  await add('780', '2026-02-01', 'Example B')
  await expect(page.getByText('-27 points')).toHaveCount(0)
  await page.getByRole('button', { name: 'Remove score for 2026-02-01' }).click()
  await dialog.getByRole('button', { name: 'Remove score' }).click()
  await expect(page.getByText('-27 points')).toBeVisible()
  await page.getByRole('link', { name: 'Review all alerts' }).click()
  await expect(page.getByText(/Example A · Down 27 points/)).toBeVisible()
  await page.goto(path('credit', '&mode=fixture'))
  await expect(page.getByText('Track a score over time')).toBeVisible()
})
