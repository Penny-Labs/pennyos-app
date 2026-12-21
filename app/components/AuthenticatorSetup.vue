<script setup lang="ts">
import QRCode from 'qrcode'
import Button from 'primevue/button'
import type { Setup } from '~/utils/client'

const props = defineProps<{ setup: Setup, busy: boolean }>()
defineEmits<{ verify: [code: string] }>()
const code = ref('')
const secret = computed(() => new URL(props.setup.totpUri).searchParams.get('secret'))
const image = ref('')
onMounted(async () => {
  try {
    image.value = await QRCode.toDataURL(props.setup.totpUri, { width: 240 })
  }
  catch {
    // The same secret can be entered manually.
  }
})
</script>

<template>
  <form class="form" @submit.prevent="$emit('verify', code)">
    <p>Scan with your authenticator app, then enter the six-digit code.</p>
    <img v-if="image" class="qr" :src="image" width="210" height="210" alt="Authenticator setup QR code">
    <details :open="!image">
      <summary>Enter the key manually</summary>
      <code class="secret">{{ secret }}</code>
    </details>
    <label>Authenticator code
      <input v-model.trim="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" required>
    </label>
    <Button type="submit" label="Confirm authenticator" :disabled="busy" />
  </form>
</template>
