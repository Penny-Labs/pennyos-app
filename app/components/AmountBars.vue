<script setup lang="ts">
const props = defineProps<{
  title: string
  items: Array<{ name: string, amount: bigint, count?: number, hint?: string }>
  currency?: string
  limit?: number
  interactive?: boolean
}>()
defineEmits<{ select: [name: string] }>()
const expanded = ref(false)
const visible = computed(() => expanded.value ? props.items : props.items.slice(0, props.limit ?? 6))
const peak = computed(() => props.items.reduce((top, item) => magnitude(item.amount) > top ? magnitude(item.amount) : top, 0n))
</script>

<template>
  <section class="panel stack amount-bars" :aria-label="title">
    <div class="row"><h2>{{ title }}</h2><slot /></div>
    <div v-for="item in visible" :key="item.name">
      <div class="row">
        <button v-if="interactive" type="button" class="link" @click="$emit('select', item.name)">{{ item.name || 'Uncategorized' }}</button>
        <span v-else>{{ item.name || 'Uncategorized' }}</span>
        <strong>{{ cash(fromCents(item.amount), currency) }}</strong>
      </div>
      <div class="track" aria-hidden="true"><span :style="{ width: ratio(magnitude(item.amount), peak) + '%' }" /></div>
      <small v-if="item.hint">{{ item.hint }}</small>
    </div>
    <button v-if="items.length > (limit ?? 6)" type="button" class="link" :aria-expanded="expanded" @click="expanded = !expanded">
      {{ expanded ? 'Show less' : 'Show all ' + items.length }}
    </button>
  </section>
</template>

<style scoped>
.amount-bars { gap: 12px; }
.penny .amount-bars .row button.link { min-height: 32px; padding: 0; text-align: left; }
.track { margin-top: 6px; height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; }
.track span { display: block; height: 100%; background: var(--green); }
</style>
