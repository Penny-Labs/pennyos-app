<script setup lang="ts">
import Button from 'primevue/button'
import type { ApiStatus, ApiStatusResponse } from '#shared/types/api-status'

useHead({ title: 'Personal' })

const descriptions: Record<ApiStatus, string> = {
  ready: 'PennyOS API is ready.',
  'not-ready': 'PennyOS API is reachable and still waiting for its database. Try again shortly.',
  'not-configured': 'PennyOS API connection is missing or invalid. Set NUXT_API_BASE_URL on the UI server and restart it.',
  'timed-out': 'PennyOS API took too long to respond. Try again.',
  unavailable: 'Could not reach PennyOS API. Check that it is running and try again.',
  'unexpected-response': 'PennyOS API returned an unexpected response. Check the API service and try again.',
}

const status = ref<ApiStatus>()
const checking = ref(true)

async function checkConnection() {
  checking.value = true
  try {
    const response = await $fetch<ApiStatusResponse>('/api/status', { timeout: 5000, retry: 0 })
    status.value = response.status
  } catch {
    status.value = 'unavailable'
  } finally {
    checking.value = false
  }
}

onMounted(checkConnection)
</script>

<template>
  <div>
    <h1>Personal</h1>
    <section aria-labelledby="api-connection">
      <h2 id="api-connection">API connection</h2>
      <p role="status">{{ checking ? 'Checking connection…' : descriptions[status ?? 'unavailable'] }}</p>
      <Button label="Check again" :disabled="checking" @click="checkConnection" />
    </section>
  </div>
</template>
