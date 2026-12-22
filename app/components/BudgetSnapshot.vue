<script setup lang="ts">
import type { ReportPeriod } from '~/utils/reports'

const { period, spent } = defineProps<{ period: ReportPeriod, spent: string }>()
const book = useBook()
const targets = shallowRef<{ id: string, name: string, target: string, through: string, remaining: bigint }[]>([])
onMounted(async () => {
  const plan = await book.planningChoices()
  if (!plan) return
  targets.value = plan.budgets.flatMap((b) => {
    const p = b.periods.find(p => p.from === period.from && p.through >= period.through)
    if (!p || b.currency !== period.currency) return []
    return [{ id: b.id, name: b.name, target: p.target, through: p.through, remaining: cents(p.target) - cents(spent) }]
  })
})
</script>

<template>
  <div v-for="item in targets" :key="item.id" class="entry">
    <div class="row">
      <WorkspaceLink :to="book.link('budgets', { budget: item.id, period: period.from })">{{ item.name }}</WorkspaceLink>
      <strong :class="{ error: item.remaining < 0n }">{{ cash(fromCents(magnitude(item.remaining)), period.currency) }} {{ item.remaining < 0n ? 'over target' : 'remaining' }}</strong>
    </div>
    <progress v-if="cents(item.target) > 0n" max="100" :value="Math.min(100, Math.max(0, ratio(cents(spent), cents(item.target))))" :aria-label="item.name + ' spending'" />
    <small>Budget through {{ item.through }} · {{ cash(item.target, period.currency) }} target</small>
  </div>
</template>

<style scoped>
progress { accent-color: var(--green); width: 100%; height: 9px; }
</style>
