export default defineNuxtRouteMiddleware(() => {
  if (useRuntimeConfig().public.fixturesEnabled !== true) {
    throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: import.meta.client })
  }
})
