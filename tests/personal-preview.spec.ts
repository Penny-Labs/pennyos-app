import { expect, test } from '@playwright/test'

test('previews Personal, sign-out and sign-in with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/preview')
  await page.getByRole('link', { name: 'Personal workspace preview' }).press('Enter')
  await expect(page.getByText('Sample data')).toBeVisible()

  const workspace = page.getByText('Sample private workspace', { exact: true })
  const signOut = page.getByRole('button', { name: 'Sign out', exact: true })
  await expect(workspace).toBeVisible()
  expect(await page.locator('body').evaluate(body => body.scrollWidth)).toBeLessThanOrEqual(320)

  await signOut.press('Enter')
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeFocused()
  await expect(workspace).toHaveCount(0)
  await expect(signOut).toHaveCount(0)

  await page.keyboard.press('Tab')
  const signIn = page.getByRole('button', { name: 'Sign in', exact: true })
  await expect(signIn).toBeFocused()
  await signIn.press('Enter')
  await expect(page.getByRole('heading', { name: 'Personal', exact: true })).toBeFocused()
  await expect(workspace).toBeVisible()
})

test('keeps the workspace hidden until access is confirmed and offers the relevant recovery action', async ({ page }) => {
  await page.goto('/personal-preview')
  const scenario = page.getByLabel('Workspace state')
  const workspace = page.getByText('Sample private workspace', { exact: true })
  const signIn = page.getByRole('button', { name: 'Sign in', exact: true })
  const retry = page.getByRole('button', { name: 'Try again' })

  await scenario.selectOption('checking')
  await expect(page.getByText('Checking workspace access…')).toBeVisible()
  await expect(workspace).toHaveCount(0)

  await scenario.selectOption('expired')
  await expect(page.getByText('Your session expired.', { exact: false })).toBeVisible()
  await expect(signIn).toBeVisible()
  await expect(workspace).toHaveCount(0)

  await scenario.selectOption('denied')
  await expect(page.getByText('You don’t have access to this workspace.')).toBeVisible()
  await expect(signIn).toHaveCount(0)
  await expect(retry).toHaveCount(0)
  await expect(workspace).toHaveCount(0)

  await scenario.selectOption('unavailable')
  const connectionMessage = page.getByText('PennyOS couldn’t load your workspace.', { exact: false })
  await expect(connectionMessage).toBeVisible()
  await expect(workspace).toHaveCount(0)
  await retry.press('Enter')
  await expect(workspace).toBeVisible()
  await expect(connectionMessage).toHaveCount(0)
  await expect(retry).toHaveCount(0)
})
