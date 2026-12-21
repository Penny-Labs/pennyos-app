<script setup lang="ts">
import { useLink, type RouteLocationRaw } from 'vue-router'

// All financial pages share the same path. Only the workspace menu knows
// which query selects the current page, so a detail link never claims it.
const props = defineProps<{ to: RouteLocationRaw }>()
const { href, navigate } = useLink(props)
</script>

<template>
  <a :href="href" @click="navigate"><slot /></a>
</template>
