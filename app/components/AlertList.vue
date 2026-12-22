<script setup lang="ts">
import type { AlertState, LocalAlert } from '~/utils/alerts'

const props = defineProps<{ alerts: LocalAlert[], complete: boolean }>()
const { data, busy, stale, error, load, save } = usePlanSection<AlertState>('alert-state')
const today = todayUTC()
const keyed = shallowRef<Array<LocalAlert & { key: string }>>()
const inactive = ref(false)
const page = ref(1)
const size = ref(25)
const saved = ref('')
const active = computed(() => keyed.value?.filter(a => !alertHidden(data.value, a.key, today)) ?? [])
const hidden = computed(() => keyed.value?.filter(a => alertHidden(data.value, a.key, today)) ?? [])
const items = computed(() => inactive.value ? hidden.value : active.value)
const rows = computed(() => items.value.slice((page.value - 1) * size.value, page.value * size.value))
const unavailable = computed(() => !data.value || busy.value || stale.value || !props.complete)
watch([inactive, size], () => { page.value = 1 })
watch(() => items.value.length, count => { page.value = Math.max(1, Math.min(page.value, Math.ceil(count / size.value))) })

watch(() => props.alerts, async (alerts, _, onCleanup) => {
  let cancelled = false
  onCleanup(() => { cancelled = true })
  keyed.value = undefined
  const keys = []
  for (let start = 0; start < alerts.length; start += 128) {
    const part = alerts.slice(start, start + 128)
    keys.push(...await Promise.all(part.map(async a => ({ ...a, key: await alertKey(a.event) }))))
    if (cancelled) return
  }
  keyed.value = keys
  if (!hidden.value.length) inactive.value = false
}, { immediate: true })

async function update(key: string, action: 'restore' | 'dismiss' | 'snooze') {
  if (!data.value || !keyed.value || unavailable.value) return
  saved.value = ''
  // Drop expired snoozes and occurrences that have been superseded.
  const next: AlertState = { version: data.value.version, hidden: {} }
  for (const a of hidden.value) {
    if (a.key !== key) next.hidden[a.key] = data.value.hidden[a.key]!
  }
  if (action !== 'restore') next.hidden[key] = action === 'dismiss' ? '' : addDays(today, 1)
  if (!await save(next)) return
  if (inactive.value && !hidden.value.length) inactive.value = false
  saved.value = action === 'dismiss' ? 'Alert dismissed.' : action === 'restore' ? 'Alert restored.' : 'Snoozed until ' + next.hidden[key] + ' UTC.'
}

onMounted(load)
</script>

<template>
  <div class="stack">
    <div v-if="error" role="alert" class="row">
      <p class="error">{{ error }}</p>
      <button class="link" :disabled="busy" @click="load">Reload alert preferences</button>
    </div>
    <p v-if="saved" role="status">{{ saved }}</p>
    <p v-if="!keyed || (busy && !data)" role="status">Checking alert preferences…</p>
    <template v-else>
      <div v-if="hidden.length || inactive" class="switch-view actions" role="group" aria-label="Alert visibility">
        <button class="secondary" :aria-pressed="!inactive" @click="inactive = false">Active ({{ active.length }})</button>
        <button class="secondary" :aria-pressed="inactive" @click="inactive = true">Set aside ({{ hidden.length }})</button>
      </div>
      <p v-if="!items.length && complete">{{ inactive ? 'No alerts set aside.' : hidden.length ? 'You’re caught up.' : 'No alerts for your current settings.' }}</p>
      <div v-for="alert in rows" :key="alert.key" class="entry">
        <p>{{ alert.text }}</p>
        <small v-if="inactive">{{ data?.hidden[alert.key] ? 'Snoozed until ' + data.hidden[alert.key] + ' UTC' : 'Dismissed' }}</small>
        <div class="actions">
          <WorkspaceLink :to="alert.to">{{ alert.action }}</WorkspaceLink>
          <button v-if="inactive" class="link" :disabled="unavailable" @click="update(alert.key, 'restore')">Restore</button>
          <template v-else-if="complete && data">
            <button class="link" :disabled="unavailable" @click="update(alert.key, 'snooze')">Snooze until tomorrow</button>
            <button class="link" :disabled="unavailable" @click="update(alert.key, 'dismiss')">Dismiss</button>
          </template>
        </div>
      </div>
      <PageControls v-if="items.length > 25" v-model:page="page" v-model:size="size" name="Alert" :total="items.length" />
    </template>
  </div>
</template>

<style scoped>
.penny .entry { padding-block: 12px 0; }
.penny .entry .actions { margin-top: 4px; gap: 0 16px; }
.penny .entry .link { padding-inline: 0; }
</style>
