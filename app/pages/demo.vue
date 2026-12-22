<script setup lang="ts">
import '~/assets/workspace.css'

definePageMeta({ layout: false })
useHead({ title: 'Demo', meta: [{ name: 'robots', content: 'noindex' }, { name: 'referrer', content: 'no-referrer' }] })
</script>

<template>
  <div class="penny">
    <DemoWorkspace>
      <template #fallback><main class="gate"><p role="status">Opening demo…</p></main></template>
    </DemoWorkspace>
  </div>
</template>
