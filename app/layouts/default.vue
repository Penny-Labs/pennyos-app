<script setup lang="ts">
const { public: settings } = useRuntimeConfig()
</script>

<template>
  <div>
    <a class="skip-link" href="#main-content">Skip to content</a>
    <header class="site-header">
      <div class="site-width header-content">
        <span class="wordmark">PennyOS</span>
        <nav aria-label="Main navigation">
          <NuxtLink to="/" exact-active-class="current">Personal</NuxtLink>
          <NuxtLink v-if="settings.fixturesEnabled === true" to="/preview" exact-active-class="current">
            Component preview
          </NuxtLink>
        </nav>
      </div>
    </header>
    <main id="main-content" class="site-width page" tabindex="-1">
      <slot />
    </main>
  </div>
</template>
