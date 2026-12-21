import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { expect, type Page } from '@playwright/test'
import { TOTP } from 'otpauth'

function issue(email: string) {
  return execFileSync('../pennyos-api/bin/pennyos-api', ['accounts', 'create', email], {
    encoding: 'utf8',
    env: { ...process.env, PENNYOS_DATABASE_URL: process.env.PENNYOS_TEST_RUNTIME_DATABASE_URL },
  }).trim()
}

export async function confirmAuthenticator(page: Page) {
  const secret = (await page.locator('code.secret').textContent())?.trim()
  if (secret?.length !== 32) throw new Error('Manual setup key unavailable')
  const generator = new TOTP({ secret })
  // Use adjacent unused intervals to avoid waiting for a clock boundary.
  await page.getByLabel('Authenticator code').fill(generator.generate())
  await page.getByRole('button', { name: 'Confirm authenticator' }).click()
  await expect(page.locator('.recovery li')).toHaveCount(8)
  const recovery = await page.locator('.recovery li').first().innerText()
  await page.getByRole('button', { name: 'I saved my codes' }).click()
  return { generator, recovery }
}

export async function enroll(page: Page, workspace = 'My workspace', setup?: { email: string, token: string }) {
  const email = setup?.email ?? randomUUID() + '@example.test'
  const password = randomUUID()
  const token = setup?.token ?? issue(email)
  await page.goto('/')
  await page.getByRole('button', { name: 'Set up account' }).click()
  await page.getByLabel('Setup token').fill(token)
  await page.getByLabel('Workspace name').fill(workspace)
  await page.getByLabel('New password').fill(password)
  await page.getByRole('button', { name: 'Continue' }).click()
  const { generator, recovery } = await confirmAuthenticator(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel('Authenticator code').fill(generator.generate({ timestamp: Date.now() + 30000 }))
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('heading', { name: workspace, level: 1 })).toBeVisible()
  return { email, password, generator, recovery }
}

export async function navigate(page: Page, name: string) {
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  if (await menu.isVisible() && await menu.getAttribute('aria-expanded') === 'false') await menu.click()
  await page.getByRole('link', { name, exact: true }).click()
}
