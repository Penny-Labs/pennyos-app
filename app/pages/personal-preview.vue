<script setup lang="ts">
import type { PersonalWorkspaceView } from '~/types/personal-workspace'

definePageMeta({ middleware: 'fixture-preview' })
useHead({ title: 'Personal workspace preview' })

const scenario = ref<PersonalWorkspaceView['status']>('ready')
const workspace = useTemplateRef('workspace')
const view = computed<PersonalWorkspaceView>(() => {
  const status = scenario.value
  return status === 'ready'
    ? { status, workspaceName: 'Sample private workspace' }
    : { status }
})

async function showWorkspace(status: 'ready' | 'signed-out') {
  scenario.value = status
  await nextTick()
  workspace.value?.focusHeading()
}
</script>

<template>
  <div>
    <aside class="preview-controls" aria-label="Preview controls">
      <div>
        <NuxtLink to="/preview">Component preview</NuxtLink>
        <p><strong>Sample data</strong> · Sign-in and sign-out are simulated.</p>
      </div>
      <div class="preview-scenario">
        <label for="workspace-scenario">Workspace state</label>
        <select id="workspace-scenario" v-model="scenario">
          <option value="ready">Signed in</option>
          <option value="checking">Checking access</option>
          <option value="signed-out">Signed out</option>
          <option value="expired">Session expired</option>
          <option value="denied">Access denied</option>
          <option value="unavailable">Connection problem</option>
        </select>
      </div>
    </aside>

    <PersonalWorkspace
      ref="workspace"
      :view="view"
      @sign-in="showWorkspace('ready')"
      @sign-out="showWorkspace('signed-out')"
      @retry="showWorkspace('ready')"
    />
  </div>
</template>

<style scoped>
.preview-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
  margin-bottom: 2rem;
  padding: 0.875rem 1rem;
  border: 1px solid #ddd;
  border-radius: 0.5rem;
  background: #f7f8fa;
}

.preview-controls p {
  margin: 0.25rem 0 0;
}

.preview-scenario {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.5rem;
}

.preview-scenario select {
  max-width: 100%;
}
</style>
