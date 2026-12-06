export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  css: ['~/assets/app.css'],
  devtools: { enabled: false },
  nitro: { preset: 'node-server' },
  runtimeConfig: {
    apiBaseUrl: '',
    public: {
      fixturesEnabled: false,
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      titleTemplate: '%s | PennyOS',
    },
  },
})
