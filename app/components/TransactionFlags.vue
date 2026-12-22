<script setup lang="ts">
import type { Transaction } from '~/utils/activity'
const props = defineProps<{ transaction: Transaction }>()
const flags = computed(() => {
  const d = props.transaction.details
  return [d.ignored && 'Ignored', d.pending && 'Pending', d.taxDeductible && 'Tax deductible',
    d.channel, ...transactionTags(props.transaction)].filter(Boolean).join(' · ')
})
</script>

<template>
  <small v-if="flags">{{ flags }}</small>
</template>
