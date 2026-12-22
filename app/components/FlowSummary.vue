<script setup lang="ts">
import Button from 'primevue/button'
import type { CashFlowInterval, FlowTotals } from '~/utils/reports'

const props = defineProps<{ totals: FlowTotals, history?: CashFlowInterval[] }>()
defineEmits<{ show: [group: string] }>()
const book = useBook()
const warning = computed(() => activityWarnings(props.totals))
const classified = computed(() => props.totals.incomeCount + props.totals.spendingCount)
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
    <CashTimeline
      v-if="classified && history && history.length > 1" :history="history" :totals="totals"
      @show="$emit('show', $event)" @range="(from, through) => book.go('activity', { from, through, group: 'net' })"
    />
    <template v-else-if="classified">
      <div v-for="key in keys" :key="key">
        <div class="row">
          <Button v-if="key === 'income' ? totals.incomeCount : totals.spendingCount" class="link" :label="treatments[key]" @click="$emit('show', key)" />
          <span v-else class="muted">{{ treatments[key] }}</span>
          <strong>{{ cash(totals[key]) }}</strong>
        </div>
        <div v-if="totals[key] !== '0.00'" class="bar" aria-hidden="true">
          <div :class="key" :style="{ width: Math.abs(Number(totals[key])) / scale * 100 + '%' }" />
        </div>
        <small v-if="key === 'spending' && totals[key].startsWith('-')">Refunds exceeded spending</small>
      </div>
      <div class="row entry">
        <Button class="link" label="Net income after spending" @click="$emit('show', 'net')" />
        <strong :class="{ positive: isPositive(totals.net) }">{{ signedCash(totals.net) }}</strong>
      </div>
    </template>
    <p v-else-if="totals.records">No transactions count toward income or spending yet.</p>
    <small v-if="totals.records">{{ countLabel(totals.records, 'included record') }} · Latest activity <time :datetime="totals.latest">{{ totals.latest }}</time></small>
    <p v-else>No included USD activity in this period. <WorkspaceLink :to="book.link('imports')">Import a statement</WorkspaceLink></p>
    <div v-if="warning" class="notice">
      <p>Partial coverage · {{ warning }}</p>
      <div v-if="totals.uncertain || totals.unmatched" class="actions">
        <Button v-if="totals.uncertain" class="link" label="Review classifications" @click="$emit('show', 'uncertain')" />
        <Button v-if="totals.unmatched" class="link" label="Review unmatched movements" @click="$emit('show', 'unmatched')" />
      </div>
    </div>
    <small v-if="totals.records && !history">Based on recorded activity. Transfers and investment sales stay separate.</small>
    <slot />
  </section>
</template>

<style scoped>
.penny .flow { gap: var(--gap); }
.bar { height: 9px; border-radius: 4px; overflow: hidden; background: var(--line); }
.bar div { height: 100%; }
time { white-space: nowrap; }
.income { background: var(--green); }
.spending { background: v-bind(expenseColor); }
</style>
