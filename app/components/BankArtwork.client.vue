<script lang="ts">
// One same-origin chunk for all marks keeps individual banks out of request logs.
const images = import.meta.glob<string>('../assets/banks/*.{svg,webp}', { eager: true, query: '?inline', import: 'default' })
</script>

<script setup lang="ts">
const props = defineProps<{ icon: string }>()
const svg = computed(() => images['../assets/banks/' + props.icon + '.svg'])
</script>

<template>
  <img
    :src="svg || images['../assets/banks/' + icon + '.webp']" alt="" width="32" height="32"
    :class="{ inset: svg && !['wells-fargo', 'american-express', 'charles-schwab', 'stripe'].includes(icon), dark: ['wise', 'klarna', 'commerzbank'].includes(icon) }"
  >
</template>

<style scoped>
img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; background: white; }
.inset { padding: 13%; }
.dark { background: #18202a; }
</style>
