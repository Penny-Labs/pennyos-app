<script setup lang="ts">
import Button from 'primevue/button'

defineProps<{ codes: string[] }>()
defineEmits<{ done: [] }>()
</script>

<template>
  <div class="stack">
    <p>Save all eight codes somewhere private. Each code works once with your password. You won’t see them again.</p>
    <ul class="recovery">
      <li v-for="code in codes" :key="code"><code>{{ code }}</code></li>
    </ul>
    <Button label="I saved my codes" @click="$emit('done')" />
  </div>
</template>
