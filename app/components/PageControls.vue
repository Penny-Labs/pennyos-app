<script setup lang="ts">
const props = defineProps<{ total: number, name: string }>()
const page = defineModel<number>('page', { required: true })
const size = defineModel<number>('size', { required: true })
const last = computed(() => Math.max(1, Math.ceil(props.total / size.value)))
watch(last, () => { page.value = Math.min(page.value, last.value) })
watch(size, () => { page.value = 1 })
</script>

<template>
  <nav v-if="total > 0" :aria-label="name + ' pages'" class="row">
    <small role="status">{{ (page - 1) * size + 1 }}–{{ Math.min(page * size, total) }} of {{ total }}</small>
    <div v-if="total > 25" class="actions">
      <label class="page-size">Rows
        <select v-model.number="size">
          <option v-for="n in [25, 50, 100]" :key="n" :value="n">{{ n }}</option>
        </select>
      </label>
      <template v-if="last > 1">
        <button class="link" :disabled="page === 1" @click="page = 1">First</button>
        <button class="secondary" :disabled="page === 1" @click="page--">Previous</button>
        <button class="secondary" :disabled="page === last" @click="page++">Next</button>
        <button class="link" :disabled="page === last" @click="page = last">Last</button>
      </template>
    </div>
  </nav>
</template>

<style scoped>
.page-size { white-space: nowrap; display: flex; gap: 8px; align-items: center; font-size: 13px; }
.penny .page-size select { width: auto; }
</style>
