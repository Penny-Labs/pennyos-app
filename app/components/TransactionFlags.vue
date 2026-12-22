<script setup lang="ts">
import type { Transaction } from '~/utils/activity'
const props = defineProps<{ transaction: Transaction }>()
const flags = computed(() => {
  const d = props.transaction.details
  const split = props.transaction.split
  const allocation = split?.needsReview ? 'Split needs review' : split && 'Split · ' + countLabel(split.parts.length, 'part')
  return [allocation, d.reviewed && 'Reviewed', transactionIgnored(props.transaction) && 'Ignored', d.pending && 'Pending', d.taxDeductible && 'Tax deductible',
    d.channel, ...transactionTags(props.transaction)].filter(Boolean).join(' · ')
})
</script>

<template>
  <small v-if="flags">{{ flags }}</small>
</template>
