<script setup lang="ts">
import type { Classification } from '~/utils/activity'
defineProps<{ accountId: string, saleOnly?: boolean }>()
const value = defineModel<Classification>({ required: true })
</script>

<template>
  <p v-if="saleOnly">Sale proceeds · This transaction includes a cost basis.</p>
  <label v-else>Classification
    <select v-model="value.kind">
      <option v-for="(title, key) in actions" :key="key" :value="key">{{ title }}</option>
    </select>
  </label>
  <CategoryInput v-model="value.category" :account-id="accountId" />
  <small v-if="value.kind === 'unclassified' && value.category">Choose a classification to include this category in income or spending.</small>
  <details :open="!!value.reference || ['transfer', 'card_payment', 'loan_payment', 'deposit', 'withdrawal', 'owner_contribution', 'owner_withdrawal'].includes(value.kind)">
    <summary>Matching reference</summary>
    <label>Reference
      <input v-model.trim="value.reference" maxlength="120">
      <small>Use the same short reference on both sides of a transfer or payment.</small>
    </label>
  </details>
</template>
