<script setup lang="ts">
import type { ReportPeriod } from '~/utils/reports'

type Payout = {
  accountId: string, month: string, kind: 'dividend' | 'interest' | 'distribution', amount: string, count: number
}
const props = defineProps<{ period: ReportPeriod }>()
const book = useBook()
const selection = useRoute().query.accounts
const data = shallowRef<Payout[]>()
const error = ref('')
const request = new AbortController()
const page = ref(1)
const size = ref(25)
const shown = computed(() => data.value?.slice((page.value - 1) * size.value, page.value * size.value))
const name = (p: Payout) => book.byId.value.get(p.accountId)?.name || 'Account unavailable'

const summary = computed(() => {
  const totals = { dividend: 0n, interest: 0n, distribution: 0n }
  const months = new Map<string, bigint>()
  for (const row of data.value ?? []) {
    const amount = cents(row.amount)
    totals[row.kind] += amount
    if (row.kind !== 'distribution') months.set(row.month, (months.get(row.month) ?? 0n) + amount)
  }
  const points = Array.from(months, ([month, value]) => ({ date: month + '-01', value: fromCents(value) }))
    .sort((a, b) => a.date.localeCompare(b.date))
  return {
    points, metrics: [
      { label: 'Dividend income', value: cash(fromCents(totals.dividend)) },
      { label: 'Interest earned', value: cash(fromCents(totals.interest)) },
      { label: 'Total income', value: cash(fromCents(totals.dividend + totals.interest)) },
      { label: 'Distributions', value: cash(fromCents(totals.distribution)), hint: 'Outside income' },
    ],
  }
})

function transactions(row: Payout) {
  const month = monthRange(row.month + '-01')
  return book.link('transactions', {
    accounts: row.accountId, kind: row.kind, status: row.kind === 'distribution' ? 'distribution' : 'income',
    from: month.from > props.period.from ? month.from : props.period.from,
    through: month.through < props.period.through ? month.through : props.period.through,
  })
}

function download() {
  const parts = ['\uFEFFMonth,Account,Type,Transactions,Amount,Currency,From,Through\r\n']
  for (const p of data.value ?? []) {
    parts.push([p.month, csvText(name(p)), p.kind, p.count, p.amount, 'USD', props.period.from, props.period.through].join(',') + '\r\n')
  }
  downloadCSV(parts, 'payouts', props.period.through)
}

async function load() {
  error.value = ''
  try {
    const { from, through } = props.period
    const result = await book.request<{ payouts: Payout[] }>('portfolio-income', undefined, undefined,
      { from, through, ...(selection ? { accounts: String(selection) } : {}) }, request.signal)
    data.value = result.payouts
  }
  catch (e) { error.value = messageFor(e) }
}
onMounted(load)
onScopeDispose(() => request.abort())
</script>

<template>
  <div v-if="error" class="panel actions">
    <p class="error" role="alert">{{ error }}</p>
    <button class="link" @click="load">Retry payouts</button>
  </div>
  <p v-else-if="!data" role="status">Loading investment income…</p>
  <section v-else-if="!data.length" class="panel stack">
    <h2>No recorded payouts in this period</h2>
    <p>For an included USD investment account, record a dividend, interest payment or distribution. Check the selected dates and accounts.</p>
    <WorkspaceLink :to="book.link('imports')">Import a statement</WorkspaceLink>
  </section>
  <template v-else>
    <MetricRow :items="summary.metrics" />
    <section class="panel stack payouts" aria-label="Investment payouts">
      <div class="row">
        <h2>Investment payouts</h2>
        <button class="secondary" @click="download">Export payouts CSV</button>
      </div>
      <small>Included USD investment accounts · Dividends and interest count once in income. Distributions stay separate. Sales and reinvestments appear in Activity.</small>
      <template v-if="summary.points.length > 1">
        <h3>Dividends and interest by month</h3>
        <LazyMoneyChart :points="summary.points" monthly spending label="Monthly dividend and interest income in USD" />
        <small>Only months with recorded income appear. Edge months use the selected dates.</small>
      </template>
      <table>
        <caption class="sr-only">Payouts by month, account and type</caption>
        <thead><tr><th>Month</th><th>Account</th><th class="number">Amount</th></tr></thead>
        <tbody>
          <tr v-for="p in shown" :key="p.accountId + p.month + p.kind">
            <td>{{ p.month }}</td>
            <td>{{ name(p) }}<small>{{ actions[p.kind] }}</small></td>
            <td class="number">
              <WorkspaceLink :to="transactions(p)">{{ cash(p.amount) }}</WorkspaceLink>
              <small>{{ countLabel(p.count, 'transaction') }}</small>
            </td>
          </tr>
        </tbody>
      </table>
      <PageControls v-model:page="page" v-model:size="size" name="Payout" :total="data.length" />
    </section>
  </template>
</template>

<style scoped>
.payouts :is(th, td):first-child { width: 24%; }
.payouts .number { width: 32%; }
@media (max-width: 480px) {
  .penny .payouts :is(th, td) { padding-inline: 3px; font-size: 13px; }
  .penny .payouts td small { font-size: 12px; }
}
</style>
