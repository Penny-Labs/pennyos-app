<script setup lang="ts">
import type { CompositionLine } from '~/utils/reports'
import type { Kind } from '~/utils/finance'
const props = defineProps<{ composition: CompositionLine[], expanded?: boolean }>()
const book = useBook()
const groups = computed(() => {
  const list = new Map<Kind, { type: Kind, amount: bigint, known: number, items: CompositionLine[] }>()
  for (const line of props.composition) {
    const type = line.account.kind
    const group = list.get(type) ?? { type, amount: 0n, known: 0, items: [] as CompositionLine[] }
    if (line.contribution !== null) {
      group.known++
      group.amount += cents(line.contribution)
    }
    group.items.push(line)
    list.set(type, group)
  }
  return [...list.values()].sort((a, b) => Number(b.amount - a.amount))
})
</script>

<template>
  <section class="panel stack" aria-label="Breakdown by type">
    <h2>Breakdown by type</h2>
    <p class="muted">Signed contributions to net worth · USD</p>
    <details v-for="group in groups" :key="group.type" :open="expanded">
      <summary>
        <span>{{ kinds[group.type] }} ({{ group.items.length }})</span>
        <strong>{{ group.known ? cash(fromCents(group.amount)) : '—' }}</strong>
        <small v-if="group.known !== group.items.length">{{ group.known }} contributing</small>
      </summary>
      <div v-for="line in group.items" :key="line.account.id" class="row entry">
        <AccountIdentity :account="line.account">
          <WorkspaceLink :to="book.link('accounts', { record: line.account.id })">{{ accountLabel(line.account) }}</WorkspaceLink>
          <small>{{ line.account.effective || 'No balance' }}{{ line.account.stale ? ' · Stale' : '' }}</small>
        </AccountIdentity>
        <span class="number">
          {{ line.contribution === null ? '—' : cash(line.contribution) }}
          <small v-if="line.contribution === null">{{ ({ excluded: 'Excluded', embedded: 'Included in equity', unsupported_fx: 'No FX conversion', underlying_business: 'Underlying accounts counted', asset: 'Unknown', debt: 'Unknown' })[line.treatment] }}</small>
        </span>
      </div>
    </details>
  </section>
</template>

<style scoped>
details + details { border-top: 1px solid var(--line); }
summary strong { color: var(--text); float: right; margin-left: 8px; max-width: 55%; }
</style>
