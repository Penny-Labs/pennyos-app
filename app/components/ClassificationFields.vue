<script setup lang="ts">
import type { Classification } from '~/utils/activity'
const value = defineModel<Classification>({ required: true })
</script>

<template>
  <label>Classification
    <select v-model="value.kind">
      <option v-for="(title, key) in actions" :key="key" :value="key">{{ title }}</option>
    </select>
  </label>
  <label>Category<input v-model.trim="value.category" maxlength="80"></label>
  <label>Matching reference
    <input v-model.trim="value.reference" maxlength="120">
    <small>Use the same short reference on both sides of a transfer or payment.</small>
  </label>
</template>
