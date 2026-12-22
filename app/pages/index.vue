<script setup lang="ts">
import Button from 'primevue/button'
import type { Workspace, Features } from '~/utils/client'
import '~/assets/workspace.css'

definePageMeta({ layout: false })
useHead({ title: 'Private workspace', meta: [{ name: 'referrer', content: 'no-referrer' }] })
const route = useRoute()
const router = useRouter()
const state = ref<'checking' | 'login' | 'open' | 'denied' | 'offline' | 'logout-failed'>('checking')
const expired = ref(false)
const logoutEverywhere = ref(false)
const workspaces = ref<Workspace[]>([])
const active = ref<Workspace>()
const requested = computed(() => route.query.workspace)
let check: AbortController | undefined
let channel: BroadcastChannel | undefined
let timer: ReturnType<typeof setInterval> | undefined

function clear() {
  check?.abort()
  active.value = undefined
  workspaces.value = []
  state.value = 'checking'
}

// The server renders an empty gate. Workspace data lives only in the active
// component tree. An old request can never reopen it after a session change.
async function refresh(background = false) {
  const wasOpen = state.value === 'open'
  const target = requested.value
  if (!background) clear()
  else check?.abort()
  const controller = new AbortController()
  check = controller
  try {
    const items = await api<Workspace[]>('workspaces', { signal: controller.signal })
    if (controller.signal.aborted) return
    const chosen = target === undefined ? items[0] : items.find(item => item.workspaceId === target)
    if (!chosen) {
      clear()
      state.value = 'denied'
      return
    }
    workspaces.value = items
    active.value = chosen
    expired.value = false
    state.value = 'open'
  }
  catch (e) {
    if (controller.signal.aborted) return
    clear()
    if (e instanceof ApiError && e.status === 401) {
      expired.value = wasOpen
      state.value = 'login'
    }
    else state.value = e instanceof ApiError && e.status === 403 ? 'denied' : 'offline'
  }
}

async function select(id?: string) {
  clear()
  const previous = requested.value
  await router.push({ path: '/', query: id ? { workspace: id } : {} })
  if (previous === requested.value) await refresh()
}

async function signedIn() {
  channel?.postMessage('session')
  await select()
}

async function logout(all = false) {
  logoutEverywhere.value = all
  clear()
  try {
    await api(all ? 'auth/logout-all' : 'auth/logout', { body: {} })
  }
  catch (e) {
    if (!(e instanceof ApiError && e.status === 401)) {
      state.value = 'logout-failed'
      return
    }
  }
  channel?.postMessage('session')
  await router.replace('/')
  expired.value = false
  state.value = 'login'
}

function changed(features: Features) {
  if (!active.value) return
  // A pre-save membership response must not undo a confirmed change.
  check?.abort()
  active.value.features = features
  const views = String(route.query.views || 'personal').split(',')
  if (views.some(view => view === 'household' ? !features.household : view !== 'personal' && !features.business)) {
    void router.replace({ query: { workspace: active.value.workspaceId, page: 'settings', mode: route.query.mode } })
  }
  channel?.postMessage('settings')
}

// A confirmed denial invalidates the open screen immediately. Do not
// leave the previous workspace visible during a second network request.
function checkAccess(error?: ApiError) {
  if (error?.status === 401) {
    clear()
    expired.value = true
    state.value = 'login'
  }
  else if (error?.code === 'workspace_access_denied') {
    clear()
    state.value = 'denied'
  }
  else {
    // Refresh a disabled view behind the gate. A conflicting settings
    // edit only needs updated flags and should retain its error message.
    void refresh(error?.status !== 403)
  }
}

function revalidate() {
  if (state.value === 'open' && !document.hidden) void refresh(true)
}

function restore(event: PageTransitionEvent) {
  if (event.persisted) void refresh()
}

watch(requested, () => refresh())
onMounted(() => {
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel('pennyos-access')
    channel.onmessage = () => refresh()
  }
  window.addEventListener('pagehide', clear)
  window.addEventListener('pageshow', restore)
  document.addEventListener('visibilitychange', revalidate)
  timer = setInterval(revalidate, 60000)
  void refresh()
})
onBeforeUnmount(() => {
  clear()
  channel?.close()
  clearInterval(timer)
  window.removeEventListener('pagehide', clear)
  window.removeEventListener('pageshow', restore)
  document.removeEventListener('visibilitychange', revalidate)
})
</script>

<template>
  <div class="penny">
    <a class="skip-link" href="#main-content">Skip to content</a>
    <WorkspaceShell
      v-if="state === 'open' && active" :key="active.userId + active.workspaceId"
      :workspace="active" :workspaces="workspaces" @select="select" @refresh="checkAccess"
      @changed="changed" @logout="logout" />
    <main v-else id="main-content" tabindex="-1" class="gate">
      <div class="gate-inner stack">
        <div class="brand"><img src="/pennyos-mark.png" alt="" width="32" height="32">PennyOS</div>
        <div class="panel stack">
          <template v-if="state === 'login'">
            <p v-if="expired" role="status">Your session has ended. Sign in again.</p>
            <SignIn @signed-in="signedIn" />
          </template>
          <template v-else-if="state === 'checking'">
            <h1>Opening PennyOS</h1>
            <p role="status">Checking workspace access…</p>
          </template>
          <template v-else-if="state === 'denied'">
            <h1>Workspace unavailable</h1>
            <p role="alert">You don’t have access to this workspace.</p>
            <Button label="Open first workspace" @click="select()" />
            <Button label="Sign out" class="secondary" @click="logout()" />
          </template>
          <template v-else-if="state === 'logout-failed'">
            <h1>Sign-out unconfirmed</h1>
            <p role="alert">The server could not confirm sign-out. Your session may still be active.</p>
            <Button :label="logoutEverywhere ? 'Retry sign out on all devices' : 'Retry sign out'" @click="logout(logoutEverywhere)" />
          </template>
          <template v-else>
            <h1>Connection unavailable</h1>
            <p role="alert">PennyOS couldn’t open your workspace. Check your connection and try again.</p>
            <Button label="Try again" @click="refresh()" />
            <NuxtLink to="/status">Check API connection</NuxtLink>
          </template>
        </div>
        <NuxtLink v-if="state === 'login' || state === 'offline'" class="demo-link" to="/demo" no-prefetch>Enter demo mode</NuxtLink>
      </div>
    </main>
  </div>
</template>
