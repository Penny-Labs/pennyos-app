export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  css: ['~/assets/app.css'],
  devtools: { enabled: false },
  nitro: { preset: 'node-server' },
  vite: {
    build: {
      rolldownOptions: {
        output: {
          // Keep the XY renderer separate from amCharts core. Both stay
          // behind the lazy, client-only report component.
          codeSplitting: {
            groups: [{ name: 'amcharts-xy', test: /@amcharts\/amcharts5\/.*\/charts\/xy\// }],
          },
        },
      },
    },
  },
  hooks: {
    'build:manifest'(manifest) {
      // Keep chart renderers and the bank directory off the sign-in page.
      const workspace = manifest['pages/index.vue']
      if (workspace?.dynamicImports) {
        workspace.dynamicImports = workspace.dynamicImports.filter(path =>
          path !== 'components/MoneyChart.client.vue' && path !== 'components/HoldingChart.client.vue'
          && path !== 'components/SpendingFlow.client.vue' && path !== 'components/TimelinePlot.client.vue'
          && !path.includes('banks/us.txt'))
      }
    },
  },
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
      meta: [{ name: 'theme-color', content: '#121318' }],
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
        { rel: 'icon', href: '/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
        { rel: 'icon', href: '/favicon-16x16.png', type: 'image/png', sizes: '16x16' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' },
        { rel: 'manifest', href: '/site.webmanifest' },
      ],
    },
  },
})
