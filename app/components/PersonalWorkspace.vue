<script setup lang="ts">
import Button from 'primevue/button'
import type { PersonalWorkspaceView } from '~/types/personal-workspace'

const { view } = defineProps<{ view: PersonalWorkspaceView }>()
const emit = defineEmits<{
  signIn: []
  signOut: []
  retry: []
}>()

const headingId = useId()
const heading = useTemplateRef<HTMLHeadingElement>('heading')
const needsSignIn = computed(() => view.status === 'signed-out' || view.status === 'expired')

const messages: Record<Exclude<PersonalWorkspaceView['status'], 'ready'>, string> = {
  checking: 'Checking workspace access…',
  'signed-out': 'Sign in to open your Personal workspace.',
  expired: 'Your session expired. Sign in again to open your workspace.',
  denied: 'You don’t have access to this workspace.',
  unavailable: 'PennyOS couldn’t load your workspace. Try again in a moment.',
}

function focusHeading() {
  heading.value?.focus()
}

defineExpose({ focusHeading })
</script>

<template>
  <section :aria-labelledby="headingId">
    <header class="workspace-header">
      <div>
        <h1 :id="headingId" ref="heading" tabindex="-1">
          {{ needsSignIn ? 'Sign in' : 'Personal' }}
        </h1>
        <p v-if="view.status === 'ready'" class="workspace-name">
          {{ view.workspaceName }}
        </p>
      </div>
      <Button
        v-if="view.status === 'ready' || view.status === 'denied'"
        class="workspace-action"
        label="Sign out"
        @click="emit('signOut')"
      />
    </header>

    <p v-if="view.status !== 'ready'" role="status" class="workspace-message">
      {{ messages[view.status] }}
    </p>
    <Button
      v-if="needsSignIn"
      class="workspace-action workspace-action-primary"
      label="Sign in"
      @click="emit('signIn')"
    />
    <Button
      v-if="view.status === 'unavailable'"
      class="workspace-action"
      label="Try again"
      @click="emit('retry')"
    />
  </section>
</template>

<style scoped>
.workspace-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
}

.workspace-header > div {
  min-width: 0;
}

.workspace-header h1 {
  margin: 0;
}

.workspace-name {
  margin: 0.25rem 0 0;
  color: #4b5563;
  overflow-wrap: anywhere;
}

.workspace-message {
  margin-block: 0.75rem;
}

.workspace-action {
  padding: 0.375rem 0.875rem;
  border: 1px solid #a7adb5;
  border-radius: 0.375rem;
  background: #fff;
  color: #202020;
  cursor: pointer;
}

.workspace-action:hover {
  background: #f2f4f6;
}

.workspace-action-primary {
  border-color: #164e9d;
  background: #164e9d;
  color: #fff;
}

.workspace-action-primary:hover {
  background: #123e7b;
}
</style>
