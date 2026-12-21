import { defineConfig } from '@playwright/test'

const database = process.env.PENNYOS_TEST_RUNTIME_DATABASE_URL
const restored = process.env.PENNYOS_TEST_RESTORE_DATABASE_URL
const key = process.env.PENNYOS_SECRET_KEY
if (!database || !key) throw new Error('Use a migrated disposable PennyOS database and test encryption key.')

const origin = 'http://localhost:43131'
const backend = 'http://127.0.0.1:43130'
export default defineConfig({
  testDir: './tests',
  testMatch: restored ? ['**/*.live.ts', '**/*.paired.ts'] : '**/*.live.ts',
  workers: 1,
  // Browser error snapshots can contain temporary grants and recovery codes.
  preserveOutput: 'never',
  timeout: 60000,
  use: {
    baseURL: origin,
    browserName: 'chromium',
    launchOptions: { executablePath: process.env.PENNYOS_CHROMIUM_PATH },
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  webServer: [
    {
      command: '../pennyos-api/bin/pennyos-api serve',
      url: backend + '/readyz',
      env: {
        PENNYOS_HTTP_ADDR: '127.0.0.1:43130',
        PENNYOS_DATABASE_URL: database,
        PENNYOS_AUTH_ORIGIN: origin,
        PENNYOS_SECRET_KEY: key,
      },
    },
    ...(restored
      ? [{
          command: '../pennyos-api/bin/pennyos-api serve',
          url: 'http://127.0.0.1:43132/healthz',
          env: {
            PENNYOS_HTTP_ADDR: '127.0.0.1:43132', PENNYOS_DATABASE_URL: restored,
            PENNYOS_AUTH_ORIGIN: origin, PENNYOS_SECRET_KEY: key,
          },
        }]
      : []),
    {
      command: 'node .output/server/index.mjs',
      url: origin + '/healthz',
      env: { NITRO_HOST: '127.0.0.1', NITRO_PORT: '43131', NUXT_API_BASE_URL: backend, NUXT_PUBLIC_FIXTURES_ENABLED: 'false' },
    },
  ],
})
