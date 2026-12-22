<script setup lang="ts">
defineProps<{ selected?: number }>()
defineEmits<{ download: [format: 'csv' | 'json'] }>()
</script>

<template>
  <div class="export-formats" role="group" :aria-label="selected ? 'Export selected transactions' : 'Export filtered transactions'">
    <span>Export{{ selected ? ' selected (' + selected + ')' : '' }}</span>
    <button
      class="secondary" type="button" :aria-label="selected ? 'Export selected (' + selected + ') as CSV' : 'Export CSV'"
      @click="$emit('download', 'csv')">CSV</button>
    <button
      class="secondary" type="button" :aria-label="selected ? 'Export selected (' + selected + ') as JSON' : 'Export JSON'"
      @click="$emit('download', 'json')">JSON</button>
  </div>
</template>

<style scoped>
.export-formats { display: flex; gap: 4px; align-items: center; min-width: 0; }
.export-formats span { margin-right: 4px; font-size: 14px; }
.penny .export-formats button { padding-inline: 11px; }
</style>
