<script setup lang="ts">
import type { Transaction } from '~/utils/activity'
import type { RecurringItem, RecurringSeries, Schedule, SaveSchedule } from '~/utils/schedule'
const props = defineProps<{ entry?: Transaction, data: Schedule, series: RecurringSeries[], busy: boolean, stale: boolean, error: string, save: SaveSchedule }>()
const emit = defineEmits<{ begin: [] }>()
const book = useBook()
const today = todayUTC()
const route = useRoute()
const router = useRouter()
function closeEditor() {
  // A linked editor belongs to this route. Finish replacing its URL before
  // showing the schedule so reloading cannot reopen the saved transaction.
  if (route.query.item || route.query.fromEntry) {
    void router.replace(book.link('recurring', { tab: 'all' }))
    return
  }
  draft.value = undefined
  remove.value = false
}
const tab = ref<'upcoming' | 'all' | 'calendar' | 'suggestions'>(route.query.tab === 'all' || route.query.tab === 'suggestions' || route.query.tab === 'calendar' ? route.query.tab : 'upcoming')
const filters = reactive({ q: '', kind: '', account: '', frequency: '', sort: 'due' })
const draft = ref<RecurringItem>()
const remove = ref(false)
const requested = route.query.item
onMounted(() => {
  const row = props.entry
  if (row?.recurringMatch) {
    const { amount, date, currency, description, category } = row.entry
    const income = cents(amount) > 0n
    const associated = accepted.value.find(i => i.accountId === row.accountId && (i.kind === 'income') === income
      && (i.match || i.name.toLowerCase()) === row.recurringMatch)
    const pattern = props.series.find(s => s.accountId === row.accountId && (s.kind === 'income') === income && s.match === row.recurringMatch)
    const existing = associated ?? accepted.value.find(i => pattern?.trackedBy?.includes(i.id))
    if (existing) edit(existing)
    else if (pattern) edit(suggested(pattern))
    else edit({
      id: crypto.randomUUID(), accountId: row.accountId, name: description, currency, match: row.recurringMatch,
      amount: fromCents(magnitude(cents(amount))), kind: income ? 'income' : /subscription/i.test(category) ? 'subscription' : 'bill',
      start: date, paidThrough: date, frequency: 'monthly', status: 'active', reminder: 3, notes: '', review: '',
    })
    return
  }
  const item = accepted.value.find(i => i.id === requested)
  if (item) { tab.value = 'all'; edit(item) }
})
const accepted = computed(() => props.data.items)
const suggestions = computed(() => props.series.filter(s => !s.trackedOnly && !accepted.value.some(item => matchesSeries(item, s))))
const creating = computed(() => !accepted.value.some(item => item.id === draft.value?.id))
const matches = (item: RecurringItem | RecurringSeries) => (!filters.kind || item.kind === filters.kind)
  && (!filters.account || item.accountId === filters.account)
  && (!filters.frequency || item.frequency === filters.frequency)
  && item.name.toLowerCase().includes(filters.q.trim().toLowerCase())
const source = (item: RecurringItem) => props.series.find(s => matchesSeries(item, s))
const actual = (item: RecurringItem) => source(item)?.history[0]
const lookup = (id: string) => book.accountName(id) || (id ? 'Account unavailable' : 'No account')

