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
      // The workspace shares one URL with sign-in. Load chart and bank
      // assets only when the corresponding control appears.
      const workspace = manifest['pages/index.vue']
      if (workspace?.dynamicImports) {
        workspace.dynamicImports = workspace.dynamicImports.filter(path =>
          path !== 'components/MoneyChart.client.vue' && path !== 'components/HoldingChart.client.vue'
          && path !== 'components/BankArtwork.client.vue' && !path.includes('banks/us.txt'))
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
    },
  },
})
