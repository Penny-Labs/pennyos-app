<script setup lang="ts">
import Button from 'primevue/button'
import type { Account, AccountDetail } from '~/utils/finance'

const props = defineProps<{ account: Account }>()
const book = useBook()
const item = ref<AccountDetail>()
const error = ref('')
const status = ref('')
const date = ref(todayUTC())
const amount = ref('')
const valuation = useTemplateRef('valuation')
const activityVersion = ref(0)
const balanceSource = computed(() => (item.value ?? props.account).sources.find(s => s.fields.includes('balance'))!.id)
const source = ref(balanceSource.value)
watch(balanceSource, (current, previous) => {
  if (source.value === previous) source.value = current
})
const busy = ref(false)
const path = 'accounts/' + props.account.id
const parent = computed(() => book.accounts.value.find(a => a.id === item.value?.embeddedIn))

async function load() {
  error.value = ''
  try {
    item.value = await book.request<AccountDetail>(path)
  }
  catch (e) {
    error.value = messageFor(e)
  }
}

function updated(detail: AccountDetail, message: string) {
  item.value = detail
  status.value = message
  error.value = ''
}

function recordClosing(through: string) {
  if (!busy.value && !amount.value) {
    source.value = balanceSource.value
    date.value = through
  }
  else status.value = 'Finish your existing valuation before entering the closing balance for ' + through + '.'
  valuation.value?.focus()
}

async function save() {
  if (busy.value) return
  status.value = ''
  error.value = ''
  busy.value = true
  try {
    const detail = await book.request<AccountDetail>(path + '/valuations', {
      sourceId: source.value, date: date.value, amount: amount.value || null,
    })
    updated(detail, detail.method === 'components' || source.value !== detail.valueSource
      ? 'Valuation recorded for reference. It does not supply the account balance.'
      : 'Valuation recorded. The latest date from the selected source supplies the balance.')
    amount.value = ''
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}
onMounted(load)
</script>

<template>
  <div v-if="!item && error" class="stack">
    <p role="alert" class="error">{{ error }}</p>
    <Button class="secondary" label="Retry" @click="load" />
  </div>
  <p v-else-if="!item" role="status">Loading account details…</p>
  <template v-else>
    <section class="panel stack">
      <div class="row">
        <AccountIdentity :account="item">
          <h2>{{ accountLabel(item) }}</h2>
          <small>{{ kinds[item.kind] }} · {{ book.ownerName(item) }} · {{ item.included ? 'Included' : 'Excluded from totals' }}</small>
        </AccountIdentity>
        <div class="number">
          <strong>{{ cash(item.balance, item.currency) }} {{ item.currency }}</strong>
          <small>{{ item.capabilities.debt ? 'Owed' : item.method === 'components' ? 'Total holdings' : 'Reported value' }}</small>
        </div>
      </div>
      <p>{{ sourceName(item, item.valueSource) }} · {{ item.effective || 'No valuation yet' }}{{ item.stale ? ' · Stale (over 30 days old)' : '' }}</p>
      <p v-if="parent">Already deducted from {{ accountLabel(parent) }} when both accounts are included.</p>
      <p v-if="!item.capabilities.activity" class="muted">Valuations only. Transaction imports are unavailable for this type.</p>
      <details>
        <summary>Edit account</summary>
        <small>Account ID <code>{{ item.id }}</code></small>
        <AccountEditor :account="item" />
        <AccountArchive :account="item" :disabled="busy" />
      </details>
    </section>
    <p v-if="status" role="status" class="notice">{{ status }}</p>
    <div class="columns panels">
      <section class="panel stack">
        <h2>Record a valuation</h2>
        <p class="muted">A new entry for the same date and source replaces the earlier value in summaries. History keeps both.</p>
        <form class="form" @submit.prevent="save">
          <label v-if="item.sources.filter(s => s.verified).length > 1">Balance source
            <select v-model="source">
              <option v-for="s in item.sources.filter(s => s.verified)" :key="s.id" :value="s.id">
                {{ s.label }}{{ s.fields.includes('balance') ? ' · Primary' : '' }}
              </option>
            </select>
          </label>
          <label>Valuation date<input v-model="date" type="date" :max="todayUTC()" required></label>
          <label>{{ item.capabilities.debt ? 'Amount owed' : 'Balance' }} ({{ item.currency }})
            <input ref="valuation" v-model.trim="amount" inputmode="decimal" placeholder="Unknown" aria-describedby="valuation-help">
          </label>
          <small id="valuation-help">Leave empty to record an unknown value.</small>
          <p v-if="item.method === 'components' || source !== item.valueSource" class="notice">
            This observation will be saved for reference. The selected valuation method uses a different source.
          </p>
          <p v-if="error" role="alert" class="error">{{ error }}</p>
          <Button type="submit" :label="amount ? 'Save valuation' : 'Record unknown value'" :disabled="busy" />
        </form>
      </section>
      <section class="panel stack">
        <h2>Valuation history</h2>
        <p v-if="!item.valuations.length">No balance observations recorded.</p>
        <table v-else>
          <thead><tr><th>Source and date</th><th class="number">{{ item.currency }}</th></tr></thead>
          <tbody>
            <tr v-for="(value, index) in item.valuations" :key="index">
              <td>
                {{ sourceName(item, value.sourceId) }} · {{ value.date }}
                <small>Recorded {{ new Date(value.observedAt).toLocaleString() }}</small>
              </td>
              <td class="number">{{ cash(value.amount, item.currency) }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
    <BalanceCheck v-if="item.kind === 'bank' || item.kind === 'card'" :account="item" :activity-version="activityVersion" @record="recordClosing" />
    <PositionEditor v-if="item.capabilities.holdings" :account="item" @saved="updated" />
    <AccountActivity v-if="item.capabilities.activity" :key="item.sources.find(s => s.fields.includes('activity'))?.id" :account="item" @changed="activityVersion++" />
    <SourceManager :account="item" @saved="updated" />
  </template>
</template>
