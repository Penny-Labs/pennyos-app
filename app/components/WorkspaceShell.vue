<script setup lang="ts">
import Button from 'primevue/button'
import type { Features, Workspace } from '~/utils/client'

const props = defineProps<{ workspace: Workspace, workspaces: Workspace[] }>()
defineEmits<{ select: [id: string], refresh: [error?: ApiError], changed: [features: Features], logout: [all: boolean] }>()
const route = useRoute()
const menu = ref(false)
const menuButton = ref<HTMLButtonElement>()
const heading = ref<HTMLElement>()
const pages: Record<string, string> = {
  overview: 'Overview', accounts: 'Accounts', transactions: 'Transactions', activity: 'Activity',
  budgets: 'Budgets', categories: 'Categories & Tags',
  portfolio: 'Portfolio', 'net-worth': 'Net worth', imports: 'Imports', rules: 'Transaction rules', settings: 'Settings',
}
const page = computed(() => String(route.query.page || 'overview'))
const title = computed(() => page.value === 'overview' ? props.workspace.name : pages[page.value] ?? 'Page unavailable')

function closeMenu() {
  menu.value = false
  menuButton.value?.focus()
}

watch(() => route.fullPath, async () => {
  menu.value = false
  await nextTick()
  heading.value?.focus()
})
</script>

<template>
  <div class="shell" @keydown.esc="menu && closeMenu()">
    <aside>
      <div class="brand"><img src="/pennyos-mark.png" width="30" height="30" alt="">PennyOS</div>
      <WorkspacePicker :workspace="workspace" :workspaces="workspaces" @select="$emit('select', $event)" @refresh="$emit('refresh', $event)" />
      <button ref="menuButton" class="menu secondary" :aria-expanded="menu" aria-controls="navigation" @click="menu = !menu">Menu</button>
      <nav id="navigation" aria-label="Workspace" :class="{ expanded: menu }">
        <NuxtLink
          v-for="(label, key) in pages" :key="key" :to="bookLink(workspace.workspaceId, route.query, key)"
          :aria-current="key === page ? 'page' : undefined" @click="menu = false">
          {{ label }}
        </NuxtLink>
        <Button class="link sign-out" label="Sign out" @click="$emit('logout', false)" />
      </nav>
    </aside>
    <main id="main-content" tabindex="-1" class="canvas stack">
      <h1 ref="heading" tabindex="-1">{{ title }}</h1>
      <template v-if="page === 'settings'">
        <FeatureSettings :workspace="workspace" @changed="$emit('changed', $event)" @refresh="$emit('refresh', $event)" />
        <SecuritySettings @refresh="$emit('refresh')" @logout-all="$emit('logout', true)" />
      </template>
      <FinanceRoot
        v-else-if="Object.hasOwn(pages, page)" :key="route.fullPath + workspace.features.business + workspace.features.household"
        :workspace="workspace" :page="page" @refresh="$emit('refresh', $event)" />
      <WorkspaceLink v-else :to="{ query: { workspace: workspace.workspaceId } }">Return to overview</WorkspaceLink>
    </main>
  </div>
</template>
