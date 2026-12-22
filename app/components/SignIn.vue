<script setup lang="ts">
import Button from 'primevue/button'
import type { RecoveryCodes, Setup } from '~/utils/client'

const emit = defineEmits<{ signedIn: [] }>()
const titles = {
  login: 'Sign in', enroll: 'Set up your account', reset: 'Reset your account',
  recover: 'Recover your account', authenticator: 'Set up an authenticator',
  mfa: 'Verify your sign-in', codes: 'Save recovery codes',
}
type Step = keyof typeof titles
const step = ref<Step>('login')
const heading = ref<HTMLElement>()
const email = ref('')
const password = ref('')
const remember = ref(false)
const workspaceName = ref('Personal')
const code = ref('')
const token = ref('')
const setup = ref<Setup>()
const codes = ref<string[]>([])
const busy = ref(false)
const error = ref('')
const notice = ref('')

function change(next: Step, grant = '') {
  step.value = next
  error.value = ''
  notice.value = ''
  password.value = ''
  if (next === 'login') remember.value = false
  token.value = grant
  code.value = ''
  if (next !== 'authenticator') setup.value = undefined
  if (next !== 'codes') codes.value = []
  nextTick(() => heading.value?.focus())
}

async function submit(verification?: string, passkey = false) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    if (passkey) {
      await usePasskey('login', remember.value)
      emit('signedIn')
      return
    }
    switch (step.value) {
      case 'login':
      case 'recover': {
        const recovering = step.value === 'recover'
        const response = await api<{ token: string }>(recovering ? 'auth/recovery' : 'auth/password/start', {
          body: { email: email.value, password: password.value, code: recovering ? code.value : undefined },
        })
        change(recovering ? 'reset' : 'mfa', response.token)
        break
      }
      case 'enroll':
      case 'reset':
        setup.value = await api<Setup>('auth/setup/start', {
          body: { kind: step.value, token: token.value, password: password.value,
            workspaceName: step.value === 'enroll' ? workspaceName.value : undefined },
        })
        change('authenticator')
        break
      case 'authenticator': {
        const result = await api<RecoveryCodes>('auth/setup/finish', {
          body: { token: setup.value?.setupToken, code: verification },
        })
        codes.value = result.recoveryCodes
        change('codes')
        break
      }
      case 'mfa':
        await api('auth/password/finish', { body: { token: token.value, code: code.value, remember: remember.value } })
        emit('signedIn')
        break
    }
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}
function finishSetup() {
  change('login')
  notice.value = 'Setup complete. Use the next code from your authenticator to sign in.'
}
</script>

<template>
  <div class="stack">
    <h1 ref="heading" tabindex="-1">{{ titles[step] }}</h1>
    <p v-if="notice" role="status">{{ notice }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <AuthenticatorSetup v-if="step === 'authenticator' && setup" :setup="setup" :busy="busy" @verify="submit" />
    <RecoveryList v-else-if="step === 'codes'" :codes="codes" @done="finishSetup" />
    <form v-else :key="step" class="form" @submit.prevent="submit()">
      <template v-if="step === 'mfa'">
        <label>Authenticator code
          <input v-model.trim="code" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6}">
        </label>
      </template>
      <template v-else-if="step === 'enroll' || step === 'reset'">
        <p v-if="step === 'enroll'">Use the one-time setup token from your PennyOS operator.</p>
        <p v-else>Resetting your account signs out all devices and removes your passkeys. Your workspaces stay intact.</p>
        <label>{{ step === 'enroll' ? 'Setup token' : 'Reset token' }}
          <input v-model.trim="token" type="password" autocomplete="off" required>
        </label>
        <label v-if="step === 'enroll'">Workspace name
          <input v-model.trim="workspaceName" maxlength="80" required>
        </label>
        <PasswordInput v-model="password" creating />
      </template>
      <template v-else>
        <label>Email
          <input v-model.trim="email" type="email" autocomplete="username" required>
        </label>
        <PasswordInput v-model="password" />
        <label v-if="step === 'login'" class="check"><input v-model="remember" type="checkbox" :disabled="busy"> Keep me signed in for up to 12 hours</label>
        <label v-if="step === 'recover'">Recovery code
          <input v-model.trim="code" type="password" autocomplete="off" required>
        </label>
      </template>
      <Button type="submit" :label="step === 'mfa' ? 'Sign in' : 'Continue'" :disabled="busy" />
    </form>
    <template v-if="step === 'login'">
      <Button class="secondary" label="Sign in with a passkey" :disabled="busy" @click="submit(undefined, true)" />
      <div class="actions">
        <Button class="link" label="Set up account" :disabled="busy" @click="change('enroll')" />
        <Button class="link" label="Recover account" :disabled="busy" @click="change('recover')" />
      </div>
    </template>
    <Button v-if="step === 'recover'" class="link" label="I have a reset token" :disabled="busy" @click="change('reset')" />
    <Button v-if="step !== 'login' && step !== 'codes'" class="link" label="Back to sign in" :disabled="busy" @click="change('login')" />
  </div>
</template>
