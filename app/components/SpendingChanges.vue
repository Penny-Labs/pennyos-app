<script setup lang="ts">
import type { ReportPeriod } from '~/utils/reports'

const props = defineProps<{
  rows: ReturnType<typeof comparisons>
  current: ReportPeriod
  previous: ReportPeriod
  excludeBills: boolean
}>()
const book = useBook()
const expanded = ref(false)
const visible = computed(() => expanded.value ? props.rows : props.rows.slice(0, 6))
const fmt = (n: bigint) => cash(fromCents(n), props.current.currency)
const periods = computed(() => [
  { label: 'Previous', period: props.previous, value: 'before', count: 'priorCount' },
  { label: 'Selected', period: props.current, value: 'amount', count: 'count' },
] as const)

// Give both periods one zero line. A net refund extends to its left.
const scale = computed(() => {
  let low = 0n
  let high = 0n
  for (const row of props.rows) {
    for (const n of [row.before, row.amount]) {
      if (n < low) low = n
      if (n > high) high = n
    }
  }
  return { low, span: high - low }
})
function bar(value: bigint) {
  const { low, span } = scale.value
  return {
    marginLeft: ratio((value < 0n ? value : 0n) - low, span) + '%',
    width: ratio(magnitude(value), span) + '%',
    minWidth: value ? '1px' : undefined,
  }
}
function transactions(period: ReportPeriod, category: string) {
  return book.link('transactions', {
    from: period.from, through: period.through, currency: period.currency, category,
    status: 'spending', excludeBills: props.excludeBills ? '1' : undefined,
  })
}
watch(() => props.rows, () => { expanded.value = false })
</script>

<template>
  <section class="panel stack changes">
    <div class="row">
      <h2>Spending changes</h2>
      <small>Largest changes first · {{ current.currency }}</small>
    </div>
    <div class="actions key">
      <small v-for="p in periods" :key="p.value" :class="p.value">
        {{ p.label }} · {{ p.period.from }} – {{ p.period.through }}
      </small>
    </div>
    <table aria-label="Spending changes">
      <thead>
        <tr>
          <th scope="col">Category</th>
          <th v-for="p in periods" :key="p.value" scope="col" class="number">{{ p.label }}</th>
          <th scope="col" class="number">Change</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in visible" :key="row.name">
          <th scope="row">
            <div class="category">
              {{ row.name || 'Uncategorized' }}
              <div v-if="scale.span" class="bars" aria-hidden="true">
                <i v-if="scale.low < 0n" :style="{ left: ratio(-scale.low, scale.span) + '%' }" />
                <span v-for="p in periods" :key="p.value" :class="p.value" :style="bar(row[p.value])" />
              </div>
            </div>
          </th>
          <td v-for="p in periods" :key="p.value" class="number">
            <small aria-hidden="true">{{ p.label }}</small>
            <WorkspaceLink v-if="row[p.count]" :to="transactions(p.period, row.name)">
              {{ fmt(row[p.value]) }}<span class="sr-only"> · {{ p.label }} {{ row.name || 'Uncategorized' }} transactions</span>
            </WorkspaceLink>
            <span v-else class="muted">{{ fmt(0n) }}</span>
          </td>
          <td class="number" :class="{ positive: row.change < 0n }">
            <small aria-hidden="true">Change</small>
            {{ row.change > 0n ? '+' : '' }}{{ fmt(row.change) }}
          </td>
        </tr>
      </tbody>
    </table>
    <button v-if="rows.length > 6" type="button" class="link more" :aria-expanded="expanded" @click="expanded = !expanded">
      {{ expanded ? 'Show less' : 'Show all ' + rows.length + ' categories' }}
    </button>
    <small>
      Select an amount to see its transactions. A category without activity in one period counts as zero.
      <template v-if="scale.low < 0n">Net refunds extend to the left of zero.</template>
    </small>
  </section>
</template>

<style scoped>
.changes { container-type: inline-size; }
.key { gap: 6px 24px; }
.key small::before { content: ''; display: inline-block; width: 17px; height: 6px; margin-right: 7px; background: var(--series); vertical-align: middle; }
.before { --series: #aaaec0; }
.amount { --series: var(--focus); }
th:first-child { width: 52%; }
.changes tbody th { color: var(--text); font-size: inherit; font-weight: 500; border-top: 1px solid var(--line); }
.changes :is(th,td) { vertical-align: middle; }
.category { display: grid; align-items: center; grid-template-columns: minmax(85px, 1fr) 2fr; gap: 12px; padding-right: 12px; }
.bars { display: grid; gap: 4px; position: relative; }
.bars span { height: 7px; background-color: var(--series); border-radius: 2px; }
.bars i { position: absolute; inset-block: -4px; border-left: 1px solid var(--outline); }
.more { align-self: center; }
.number small { display: none; }
@container (max-width: 680px) {
  th:first-child { width: 34%; }
  .category { grid-template-columns: 1fr; gap: 6px; padding-right: 4px; }
  .bars { gap: 3px; }
  .bars span { height: 5px; }
  .changes table, .changes th { font-size: 13px; }
  .changes :is(th,td) { padding-inline: 3px; }
}
@container (max-width: 445px) {
  thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  tbody tr { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 8px; padding-block: 14px; border-top: 1px solid var(--line); }
  .changes tbody th { width: auto; grid-column: 1 / -1; }
  .changes tbody :is(th,td) { padding: 0; border: 0; }
  .category { grid-template-columns: minmax(0,1fr) minmax(0,1.65fr); }
  .number small { display: block; }
  .changes td:nth-child(2) { text-align: left; }
  .changes td:nth-child(3) { text-align: center; }
  .changes a { display: inline-block; padding-block: 4px; }
  .changes td:last-child small { margin-bottom: 4px; }
}
</style>
