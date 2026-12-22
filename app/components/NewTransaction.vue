<script setup lang="ts">
import type { Account } from '~/utils/finance'
import type { Classification } from '~/utils/activity'
import type { ReportPeriod } from '~/utils/reports'

const props = defineProps<{ accounts: Account[], period?: ReportPeriod }>()
const emit = defineEmits<{ cancel: [], saved: [id: string, date: string, currency: string] }>()
const book = useBook()
const id = ref(props.accounts.length === 1 ? props.accounts[0]!.id : '')
const account = computed(() => props.accounts.find(a => a.id === id.value))
const source = computed(() => account.value?.sources.find(s => s.fields.includes('activity')))
const date = ref(props.period?.through ?? todayUTC())
const externalId = crypto.randomUUID()
const description = ref('')
const amount = ref('')
const basis = ref('')
const classification = ref<Classification>({ kind: 'unclassified', category: '', reference: '' })
const tags = ref('')
const details = reactive({ notes: '', channel: '', ignored: false, pending: false, taxDeductible: false, reviewed: false })
const busy = ref(false)
const error = ref('')
const outside = computed(() => props.period && (date.value < props.period.from || date.value > props.period.through))
async function save() {
  if (busy.value || !source.value || !account.value) return
  busy.value = true
  error.value = ''
  const chosen = tags.value.split(',').map(t => t.trim()).filter(Boolean)
  const { id, currency } = account.value
  const entry = {
    externalId, date: date.value, description: description.value, amount: amount.value, currency,
    basis: classification.value.kind === 'sale' && basis.value ? basis.value : null,
    ...classification.value,
    details: { ...details, ignored: details.ignored || undefined, tags: chosen.length ? chosen : undefined },
  }
  try {
    const result = await book.request<{ id: string }>('accounts/' + id + '/transactions', entry, undefined, { sourceId: source.value.id })
    emit('saved', result.id, entry.date, currency)
  }
  catch (e) { error.value = messageFor(e) }
  finally { busy.value = false }
}
</script>

<template>
  <EditDialog title="Add transaction" :busy="busy" :error="error" :disabled="!source" submit="Save transaction" @cancel="emit('cancel')" @confirm="save">
    <label v-if="accounts.length > 1">Account
      <select v-model="id" aria-label="Account" required>
        <option value="" disabled>Choose an account</option>
        <option v-for="a in accounts" :key="a.id" :value="a.id">{{ accountLabel(a) }} · {{ a.currency }}</option>
      </select>
    </label>
    <p v-else-if="account">{{ accountLabel(account) }} · {{ account.currency }}</p>
    <template v-if="account && source">
      <small>{{ source.label }} · This entry affects activity. Reported balances are recorded separately.</small>
      <label>Description<input v-model.trim="description" maxlength="240" required></label>
      <div class="fields">
        <label>Transaction date<input v-model="date" type="date" required :max="todayUTC()"></label>
        <label>Signed amount ({{ account.currency }})
          <input v-model.trim="amount" inputmode="text" pattern="-?[0-9]{1,16}([.][0-9]{1,2})?" placeholder="-25.00" required>
        </label>
      </div>
      <small>Use a minus sign for outflows.</small>
      <small v-if="outside" class="notice">This date falls outside the current report.</small>
      <ClassificationFields v-model="classification" :account-id="account.id" />
      <label v-if="classification.kind === 'sale'">Cost basis<input v-model.trim="basis" inputmode="decimal" placeholder="Unknown"></label>
      <details class="more">
        <summary>Tags, notes and reporting</summary>
        <div class="form">
          <TagInput v-model="tags" />
          <label>Notes<textarea v-model="details.notes" rows="2" maxlength="2000" /></label>
          <label>Payment channel<input v-model.trim="details.channel" maxlength="80" placeholder="Card, cash, online…"></label>
          <div>
            <label class="check"><input v-model="details.reviewed" type="checkbox"> Reviewed</label>
            <label class="check"><input v-model="details.taxDeductible" type="checkbox"> Tax deductible</label>
            <label class="check"><input v-model="details.pending" type="checkbox"> Pending</label>
            <label class="check"><input v-model="details.ignored" type="checkbox"> Ignore in reports</label>
            <small v-if="details.pending || details.ignored">This entry stays in Transactions and is excluded from cash flow and budgets.</small>
          </div>
        </div>
      </details>
      <small v-if="classification.kind === 'unclassified' && !classification.category">Unclassified entries need a matching rule or a classification before they count toward income and spending.</small>
    </template>
  </EditDialog>
</template>

<style scoped>
.more .form { margin-top: 12px; }
</style>
