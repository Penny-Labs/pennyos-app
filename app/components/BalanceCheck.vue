<script setup lang="ts">
import type { AccountDetail } from '~/utils/finance'

type Comparison = {
  opening: string, from: string, through: string, openingBalance: string, closingBalance: string | null,
  expected: string, moneyIn: string, moneyOut: string, difference: string | null,
  posted: number, pending: number, ignored: number, edited: number, unreviewed: number,
}
const props = defineProps<{ account: AccountDetail, activityVersion: number }>()
defineEmits<{ record: [date: string] }>()
const book = useBook()
const today = todayUTC()
const money = (amount: string) => cash(amount, props.account.currency)
const dates = computed(() => {
  const seen = new Set<string>()
  return props.account.valuations.filter((v) => {
    if (v.sourceId !== props.account.valueSource || seen.has(v.date)) return false
    seen.add(v.date)
    return v.amount !== null
  })
})
const first = ref('')
const end = ref('')
const omit = ref(false)
const loading = ref(false)
const error = ref('')
const result = shallowRef<Comparison>()
let request: AbortController | undefined

function reset() {
  request?.abort()
  error.value = ''
  loading.value = false
  result.value = undefined
}

watch([first, end, omit, () => props.activityVersion], reset)
watch(dates, (values) => {
  reset()
  first.value = (values[1] ?? values[0])?.date ?? ''
  end.value = values.length > 1 ? values[0]!.date : today
}, { immediate: true })
onScopeDispose(reset)
const transactionScope = computed(() => ({
  from: result.value?.from, through: result.value?.through, accounts: props.account.id, currency: props.account.currency,
}))

async function check() {
  if (loading.value || !first.value || first.value >= end.value) return
  reset()
  loading.value = true
  request = new AbortController()
  const { signal } = request
  try {
    const q = {
      opening: first.value, through: end.value, omitIgnored: String(omit.value),
      sourceId: props.account.sources.find(s => s.fields.includes('activity'))!.id,
    }
    const data = await book.request<Comparison>('accounts/' + props.account.id + '/balance-check', undefined, undefined, q, signal)
    if (!signal.aborted) result.value = data
  }
  catch (e) { if (!signal.aborted) error.value = messageFor(e) }
  finally { if (!signal.aborted) loading.value = false }
}
</script>

<template>
  <details v-if="dates.some(v => v.date < today)" class="panel compare">
    <summary>Compare balances with posted transactions</summary>
    <div class="stack">
      <p>Start with a recorded end-of-day balance. Compare later activity with a closing value or estimate today’s balance. Checking leaves your records unchanged.</p>
      <form class="form" @submit.prevent="check">
        <div class="fields">
          <label>Starting balance
            <select v-model="first" @change="end = end <= first ? today : end">
              <option v-for="v in dates.filter(v => v.date < today)" :key="v.date" :value="v.date">{{ v.date }} · {{ money(v.amount!) }}</option>
            </select>
          </label>
          <label>Through date<input v-model="end" type="date" :min="addDays(first, 1)" :max="today" required></label>
        </div>
        <label class="check"><input v-model="omit" type="checkbox"> Leave out fully ignored transactions</label>
        <small>Includes transfers, unclassified entries and whole purchases even when split. Pending items stay out. {{ account.kind === 'card' ? 'Purchases increase the amount owed and payments reduce it.' : '' }}</small>
        <div><button type="submit" :disabled="loading || !end || end <= first">{{ loading ? 'Checking…' : 'Check balance' }}</button></div>
      </form>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <template v-if="result">
        <div class="row entry">
          <h3>{{ account.kind === 'card' ? 'Amount owed' : 'Account balance' }} · {{ result.through }}</h3>
          <strong role="status" :class="{ positive: result.difference === '0.00' }">
            {{ result.difference === null ? 'Estimate only' : result.difference === '0.00' ? 'Balances match' : money(result.difference) + ' difference' }}
          </strong>
        </div>
        <dl>
          <dt>Opening · {{ result.opening }}</dt><dd>{{ money(result.openingBalance) }}</dd>
          <dt>{{ account.kind === 'card' ? 'Charges' : 'Money out' }}</dt><dd>{{ money(result.moneyOut) }}</dd>
          <dt>{{ account.kind === 'card' ? 'Payments and credits' : 'Money in' }}</dt><dd>{{ money(result.moneyIn) }}</dd>
          <dt>Expected closing balance</dt><dd>{{ money(result.expected) }}</dd>
          <dt>Recorded closing balance</dt><dd>{{ result.closingBalance === null ? 'Unknown' : money(result.closingBalance) }}</dd>
        </dl>
        <p v-if="result.difference === null">No closing value on this exact date. Check your statement before recording a new balance.</p>
        <p v-else-if="result.difference !== '0.00'">The recorded value is {{ result.difference.startsWith('-') ? 'lower' : 'higher' }} than expected. Check for missing entries, duplicates and incorrect signs.</p>
        <small>{{ result.from }} – {{ result.through }} · {{ result.posted }} posted · {{ result.pending }} pending · {{ result.ignored }} ignored {{ omit ? 'excluded' : 'included' }} · {{ result.edited }} with amount or date edits</small>
        <div class="actions">
          <button v-if="result.difference === null" class="secondary" @click="$emit('record', result.through)">Record closing balance</button>
          <WorkspaceLink v-if="result.posted || result.pending || result.ignored" :to="book.link('transactions', transactionScope)">View period transactions</WorkspaceLink>
          <WorkspaceLink v-if="result.unreviewed" :to="book.link('transactions', { ...transactionScope, review: 'open' })">Review unchecked entries</WorkspaceLink>
          <WorkspaceLink :to="book.link('imports', { target: account.id })">Import a statement</WorkspaceLink>
        </div>
      </template>
    </div>
  </details>
</template>

<style scoped>
.compare .stack { margin-top: 16px; }
@media (max-width: 580px) {
  .penny .compare .fields { grid-template-columns: minmax(0, 1fr); }
}
.compare dl { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 10px; margin: 0; }
.compare dt { color: var(--muted); }
.compare dd { font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; }
</style>
