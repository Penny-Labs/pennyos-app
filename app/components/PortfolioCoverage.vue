<script setup lang="ts">
import type { RecordedHoldings } from '~/utils/portfolio'

defineProps<{ recorded: RecordedHoldings }>()
const book = useBook()
</script>

<template>
  <div class="stack">
    <small v-if="recorded.dates.length">
      {{ countLabel(recorded.accounts.length, 'included USD investment account') }} ·
      {{ recorded.dates.length === 1 ? 'Statement date ' + recorded.dates[0] : 'Statement dates vary from ' + recorded.dates[0] + ' to ' + recorded.dates.at(-1) }}
    </small>
    <div v-if="recorded.missing.length || recorded.unknown" class="notice stack">
      <p>Weights need a statement for each account and a value for every position.</p>
      <div v-if="recorded.missing.length" class="actions">
        <span>Missing statements</span>
        <WorkspaceLink v-for="a in recorded.missing" :key="a.id" :to="book.link('accounts', { record: a.id })">{{ accountLabel(a) }}</WorkspaceLink>
      </div>
      <small v-if="recorded.unknown">{{ countLabel(recorded.unknown, 'position') }} with an unknown value.</small>
    </div>
    <p v-else-if="!recorded.weights.size">Record at least one position with a positive value to compare weights.</p>
  </div>
</template>
