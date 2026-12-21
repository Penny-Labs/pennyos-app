import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'

const [hostPort, privateOrigin] = process.argv.slice(2)
const publicOrigin = 'http://ui.pennyos.test:' + hostPort
const browser = await chromium.launch({
  executablePath: process.env.PENNYOS_CHROMIUM_PATH,
  args: ['--host-resolver-rules=MAP ui.pennyos.test 127.0.0.1', '--no-proxy-server'],
})
try {
  const page = await browser.newPage()
  const requests = []
  page.on('request', request => requests.push(request.url()))
  const response = await page.goto(publicOrigin + '/status')
  assert.equal(response?.status(), 200)
  await expect(page.getByRole('heading', { name: 'Personal', level: 1 })).toBeVisible()
  await expect(page.getByRole('region', { name: 'API connection' }).getByRole('status')).toHaveText('PennyOS API is ready.')
  assert.ok(requests.includes(publicOrigin + '/api/status'))
  assert.ok(requests.every(url => !url.startsWith(privateOrigin)))
  assert.ok(!(await response.text()).includes(privateOrigin))
  assert.ok(!(await page.content()).includes(privateOrigin))
  console.log('Chromium reached the Personal page through HTTPRoute and checked the internal API over the UI origin.')
} finally {
  await browser.close()
}
