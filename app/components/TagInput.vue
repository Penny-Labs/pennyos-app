<script setup lang="ts">
const tags = defineModel<string>({ required: true })
const suggestions = ref<string[]>([])
const book = useBook()
const chosen = computed(() => new Set(tags.value.split(',').map(t => t.trim()).filter(Boolean)))
onMounted(async () => { suggestions.value = (await book.planningChoices())?.tags ?? [] })

function toggle(name: string) {
  const next = new Set(chosen.value)
  if (next.has(name)) next.delete(name)
  else next.add(name)
  tags.value = [...next].join(', ')
}
</script>

<template>
  <label>Tags<input v-model="tags" placeholder="Separate with commas"></label>
  <div v-if="suggestions.length" class="actions switch-view">
    <button v-for="name in suggestions" :key="name" type="button" class="secondary" :aria-pressed="chosen.has(name)" @click="toggle(name)">{{ name }}</button>
  </div>
</template>
