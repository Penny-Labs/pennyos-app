<script setup lang="ts">
import Button from 'primevue/button'
import type { Workspace, Features } from '~/utils/client'

const props = defineProps<{ workspace: Workspace }>()
const emit = defineEmits<{ changed: [features: Features], refresh: [error: ApiError] }>()
const options = {
  household: { title: 'Household', description: 'Organize shared expenses. Turning this off hides Household and joint accounts, even from Personal.' },
  business: { title: 'Business', description: 'Organize separate businesses. Turning this off hides their accounts and ownership stakes.' },
}
type Feature = keyof typeof options
const pending = ref<Feature>()
const busy = ref(false)
const error = ref('')
const status = ref('')

async function save(key: Feature) {
  if (busy.value) return
  const previous = props.workspace.features[key]
  busy.value = true
  error.value = ''
  status.value = ''
  try {
    const features = await api<Features>('workspaces/' + props.workspace.workspaceId + '/features/' + key, {
      method: 'PUT', body: { enabled: !previous, previous },
    })
    emit('changed', features)
    pending.value = undefined
    status.value = options[key].title + (features[key] ? ' enabled.' : ' disabled. Records have been kept.')
  }
  catch (e) {
    error.value = messageFor(e)
    if (e instanceof ApiError && [401, 403, 409].includes(e.status)) {
      pending.value = undefined
      emit('refresh', e)
    }
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="settings-row" aria-labelledby="features-title">
    <div>
      <h2 id="features-title">Financial views</h2>
      <p class="muted">Personal is always available. Only you can see these views in {{ workspace.name }}. Disabling a view keeps its records.</p>
    </div>
    <div class="panel stack">
      <div v-for="(option, key) in options" :key="key" class="stack">
        <div class="row">
          <div>
            <h3>{{ option.title }}</h3>
            <p class="muted">{{ option.description }}</p>
          </div>
          <Button
            class="switch secondary" role="switch" :aria-checked="workspace.features[key]" :aria-label="option.title"
            :disabled="busy" :label="workspace.features[key] ? 'On' : 'Off'" @click="pending = key" />
        </div>
        <div v-if="pending === key" class="actions">
          <Button :label="(workspace.features[key] ? 'Disable ' : 'Enable ') + option.title" :disabled="busy" @click="save(key)" />
          <Button label="Cancel" class="link" :disabled="busy" @click="pending = undefined" />
        </div>
      </div>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <p v-if="status" role="status">{{ status }}</p>
    </div>
  </section>
</template>
