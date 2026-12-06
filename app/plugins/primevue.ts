import PrimeVue from 'primevue/config'

export default defineNuxtPlugin(({ vueApp }) => {
  vueApp.use(PrimeVue, { unstyled: true })
})
