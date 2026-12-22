<script setup lang="ts">
const props = defineProps<{ name: string, deferLookup?: boolean }>()
const book = useBook()
const { directory, load } = useInstitutionDirectory()
const icon = computed(() => institutionIcon(props.name, directory.value?.keys))
const initials = computed(() => institutionInitials(props.name))
const loaded = ref(false)
const failed = ref(false)
const src = computed(() => icon.value && !props.deferLookup
  ? '/api/v1/workspaces/' + book.workspace.workspaceId + '/finance/institutions/' + icon.value + '/icon'
  : undefined)

watchEffect(() => {
  if (!props.deferLookup && props.name && !icon.value) load()
})
watch(src, () => {
  loaded.value = false
  failed.value = false
})
</script>

<template>
  <span class="bank-icon" aria-hidden="true" :data-icon="icon" :data-initials="initials || undefined">
    <img
      v-if="src && !failed" :key="src" :src="src" alt="" width="32" height="32" :class="{ loaded }"
      loading="lazy" decoding="async" referrerpolicy="no-referrer" @load="loaded = true" @error="failed = true"
    >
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
.bank-icon img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; background: white; visibility: hidden; }
.bank-icon img.loaded { visibility: visible; }
</style>
