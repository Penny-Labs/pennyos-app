<script setup lang="ts">
const props = defineProps<{ name: string }>()
const icon = computed(() => institutionIcon(props.name))
const initials = computed(() => institutionInitials(props.name))
</script>

<template>
  <span class="bank-icon" aria-hidden="true" :data-icon="icon" :data-initials="initials || undefined">
    <LazyBankArtwork v-if="icon" :icon="icon" />
    <WorkspaceIcon v-else-if="!initials" name="accounts" />
  </span>
</template>

<style scoped>
.bank-icon {
  --size: var(--bank-size, 32px);
  position: relative;
  display: inline-grid;
  place-items: center;
  flex: none;
  width: var(--size);
  height: var(--size);
  border-radius: 25%;
  overflow: hidden;
  background: #30384d;
  color: #d3deff;
  font-size: calc(var(--size) * .39);
  font-weight: 650;
  line-height: 1;
}
.bank-icon[data-initials]::before { content: attr(data-initials); }
</style>
