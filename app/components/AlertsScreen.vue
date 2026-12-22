<script setup lang="ts">
import type { RecurringSeries, Schedule, SaveSchedule } from '~/utils/schedule'
import type { LocalAlert } from '~/utils/alerts'
import type { BudgetHistory } from '~/utils/budgetHistory'
import type { ActivityReport } from '~/utils/reports'
import type { CreditHistory } from '~/utils/credit'
import type { FinancialPlan } from '~/utils/planning'

const props = defineProps<{ data: Schedule, series: RecurringSeries[], busy: boolean, stale: boolean, save: SaveSchedule }>()
const book = useBook()
const today = todayUTC()
const since = addDays(today, -29)
const thresholds = { minimumCash: 'Bank balance below', maximumCard: 'Credit card balance above', largeExpense: 'Single expense from' } as const
const form = ref({ ...props.data.thresholds })
const reports = shallowRef<{ current: ActivityReport, budgets: { name: string, used: number, id: string, period: string }[] }>()
const failure = ref('')
const credit = ref<string[]>([])

async function load() {
  failure.value = ''
  try {
    const [plan, current, scores] = await Promise.all([
      book.request<FinancialPlan>('planning'),
      book.request<ActivityReport>('activity', undefined, undefined, { from: since }),
      book.views === 'personal' ? book.request<CreditHistory>('credit') : null,
    ])
    credit.value = scores ? creditAlerts(scores, today) : []
    const budgets = []
    const periods = new Map<string, BudgetHistory>()
    for (const b of plan.budgets) {
      const p = b.periods.find(item => item.from <= today && item.through >= today && !item.closed)
      if (!p || !cents(p.target)) continue
      const key = b.currency + p.from
      const activity = periods.get(key) ?? await book.request<BudgetHistory>('budget-history', undefined, undefined, { from: p.from, currency: b.currency })
      periods.set(key, activity)
      budgets.push({ name: b.name, used: ratio(cents(activity.spending), cents(p.target)), id: b.id, period: p.from })
    }
    reports.value = { current, budgets }
  }
  catch (e) {
    failure.value = messageFor(e)
  }
}

const alerts = computed(() => {
  const list: LocalAlert[] = credit.value.map(text => ({ event: ['credit', text], text, action: 'Review scores', to: book.link('credit') }))
  const limits = props.data.thresholds
  for (const a of balanceWarnings(book.accounts.value, limits)) {
    list.push({
      event: balanceEvent(a, limits),
      text: a.name + ' · ' + cash(a.balance) + (a.kind === 'bank' ? ' below your cash minimum' : ' over your card limit') + ' as of ' + a.effective,
      action: 'Review balance', to: book.link('accounts', { record: a.id }),
    })
  }
  for (const item of effectiveSchedule(props.data.items, props.series)) {
    if (item.status !== 'active') continue
    const last = props.series.find(s => matchesSeries(item, s))?.history[0]
    const due = nextDue(item, today)
    const to = book.link('recurring', { item: item.id })
    if (last && last.amount !== item.amount) list.push({
      event: ['price', item.id, last.date, last.amount, item.amount],
      text: item.name + ' · ' + cash(last.amount, item.currency) + ' on ' + last.date + ' vs. ' + cash(item.amount, item.currency) + ' scheduled',
      action: 'Review amount', to,
    })
    if (due && due <= addDays(today, item.reminder)) list.push({
      event: ['due', item.id, item.amount, item.currency, due],
      text: item.name + ' · ' + cash(item.amount, item.currency) + ' due ' + due, action: 'View schedule', to,
    })
    if (item.review) list.push({ event: ['review', item.id, item.review, item.amount, due], text: item.name + ' · ' + reviews[item.review], action: 'Follow up', to })
  }
  if (reports.value) {
    for (const b of reports.value.budgets) {
      if (b.used >= 80) list.push({
        event: ['budget', b.id, b.period, b.used >= 100 ? 100 : 80],
        text: b.name + ' · ' + b.used + '% of the spending target used', action: 'Review budget', to: book.link('budgets', { budget: b.id, period: b.period }),
      })
    }
    if (limits.largeExpense) {
      const limit = cents(limits.largeExpense)
      for (const r of reports.value.current.records) {
        if (r.treatment !== 'spending' || r.entry.kind !== 'expense' || cents(r.contribution!) < limit) continue
        list.push({
          event: ['expense', r.id, r.revision, r.entry.date, r.contribution, limits.largeExpense],
          text: r.entry.description + ' · ' + cash(r.split ? r.contribution : r.entry.amount) + ' on ' + r.entry.date, action: 'View expense',
          to: book.link('transactions', { accounts: r.accountId, from: r.entry.date, through: r.entry.date, entry: r.id }),
        })
      }
    }
  }
  return list
})

async function apply() {
  const settings = { ...form.value }
  for (const key of Object.keys(thresholds) as (keyof typeof thresholds)[]) {
    if (settings[key] === '') settings[key] = null
  }
  if (await props.save({ ...props.data, thresholds: settings })) form.value = settings
}
onMounted(load)
</script>

<template>
  <div class="columns panels">
    <section class="panel stack">
      <h2>Needs attention</h2>
      <div v-if="failure" role="alert"><p class="error">{{ failure }}</p><button class="link" @click="load">Retry</button></div>
      <p v-else-if="!reports" role="status">Checking recent activity and budgets…</p>
      <AlertList v-if="reports || failure" :alerts="alerts" :complete="!!reports && !failure" />
      <small>Checked when you open or refresh this page. Reminders and alerts stay in the app.</small>
    </section>
    <form class="panel form" @submit.prevent="apply">
      <h2>Alert settings</h2>
      <small>Set amounts in USD for included accounts. Leave a limit blank to turn it off.</small>
      <label v-for="(label, key) in thresholds" :key="key">{{ label }}
        <input v-model.trim="form[key]" inputmode="decimal" pattern="[0-9]{1,16}([.][0-9]{1,2})?" placeholder="Off">
      </label>
      <small>Large expenses cover the last 30 days. Active budgets appear at 80% of target. Adjust due-date reminders on each recurring item.</small>
      <button type="submit" :disabled="busy || stale">Save alerts</button>
    </form>
  </div>
</template>
