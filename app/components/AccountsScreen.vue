<script setup lang="ts">
import type { BalanceSheet } from '~/utils/reports'
import type { ImportJob } from '~/utils/activity'

const book = useBook()
const data = shallowRef<BalanceSheet>()
const history = shallowRef<ImportJob[]>([])
const group = ref(false)
const debt = ref(false)
const error = ref('')
const busy = ref(false)
const metrics = computed(() => {
  if (!data.value) return []
  const { composition, netWorth, deductions } = data.value
  const bank = composition.filter(c => c.treatment === 'asset' && c.account.kind === 'bank')
  const known = bank.filter(c => c.contribution !== null)
  const cashTotal = known.reduce((sum, c) => sum + cents(c.contribution!), 0n)
  return [
    { label: 'Accounts', value: String(composition.length), hint: countLabel(composition.filter(c => c.account.stale).length, 'stale balance') },
    { label: 'Cash', value: known.length ? cash(fromCents(cashTotal)) : '—', hint: known.length + ' of ' + bank.length + ' bank balances' },
    { label: 'Debt deducted', value: deductions.expected ? measureLabel(deductions) : '—', hint: deductions.known + ' of ' + deductions.expected + ' valued' },
    { label: 'Net account value', value: measureLabel(netWorth), hint: netWorth.value === null ? 'Partial or missing USD values' : 'USD · ' + measureDate(netWorth) },
  ]
})

const groups = computed(() => {
  const totals = new Map<string, bigint>()
  for (const line of data.value?.composition ?? []) {
    if (line.treatment !== (debt.value ? 'debt' : 'asset') || line.contribution === null) continue
    const key = kinds[line.account.kind]
    totals.set(key, (totals.get(key) ?? 0n) + cents(line.contribution))
  }
  return Array.from(totals, ([name, amount]) => ({ name, amount })).sort((a, b) => Number(magnitude(b.amount) - magnitude(a.amount)))
})
const has = (kind: string) => data.value?.composition.some(c => c.treatment === kind && c.contribution !== null)
async function load() {
  busy.value = true
  error.value = ''
  try {
    const [summary, jobs] = await Promise.all([
      book.request<BalanceSheet>('balance-sheet'),
      book.request<ImportJob[]>('imports', undefined, undefined, { limit: '5' }),
    ])
    book.accounts.value = summary.composition.map(c => c.account)
    data.value = summary
    debt.value = !has('asset')
    history.value = jobs
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}
onMounted(() => { if (book.accounts.value.length) void load() })
</script>

<template>
  <template v-if="book.accounts.value.length">
    <div class="row">
      <div class="actions switch-view">
        <button class="secondary" :aria-pressed="!group" @click="group = false">All accounts</button>
        <button v-if="data" class="secondary" :aria-pressed="group" @click="group = true">By type</button>
      </div>
      <button class="secondary" :disabled="busy" @click="load">Refresh accounts</button>
    </div>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <MetricRow v-else-if="metrics.length" :items="metrics" />
  </template>
  <BalanceGroups v-if="group && data" :composition="data.composition" expanded />
  <AccountList v-else />
  <AccountArchive />
  <div v-if="groups.length || history.length" :class="{ 'columns panels': groups.length && history.length }">
    <AmountBars v-if="groups.length" :items="groups" :title="debt ? 'Debt by type' : 'Asset distribution'">
      <button v-if="has('debt') && has('asset')" class="link" @click="debt = !debt">{{ debt ? 'Show assets' : 'Show debt' }}</button>
    </AmountBars>
    <section v-if="history.length" class="panel stack">
      <div class="row"><h2>Recent imports</h2><WorkspaceLink :to="book.link('imports')">Manage imports</WorkspaceLink></div>
      <div v-for="job in history" :key="job.id" class="row entry">
        <AccountIdentity :account="book.byId.value.get(job.accountId)">
          <WorkspaceLink :to="book.link('imports', { job: job.id })">
            {{ book.accountName(job.accountId) }} · {{ job.status === 'invalid' ? 'Needs correction' : job.status }}
          </WorkspaceLink>
        </AccountIdentity>
        <small>{{ new Date(job.createdAt).toLocaleDateString() }} · {{ countLabel(job.counts.total, 'row') }}</small>
      </div>
    </section>
  </div>
</template>
