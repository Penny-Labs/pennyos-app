<script setup lang="ts">
const props = defineProps<{ accountId: string }>()
const book = useBook()
const category = defineModel<string>({ required: true })
const id = useId()
const custom = shallowRef<string[]>([])
onMounted(async () => { custom.value = (await book.planningChoices())?.categories.map(c => c.name) ?? [] })
const familiar = shallowRef<string[]>([])
const suggestions = computed(() => [...new Set([...custom.value, ...familiar.value, ...commonCategories])])

watch(() => props.accountId, async (id, _, onCleanup) => {
  familiar.value = []
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  try {
    familiar.value = await book.request<string[]>('accounts/' + id + '/categories', undefined, undefined, {}, controller.signal)
  }
  catch {
    // Suggestions are optional. Keep free typing and the built-in list available.
  }
}, { immediate: true })
</script>

<template>
  <label>Category
    <input v-model.trim="category" :list="id" maxlength="80" placeholder="Choose or type a category">
    <datalist :id="id">
      <option v-for="label in suggestions" :key="label" :value="label" />
    </datalist>
  </label>
</template>
