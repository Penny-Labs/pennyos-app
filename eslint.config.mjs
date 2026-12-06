import { createConfigForNuxt } from '@nuxt/eslint-config'

export default createConfigForNuxt({}, {
  ignores: ['playwright-report/**', 'test-results/**'],
})
