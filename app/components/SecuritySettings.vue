<script setup lang="ts">
import Button from 'primevue/button'
import type { RecoveryCodes, Setup } from '~/utils/client'

const emit = defineEmits<{ logoutAll: [], refresh: [] }>()
const password = ref('')
const newPassword = ref('')
const code = ref('')
const keys = ref<string[]>([])
const codes = ref<string[]>([])
const setup = ref<Setup>()
const error = ref('')
const status = ref('')
const busy = ref(false)
const verify = ref(false)
const selectedKey = ref('')

async function loadKeys() {
  keys.value = await api<string[]>('auth/passkeys')
}

async function change(task: () => Promise<unknown>, success: string) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  status.value = ''
  try {
    await task()
    status.value = success
    password.value = ''
    newPassword.value = ''
    code.value = ''
    verify.value = false
  }
  catch (e) {
    if (e instanceof ApiError && e.status === 401) emit('refresh')
    if (e instanceof ApiError && e.code === 'fresh_authentication_required') verify.value = true
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}

function passwordVerify() {
  return change(() => api('auth/reauth/password', {
    body: { password: password.value, code: code.value },
  }), 'Identity confirmed. Retry your change within five minutes.')
}

function changePassword() {
  return change(() => api('auth/password/change', { body: { password: newPassword.value } }),
    'Password changed. Other devices have been signed out.')
}

function replaceCodes() {
  return change(async () => {
    const result = await api<RecoveryCodes>('auth/recovery/codes', { body: {} })
    codes.value = result.recoveryCodes
  }, 'Previous recovery codes have been revoked.')
}

function startAuthenticator() {
  return change(async () => {
    setup.value = await api<Setup>('auth/mfa/start', { body: {} })
  }, '')
}

function finishAuthenticator(verification: string) {
  return change(async () => {
    await api('auth/mfa/finish', { body: { token: setup.value?.setupToken, code: verification } })
    setup.value = undefined
  }, 'Authenticator replaced. Other devices have been signed out.')
}

function addKey() {
  return change(async () => {
    await usePasskey('enroll')
    await loadKeys()
  }, 'Passkey added.')
}

function removeKey() {
  return change(async () => {
    await api('auth/passkeys/' + selectedKey.value, { method: 'DELETE' })
    selectedKey.value = ''
    await loadKeys()
  }, 'Passkey removed.')
}

onMounted(() => change(loadKeys, ''))
</script>

<template>
  <section class="settings-row" aria-labelledby="security-title">
    <div>
      <h2 id="security-title">Sign-in and security</h2>
      <p class="muted">Changes need a sign-in or verification within the last five minutes.</p>
    </div>
    <div class="panel stack">
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="status" role="status">{{ status }}</p>
      <details :open="verify">
        <summary>Verify identity</summary>
        <form class="form" @submit.prevent="passwordVerify">
          <label>Current password<input v-model="password" type="password" autocomplete="current-password" required></label>
          <label>Authenticator code<input v-model.trim="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6}" required></label>
          <Button label="Verify with password" type="submit" :disabled="busy" />
          <Button label="Verify with a passkey" class="secondary" :disabled="busy" @click="change(() => usePasskey('verify'), 'Identity confirmed. Retry your change within five minutes.')" />
        </form>
      </details>
      <div class="stack">
        <h3>Passkeys</h3>
        <p class="muted">A passkey lets you sign in using your device alone.</p>
        <div v-for="key in keys" :key="key" class="row">
          <code>{{ key.slice(0, 10) }}…</code>
          <Button v-if="selectedKey !== key" class="link" label="Remove passkey" @click="selectedKey = key" />
          <div v-else class="actions">
            <Button label="Confirm removal" :disabled="busy" @click="removeKey" />
            <Button label="Cancel" class="link" @click="selectedKey = ''" />
          </div>
        </div>
        <Button class="secondary" label="Add passkey" :disabled="busy" @click="addKey" />
      </div>
      <details>
        <summary>Change password</summary>
        <form class="form" @submit.prevent="changePassword">
          <label>New password (at least 15 characters)
            <input v-model="newPassword" type="password" minlength="15" maxlength="512" autocomplete="new-password" required>
          </label>
          <Button label="Change password and sign out other devices" type="submit" :disabled="busy" />
        </form>
      </details>
      <details>
        <summary>Replace authenticator</summary>
        <div class="stack">
          <p>Confirming a new code signs out other devices and disconnects the previous authenticator.</p>
          <AuthenticatorSetup v-if="setup" :setup="setup" :busy="busy" @verify="finishAuthenticator" />
          <Button v-else class="secondary" label="Set up new authenticator" :disabled="busy" @click="startAuthenticator" />
        </div>
      </details>
      <details>
        <summary>Replace recovery codes</summary>
        <div class="stack">
          <RecoveryList v-if="codes.length" :codes="codes" @done="codes = []" />
          <template v-else>
            <p>This invalidates all previous codes immediately.</p>
            <Button label="Generate new codes" class="secondary" :disabled="busy" @click="replaceCodes" />
          </template>
        </div>
      </details>
      <Button label="Sign out on all devices" class="secondary" :disabled="busy" @click="$emit('logoutAll')" />
    </div>
  </section>
</template>