const effective = computed(() => effectiveSchedule(accepted.value, props.series))
const monthly = (kind: string) => effective.value.reduce((sum, item) => sum + (item.currency === 'USD' && item.kind === kind ? monthlyCost(item) : 0n), 0n)
const metrics = computed(() => [
  { label: 'Bills / month', value: cash(fromCents(monthly('bill'))) },
  { label: 'Subscriptions / month', value: cash(fromCents(monthly('subscription'))) },
  { label: 'Income / month', value: cash(fromCents(monthly('income'))) },
  { label: 'To review', value: String(suggestions.value.length) },
])
const filtered = computed(() => effective.value.filter(matches))
const entries = computed(() => {
  const rows = tab.value === 'upcoming'
    ? upcoming(filtered.value, today, addDays(today, 29))
    : filtered.value.map(item => ({ item, date: nextDue(item, today) }))
  return rows.sort((a, b) => {
    if (filters.sort === 'amount') return a.item.currency.localeCompare(b.item.currency) || Number(cents(b.item.amount) - cents(a.item.amount))
    if (filters.sort === 'name') return a.item.name.localeCompare(b.item.name)
    if (filters.sort === 'frequency') return Object.keys(frequencies).indexOf(a.item.frequency) - Object.keys(frequencies).indexOf(b.item.frequency)
    if (filters.sort === 'account') return lookup(a.item.accountId).localeCompare(lookup(b.item.accountId))
    if (filters.sort === 'type') return a.item.kind.localeCompare(b.item.kind)
    return (a.date || 'z').localeCompare(b.date || 'z')
  })
})
const tabs = computed(() => ({
  upcoming: 'Upcoming', all: 'All recurring', calendar: 'Calendar',
  suggestions: 'Suggestions' + (suggestions.value.length ? ' (' + suggestions.value.length + ')' : ''),
}))
const money = (v: string, c: string) => cash(v, c) + (c === 'USD' ? '' : ' ' + c)
function edit(item?: RecurringItem) {
  emit('begin')
  draft.value = accepted.value.find(i => i.id === item?.id) ?? item ?? {
    id: crypto.randomUUID(), name: '', accountId: '', currency: 'USD', kind: 'bill', frequency: 'monthly',
    amount: '', start: today, status: 'active', review: '', match: '', reminder: 3, paidThrough: '', notes: '',
  }
}

function suggested(s: RecurringSeries): RecurringItem {
  const last = s.history[0]!
  return {
    id: crypto.randomUUID(), name: s.name, kind: s.kind, match: s.match, accountId: s.accountId, frequency: s.frequency,
    start: s.history.at(-1)!.date, paidThrough: last.date, amount: last.amount, currency: s.currency,
    notes: '', review: '', status: 'active', reminder: 3,
  }
}
async function update(item: RecurringItem, deleting = false) {
  const items = accepted.value.filter(i => i.id !== item.id)
  if (!deleting) items.push(item)
  if (await props.save({ ...props.data, items })) {
    closeEditor()
    if (tab.value === 'suggestions' && !suggestions.value.length) tab.value = 'all'
    else if (tab.value === 'upcoming' && !entries.value.length) tab.value = 'all'
  }
}
function costChange(s: RecurringSeries) {
  const latest = cents(s.history[0]!.amount)
  if (!s.history[1]) return ''
  const previous = cents(s.history[1].amount)
  if (latest === previous) return ''
  return (latest > previous ? 'Up ' : 'Down ') + money(fromCents(magnitude(latest - previous)), s.currency)
}
</script>

