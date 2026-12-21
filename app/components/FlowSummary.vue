<script setup lang="ts">
import Button from 'primevue/button'
import type { FlowTotals } from '~/utils/reports'

const props = defineProps<{ totals: FlowTotals }>()
defineEmits<{ show: [group: string] }>()
const book = useBook()
const warning = computed(() => activityWarnings(props.totals))
const keys = ['income', 'spending'] as const
// Only relative bar widths use floating-point numbers. All amounts come from the API.
const scale = computed(() => Math.max(...keys.map(key => Math.abs(Number(props.totals[key]))), 1))
</script>

<template>
  <section class="panel stack flow" aria-labelledby="flow-title">
    <div class="row">
      <h2 id="flow-title">Income and spending</h2>
      <span class="muted">USD</span>
    </div>
    <template v-if="totals.records">
      <div v-for="key in keys" :key="key">
        <div class="row">
          <Button class="link" :label="treatments[key]" @click="$emit('show', key)" />
          <strong>{{ cash(totals[key]) }}</strong>
        </div>
        <div class="bar" aria-hidden="true">
          <div :class="key" :style="{ width: Math.abs(Number(totals[key])) / scale * 100 + '%' }" />
        </div>
        <small v-if="key === 'spending' && totals[key].startsWith('-')">Refunds exceeded spending</small>
      </div>
      <div class="row entry">
        <Button class="link" label="Net income after spending" @click="$emit('show', 'net')" />
        <strong :class="{ positive: isPositive(totals.net) }">{{ signedCash(totals.net) }}</strong>
      </div>
      <small>{{ countLabel(totals.records, 'included record') }} · Latest activity {{ totals.latest }}</small>
    </template>
    <p v-else>No included USD activity in this period. <WorkspaceLink :to="book.link('imports')">Import a statement</WorkspaceLink></p>
    <p v-if="warning" class="notice">Partial coverage · {{ warning }}</p>
    <small>Based on recorded activity. Transfers and investment sales stay separate.</small>
  </section>
</template>

<style scoped>
.penny .flow { gap: var(--gap); }
.bar { height: 9px; border-radius: 4px; overflow: hidden; background: var(--line); }
.bar div { height: 100%; }
.income { background: var(--green); }
.spending { background: var(--focus); }
</style>
