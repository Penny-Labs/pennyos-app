<script setup lang="ts">
import type { SplitPart, Transaction } from '~/utils/activity'

const props = defineProps<{ transaction: Transaction }>()
const emit = defineEmits<{ saved: [message: string], busy: [value: boolean], reload: [], cancel: [] }>()
const book = useBook()
const { entry, id, split, reviewKey, accountId } = props.transaction
const total = magnitude(cents(entry.amount))
const mode = ref<'amount' | 'equal' | 'percent'>('amount')
const enabled = canSplit(props.transaction)
const list = useId()
const choices = ref(commonCategories)
let next = 0
function draft(part?: SplitPart) {
  return { key: next++, category: part?.category ?? '', amount: part?.amount ?? '', percent: '', notes: part?.notes ?? '', ignored: !!part?.ignored }
}
const parts = ref(split ? split.parts.map(draft) : [draft({ category: entry.category, amount: '' }), draft()])
const initial = JSON.stringify(parts.value)
defineExpose({ dirty: computed(() => mode.value !== 'amount' || JSON.stringify(parts.value) !== initial) })

const fmt = (n: bigint) => cash(fromCents(n), entry.currency)
const error = ref('')
const busy = ref(false)
const stale = ref(false)
const removing = ref(false)
const amounts = computed(() => {
  if (mode.value === 'equal') return distribute(total, parts.value.map(() => 1n))
  if (mode.value === 'percent') return percentageAmounts(total, parts.value.map(p => p.percent))
  return parts.value.map(p => p.amount)
})
const rest = computed(() => total - (amounts.value ?? []).reduce((sum, a) => sum + (amountInput(a) ?? 0n), 0n))
const valid = computed(() => rest.value === 0n && amounts.value?.every(v => (amountInput(v) ?? 0n) > 0n)
  && parts.value.every(p => p.category.trim()))
const counted = computed(() => parts.value.reduce((sum, part, index) =>
  part.ignored ? sum : sum + (amountInput(amounts.value?.[index] ?? '') ?? 0n), 0n))

function setMode(next: typeof mode.value) {
  if (next === 'amount') parts.value.forEach((p, i) => { p.amount = amounts.value?.[i] ?? p.amount })
  if (next === 'percent' && parts.value.every(p => !p.percent)) {
    const equal = distribute(10000n, parts.value.map(() => 1n))
    parts.value.forEach((p, i) => { p.percent = equal[i]! })
  }
  mode.value = next
}
async function save(clear = false) {
  if (busy.value || stale.value || (!clear && !valid.value)) return
  busy.value = true
  emit('busy', true)
  error.value = ''
  try {
    const body = clear ? [] : parts.value.map((p, i) => ({
      category: p.category, amount: amounts.value![i], notes: p.notes, ignored: p.ignored,
    }))
    await book.request('transactions/' + id + '/splits', { reviewKey, parts: body }, 'PUT')
    emit('saved', clear ? 'Split removed.' : 'Split saved.')
  }
  catch (e) {
    stale.value = e instanceof ApiError && e.code === 'transaction_changed'
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
    emit('busy', false)
  }
}

onMounted(async () => {
  const [plan, familiar] = await Promise.all([book.planningChoices(),
    book.request<string[]>('accounts/' + accountId + '/categories').catch(() => [])])
  choices.value = [...new Set([...(plan?.categories.map(c => c.name) ?? []), ...familiar, ...commonCategories])]
})
</script>

<template>
  <div class="stack">
    <template v-if="removing">
      <p>Remove the split and its notes? The full transaction will use {{ entry.category || 'its original classification' }}.</p>
      <div class="actions">
        <button class="danger" :disabled="busy || stale" @click="save(true)">Confirm removal</button>
        <button class="secondary" :disabled="busy" @click="removing = false">Keep split</button>
      </div>
    </template>
    <template v-else>
      <template v-if="enabled">
        <div class="actions switch-view" role="group" aria-label="Split method">
          <button v-for="(label, key) in { amount: 'Amounts', equal: 'Equal', percent: 'Percentages' }" :key="key" class="secondary" :aria-pressed="mode === key" @click="setMode(key)">{{ label }}</button>
        </div>
        <small>Divide {{ fmt(total) }} into positive amounts. Ignored parts still count toward this total and stay out of reports.</small>
        <datalist :id="list"><option v-for="name in choices" :key="name" :value="name" /></datalist>
        <form class="form" @submit.prevent="save()">
          <fieldset v-for="(part, index) in parts" :key="part.key" class="form entry">
            <legend>Part {{ index + 1 }}</legend>
            <div class="fields">
              <label>Category<input v-model.trim="part.category" :list="list" maxlength="80" required></label>
              <label v-if="mode === 'amount'">Amount<input v-model.trim="part.amount" required inputmode="decimal" pattern="[0-9]{1,16}([.][0-9]{1,2})?"></label>
              <label v-if="mode === 'percent'">Percent<input v-model.trim="part.percent" required inputmode="decimal" pattern="[0-9]{1,3}([.][0-9]{1,2})?"></label>
              <label>Note<input v-model.trim="part.notes" maxlength="1000" placeholder="Optional"></label>
            </div>
            <div class="row">
              <strong v-if="mode !== 'amount' && amounts">{{ cash(amounts[index]!, entry.currency) }}</strong>
              <label class="check"><input v-model="part.ignored" type="checkbox"> Ignore in reports</label>
              <button v-if="parts.length > 2" type="button" class="link" :aria-label="'Remove part ' + (index + 1)" @click="parts.splice(index, 1)">Remove</button>
              <button v-if="mode === 'amount' && rest > 0n" type="button" class="link" @click="part.amount = fromCents((amountInput(part.amount) ?? 0n) + rest)">Use remainder</button>
            </div>
          </fieldset>
          <button type="button" class="secondary" @click="parts.push(draft())">Add part</button>
          <div role="status" class="notice">
            <p v-if="!amounts">Enter percentages that add up to 100%.</p>
            <p v-else-if="rest !== 0n">{{ fmt(magnitude(rest)) }} {{ rest > 0n ? 'left to allocate' : 'over the transaction amount' }}</p>
            <p v-else-if="!valid">Each part needs a category and at least one cent.</p>
            <p v-else>{{ fmt(total) }} allocated · {{ transactionIgnored(transaction) ? 'Entire transaction ignored' : fmt(counted) + ' included when posted' }}</p>
          </div>
          <button type="submit" :disabled="busy || stale || !valid">Save split</button>
        </form>
      </template>
      <p v-else class="notice">The latest entry no longer supports splits. Remove its old split before reviewing the classification.</p>
      <div class="actions">
        <button v-if="split" type="button" class="link danger" :disabled="busy" @click="removing = true">Remove split</button>
        <button type="button" class="link" :disabled="busy" @click="emit('cancel')">Back to transaction</button>
      </div>
    </template>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <button v-if="stale" class="secondary" @click="emit('reload')">Load latest transaction</button>
  </div>
</template>

<style scoped>
.penny fieldset { border: 0; border-top: 1px solid var(--line); margin: 0; padding-inline: 0; gap: 8px; }
@media (max-width: 555px) {
  .penny fieldset .fields { grid-template-columns: minmax(0, 3fr) minmax(84px, 2fr); }
  .fields label:last-child { grid-column: 1 / -1; }
}
legend { font-weight: 600; padding-right: 12px; }
</style>
