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
  overview: 'Overview', accounts: 'Accounts', transactions: 'Transactions', activity: 'Activity', insights: 'Insights',
  credit: 'Credit score', forecast: 'Forecast', budgets: 'Budgets', categories: 'Categories & Tags',
  recurring: 'Recurring', goals: 'Savings goals', alerts: 'Alerts',
  portfolio: 'Portfolio', 'net-worth': 'Net worth', imports: 'Imports', rules: 'Transaction rules',
  settings: 'Settings', runtime: 'Runtime', help: 'Help',
}
const sections = [
  { title: 'Finance', links: ['accounts', 'transactions', 'activity', 'insights', 'net-worth', 'portfolio', 'credit'] },
  { title: 'Planning', links: ['recurring', 'budgets', 'goals', 'forecast', 'categories'] },
  { title: 'Manage', links: ['imports', 'rules'] },
]
const collapsed = ref<string[]>([])
function toggle(title: string) {
  collapsed.value = collapsed.value.includes(title) ? collapsed.value.filter(s => s !== title) : [...collapsed.value, title]
}
const page = computed(() => String(route.query.page || 'overview'))
const title = computed(() => page.value === 'overview' ? props.workspace.name : pages[page.value] ?? 'Page unavailable')

function closeMenu() {
  menu.value = false
  menuButton.value?.focus()
}

// Switching sections keeps the selected accounts and dates loaded.
const pageKey = computed(() => ['portfolio', 'net-worth'].includes(page.value)
  ? JSON.stringify({ ...route.query, section: undefined })
  : route.fullPath)
watch(pageKey, async () => {
  menu.value = false
  const section = sections.find(s => s.links.includes(page.value))
  if (section) collapsed.value = collapsed.value.filter(t => t !== section.title)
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
        <NuxtLink :to="bookLink(workspace.workspaceId, route.query, 'overview')" :aria-current="page === 'overview' ? 'page' : undefined">
          <WorkspaceIcon name="overview" />Overview
        </NuxtLink>
        <div v-for="section in sections" :key="section.title" class="nav-section">
          <button class="link nav-group" type="button" :aria-expanded="!collapsed.includes(section.title)" :aria-controls="'group-' + section.title" @click="toggle(section.title)">
            {{ section.title }} <span aria-hidden="true" />
          </button>
          <div v-show="!collapsed.includes(section.title)" :id="'group-' + section.title">
            <NuxtLink
              v-for="key in section.links" :key="key" :to="bookLink(workspace.workspaceId, route.query, key)"
              :aria-current="key === page ? 'page' : undefined" @click="menu = false">
              <WorkspaceIcon :name="key" />{{ pages[key] }}
            </NuxtLink>
          </div>
        </div>
        <NuxtLink
          v-for="key in ['alerts','settings','runtime','help']" :key="key" :to="bookLink(workspace.workspaceId, route.query, key)"
          :aria-current="key === page ? 'page' : undefined" @click="menu = false">
          <WorkspaceIcon :name="key" />{{ pages[key] }}
        </NuxtLink>
        <Button class="link sign-out" @click="$emit('logout', false)"><WorkspaceIcon name="signout" />Sign out</Button>
      </nav>
    </aside>
    <main id="main-content" tabindex="-1" class="canvas stack">
      <h1 ref="heading" tabindex="-1">{{ title }}</h1>
      <template v-if="page === 'settings'">
        <FeatureSettings :workspace="workspace" @changed="$emit('changed', $event)" @refresh="$emit('refresh', $event)" />
        <SecuritySettings @refresh="$emit('refresh')" @logout-all="$emit('logout', true)" />
      </template>
      <section v-else-if="page === 'runtime'" class="panel stack">
        <ApiConnection />
        <h2>Workspace</h2>
        <p>{{ workspace.name }} · Personal{{ workspace.features.household ? ' · Household' : '' }}{{ workspace.features.business ? ' · Business' : '' }}</p>
        <p class="muted">Balances come from dated account entries and statements. Use Imports to check the latest file for each account.</p>
        <WorkspaceLink :to="bookLink(workspace.workspaceId, route.query, 'imports')">Review imports</WorkspaceLink>
      </section>
      <HelpScreen v-else-if="page === 'help'" :workspace-id="workspace.workspaceId" />
      <FinanceRoot
        v-else-if="Object.hasOwn(pages, page)" :key="pageKey + workspace.features.business + workspace.features.household"
        :workspace="workspace" :page="page" @refresh="$emit('refresh', $event)" />
      <WorkspaceLink v-else :to="{ query: { workspace: workspace.workspaceId } }">Return to overview</WorkspaceLink>
    </main>
  </div>
</template>

<style scoped>
.penny aside nav a, .penny button.sign-out { gap: 12px; }
.penny button.link.nav-group { display: flex; width: 100%; align-items: center; justify-content: space-between; color: var(--muted); font-size: 12px; padding: 8px 12px; }
.nav-group span { border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg); width: 6px; height: 6px; }
.nav-group[aria-expanded=false] span { transform: rotate(-45deg); }
.nav-section + .nav-section, .nav-section:last-of-type { border-block-start: 1px solid var(--line); }
.nav-section:last-of-type { border-block-end: 1px solid var(--line); padding-bottom: 8px; }
@media (min-width: 1051px) {
  .penny aside { position: sticky; top: 0; height: 100dvh; overflow-y: auto; gap: 16px; padding-block: 22px; scrollbar-width: thin; }
}
@media (max-width: 1050px) {
  .penny aside nav.expanded { max-height: calc(100dvh - 100px); overflow-y: auto; }
  .nav-section > div { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,165px),1fr)); }
}
</style>
