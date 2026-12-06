import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:43127'
const disabledURL = 'http://127.0.0.1:43128'
const apiURL = 'http://127.0.0.1:43129'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  use: {
    baseURL,
    browserName: 'chromium',
    launchOptions: {
      executablePath: process.env.PENNYOS_CHROMIUM_PATH,
    },
  },
  webServer: [
    {
      command: 'node tests/api-fixture.mjs',
      url: apiURL + '/readyz',
    },
    {
      command: 'node .output/server/index.mjs',
      url: baseURL + '/healthz',
      env: {
        NITRO_HOST: '127.0.0.1',
        NITRO_PORT: '43127',
        NUXT_API_BASE_URL: apiURL,
        NUXT_PUBLIC_FIXTURES_ENABLED: 'true',
      },
    },
    {
      command: 'node .output/server/index.mjs',
      url: disabledURL + '/healthz',
      env: {
        NITRO_HOST: '127.0.0.1',
        NITRO_PORT: '43128',
        NUXT_API_BASE_URL: '',
        NUXT_PUBLIC_FIXTURES_ENABLED: 'false',
      },
    },
  ],
})
