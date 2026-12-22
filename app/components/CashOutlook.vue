<script setup lang="ts">
import type { AlertState } from '~/utils/alerts'
import type { Overview } from '~/utils/reports'
import type { RecurringSeries, Schedule, Due } from '~/utils/schedule'

const { report } = defineProps<{ report: Overview }>()
const book = useBook()
const today = todayUTC()
const current = report.period.through === today
const accounts = report.composition.map(line => line.account)
const selected = accounts.filter(a => a.included && ['bank', 'card'].includes(a.kind) && a.currency === 'USD')
const valued = selected.filter(a => a.balance !== null)
const total = (kind: string) => valued.reduce((sum, a) => sum + (a.kind === kind ? cents(a.balance!) : 0n), 0n)
function subtotal(kind: string) {
  const accounts = selected.filter(a => a.kind === kind)
  if (!accounts.length) return 'None selected'
  return accounts.some(a => a.balance !== null) ? cash(fromCents(total(kind))) : 'Unknown'
}
const bank = total('bank')
const cards = total('card')
const incomplete = selected.length !== valued.length
const dates = new Set(valued.map(a => a.effective))
const all = report.period.accountIds.length === book.accounts.value.length
const items = shallowRef<Due[]>([])
const flags = ref<string[]>([])
const loading = ref(false)
const failed = ref(false)
const until = addDays(today, 13)

async function load() {
  loading.value = true
  failed.value = false
  try {
    const data = await book.request<Schedule>('schedule')
    const active = data.items.filter(i => i.status === 'active' && (i.accountId ? report.period.accountIds.includes(i.accountId) : all))
    const patterns = active.some(item => item.accountId) ? await book.request<RecurringSeries[]>('recurring', undefined, undefined, { tracked: 'true', suggestions: 'false' }) : []
    items.value = upcoming(effectiveSchedule(active, patterns), today, until)
    const warnings = balanceWarnings(valued, data.thresholds)
    if (warnings.length) {
      const state = await book.request<AlertState>('alert-state')
      const keys = await Promise.all(warnings.map(a => alertKey(balanceEvent(a, data.thresholds))))
      flags.value = warnings.filter((_, i) => !alertHidden(state, keys[i]!, today)).map(accountLabel)
    }
    else flags.value = []
  }
  catch { failed.value = true }
  finally { loading.value = false }
}

onMounted(() => { if (current) void load() })
</script>

<template>
  <div v-if="selected.length || current" :class="{ columns: selected.length && current }">
    <section v-if="selected.length" class="panel stack" :class="{ historical: !current }" aria-label="Net cash">
      <div class="row">
        <h2>{{ incomplete ? 'Known net cash' : 'Net cash' }}</h2>
        <WorkspaceLink :to="book.link('accounts')">Manage balances</WorkspaceLink>
      </div>
      <strong class="amount">{{ valued.length ? cash(fromCents(bank - cards)) : 'Unknown' }}</strong>
      <small>{{ valued.length }} of {{ selected.length }} selected USD bank and card balances known{{ dates.size > 1 ? ' · Mixed dates' : '' }}{{ valued.some(a => a.stale) ? ' · Includes stale balances' : '' }}</small>
      <div class="row entry"><span>Bank balances</span><strong>{{ subtotal('bank') }}</strong></div>
      <div class="row"><span>Less credit cards</span><strong>{{ subtotal('card') }}</strong></div>
      <WorkspaceLink v-if="flags.length" :to="book.link('alerts')">Review balance alerts · {{ flags.join(', ') }}</WorkspaceLink>
    </section>
    <section v-if="current" class="panel stack" aria-label="Upcoming payments">
      <div class="row">
        <h2>Next 14 days</h2>
        <WorkspaceLink :to="book.link('recurring')">All recurring</WorkspaceLink>
      </div>
      <p v-if="loading" role="status">Checking scheduled payments…</p>
      <div v-else-if="failed" class="row">
        <p role="alert" class="error">Could not check payments and balance alerts.</p>
        <button class="link" @click="load">Retry</button>
      </div>
      <p v-else-if="!items.length">No payments or deposits scheduled through {{ until }}{{ all ? '' : ' for the selected accounts' }}.</p>
      <div v-for="{ date, item } in items.slice(0, 4)" :key="item.id + date" class="row entry">
        <div>
          <WorkspaceLink :to="book.link('recurring', { item: item.id })">{{ item.name }}</WorkspaceLink>
          <small>{{ date === today ? 'Today' : date }} · {{ recurringKinds[item.kind] }}</small>
        </div>
        <strong :class="{ positive: item.kind === 'income' }">{{ item.kind === 'income' ? '+' : '−' }}{{ cash(item.amount, item.currency) }}</strong>
      </div>
      <small v-if="items.length > 4">Showing the next 4 of {{ items.length }} scheduled entries.</small>
      <div class="row">
        <WorkspaceLink :to="book.link('alerts')">Check alerts</WorkspaceLink>
        <WorkspaceLink :to="book.link('recurring', { tab: 'calendar' })">View calendar</WorkspaceLink>
      </div>
    </section>
  </div>
</template>

<style scoped>
.amount { font-size: clamp(22px, 3vw, 30px); letter-spacing: -.03em; }
@media (min-width: 990px) {
  .penny .historical { display: grid; grid-template-columns: minmax(0,1.5fr) repeat(2,minmax(0,1fr)); gap: 6px 20px; align-items: center; }
  .historical .row:first-child { grid-column: 1 / -1; }
  .historical small { grid-column: 1 / -1; grid-row: 3; }
  .historical .row:not(:first-child) { display: grid; gap: 2px; padding: 0 0 0 20px; border-top: 0; border-left: 1px solid var(--line); font-size: 18px; }
  .historical .row:not(:first-child) span { color: var(--muted); font-size: 13px; }
}
</style>
