<script setup lang="ts">
const props = defineProps<{ mix: ReturnType<typeof balanceMix> }>()
const secondary = ref(false)
const current = computed(() => (secondary.value && props.mix[1]) || props.mix[0]!)
const debt = computed(() => current.value.treatment === 'debt')
</script>

<template>
  <DistributionRing
    :items="current.items" :title="debt ? 'Debt by type' : 'Asset distribution'"
    :caption="debt ? 'Known debt' : 'Known assets'"
  >
    <button v-if="mix.length > 1" type="button" class="link" @click="secondary = !secondary">
      {{ debt ? 'Show assets' : 'Show debt' }}
    </button>
    <small v-if="current.missing">{{ countLabel(current.missing, 'missing USD balance') }}</small>
  </DistributionRing>
</template>
