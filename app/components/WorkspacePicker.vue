<script setup lang="ts">
import Button from 'primevue/button'
import type { Workspace } from '~/utils/client'

defineProps<{ workspaces: Workspace[], workspace: Workspace }>()
const emit = defineEmits<{ select: [id: string], refresh: [error: ApiError] }>()
const picker = ref<HTMLDetailsElement>()
const dialog = ref<HTMLDialogElement>()
const name = ref('')
const busy = ref(false)
const error = ref('')

function select(id: string) {
  if (picker.value) picker.value.open = false
  emit('select', id)
}

function openForm() {
  error.value = ''
  name.value = ''
  dialog.value?.showModal()
}

async function create() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const created = await api<Workspace>('workspaces', { body: { name: name.value } })
    dialog.value?.close()
    select(created.workspaceId)
  }
  catch (e) {
    if (e instanceof ApiError && e.status === 401) emit('refresh', e)
    error.value = e instanceof ApiError && e.status === 409 ? 'You already have a workspace with this name.' : messageFor(e)
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <details ref="picker" class="picker" @keydown.esc="picker?.removeAttribute('open')">
    <summary>
      <span><small>Workspace</small><strong>{{ workspace.name }}</strong></span>
    </summary>
    <div class="options">
      <Button
        v-for="item in workspaces" :key="item.workspaceId" :label="item.name" class="link"
        :aria-current="item.workspaceId === workspace.workspaceId ? 'true' : undefined" @click="select(item.workspaceId)" />
      <Button class="link" label="Create workspace" @click="openForm" />
    </div>
  </details>
  <dialog ref="dialog" aria-labelledby="create-title" @cancel="busy && $event.preventDefault()">
    <form class="form" @submit.prevent="create">
      <h2 id="create-title">Create workspace</h2>
      <p class="muted">This workspace is private. You can organize its accounts independently.</p>
      <label>Workspace name<input v-model.trim="name" autofocus maxlength="80" required></label>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <div class="actions">
        <Button type="submit" label="Create workspace" :disabled="busy || !name" />
        <Button class="link" label="Cancel" :disabled="busy" @click="dialog?.close()" />
      </div>
    </form>
  </dialog>
</template>