<template>
  <p v-if="entry && !entry.recurringMatch" class="notice" role="alert">This transaction is no longer eligible for tracking. Review its classification, amount and reporting flags.</p>
  <template v-if="accepted.length || suggestions.length">
    <MetricRow :items="metrics" />
    <small>Monthly averages for active USD schedules. Upcoming covers the next 30 days. Suggestions and one-time items are excluded from averages.</small>
  </template>
  <section class="panel stack">
    <div class="row">
      <div class="switch-view actions">
        <button v-for="(name, key) in tabs" :key="key" class="secondary" :aria-pressed="tab === key" @click="tab = key">{{ name }}</button>
      </div>
      <button :disabled="busy || stale" @click="edit()">Add recurring item</button>
    </div>
    <div v-if="accepted.length || suggestions.length" class="toolbar">
      <label>Search bills and subscriptions<input v-model="filters.q" type="search"></label>
      <label>Type<select v-model="filters.kind"><option value="">All types</option><option v-for="(name,key) in recurringKinds" :key="key" :value="key">{{ name }}</option></select></label>
      <label v-if="book.accounts.value.length > 1">Account
        <select v-model="filters.account">
          <option value="">All accounts</option>
          <option v-for="account in book.accounts.value" :key="account.id" :value="account.id">{{ accountLabel(account) }}</option>
        </select>
      </label>
      <label>Frequency
        <select v-model="filters.frequency">
          <option value="">All frequencies</option>
          <option v-for="(label, key) in frequencies" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <label v-if="tab === 'all' || tab === 'upcoming'">Sort by<select v-model="filters.sort"><option value="due">Due date</option><option value="amount">Amount</option><option value="type">Type</option><option value="name">Name</option><option value="frequency">Frequency</option><option value="account">Account</option></select></label>
    </div>
    <div v-if="tab === 'suggestions'" class="stack">
      <p v-if="!suggestions.length">No unreviewed patterns. Repeated statement entries can suggest bills, subscriptions and income.</p>
      <p v-else-if="!suggestions.some(matches)">No suggestions match your filters.</p>
      <template v-else>
        <small>Based on dates and descriptions in this account’s history. Review the frequency and next due date before saving.</small>
        <div v-for="s in suggestions.filter(matches)" :key="s.history[0]!.entryId" class="row entry">
          <div><strong>{{ s.name }}</strong><small>{{ lookup(s.accountId) }} · {{ frequencies[s.frequency] }} · Last seen {{ s.history[0]!.date }}</small></div>
          <div>{{ money(s.history[0]!.amount, s.currency) }}<small>{{ costChange(s) }}</small></div>
          <div class="actions">
            <button class="secondary" :disabled="busy || stale" @click="edit(suggested(s))">Review</button>
            <button class="link" :disabled="busy || stale" @click="update({ ...suggested(s), status: 'dismissed' })">Dismiss</button>
          </div>
        </div>
      </template>
    </div>
    <template v-else-if="tab !== 'calendar'">
      <div v-for="{ item, date } in entries" :key="item.id + date" class="row entry item">
        <div>
          <button class="link" @click="edit(item)">{{ item.name }}</button>
          <small>{{ recurringKinds[item.kind] }} · {{ frequencies[item.frequency] }} · {{ lookup(item.accountId) }}</small>
          <small v-if="item.review && item.status === 'active'">{{ reviews[item.review] }}</small>
        </div>
        <div>{{ date || (item.status === 'active' ? item.paidThrough ? 'Paid' : 'Past due' : item.status) }}
          <small v-if="date && date <= addDays(today, item.reminder)">Due {{ date === today ? 'today' : 'soon' }}</small>
          <small v-if="item.paidThrough">Paid through {{ item.paidThrough }}</small>
        </div>
        <div class="number"><strong :class="{ positive: item.kind === 'income' }">{{ money(item.amount, item.currency) }}</strong>
          <small v-if="actual(item) && item.amount !== actual(item)?.amount">Latest · {{ money(actual(item)!.amount, item.currency) }}</small>
        </div>
      </div>
      <p v-if="!entries.length && (filters.kind || filters.q || filters.account || filters.frequency)">No items match your filters.</p>
      <p v-else-if="!entries.length">{{ tab === 'upcoming' ? 'Nothing scheduled in the next 30 days.' : 'No scheduled items yet.' }}</p>
      <div v-if="suggestions.length" class="row notice">
        <span>{{ countLabel(suggestions.length, 'possible recurring item') }} from your statements</span>
        <button class="link" @click="tab = 'suggestions'">Review suggestions</button>
      </div>
      <WorkspaceLink v-if="!accepted.length && !suggestions.length" :to="book.link('imports')">Import a statement to find recurring payments</WorkspaceLink>
    </template>
  </section>
  <BillCalendar v-if="tab === 'calendar'" :items="filtered" @edit="edit" />
  <RecurringEditor
    v-if="draft && !remove" :item="draft" :history="source(draft)" :busy="busy" :stale="stale" :error="error" :creating="creating"
    @save="update" @close="closeEditor" @remove="remove = true"
  />
  <ConfirmRemoval
    v-if="draft && remove" title="Remove scheduled item?" action="Remove item" :busy="busy" :error="error"
    @cancel="remove = false" @confirm="update(draft, true)"
  >
    <p>Remove {{ draft.name }} from this schedule? Statement entries stay intact and a detected pattern may appear again.</p>
  </ConfirmRemoval>
</template>

<style scoped>
.toolbar label:first-child { flex: 1 1 240px; }
.penny .item > div:first-child { flex: 2 1 220px; }
.penny .item > div.number { flex: 1 1 110px; }
.penny .item button { text-align: left; padding-inline: 0; }
</style>
