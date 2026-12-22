<script setup lang="ts">
import Button from 'primevue/button'
import type { AccountDetail } from '~/utils/finance'

const props = defineProps<{ account: AccountDetail }>()
const emit = defineEmits<{ saved: [detail: AccountDetail, message: string] }>()
const book = useBook()
const holdingsSource = computed(() => props.account.sources.find(s => s.fields.includes('holdings'))?.id)
const basisSource = computed(() => props.account.sources.find(s => s.fields.includes('basis'))?.id)
const source = ref(holdingsSource.value)
watch(holdingsSource, (current, previous) => {
  if (source.value === previous) source.value = current
})
const date = ref(todayUTC())
const error = ref('')
const busy = ref(false)
const editor = ref<HTMLDetailsElement>()
const confirmedEmpty = ref(false)
const blank = () => ({ symbol: '', quantity: '', value: '', basis: '' })
const rows = ref([blank()])

function copyPositions() {
  rows.value = props.account.positions?.map(p => ({ ...p, value: p.value ?? '', basis: p.basis ?? '' })) ?? [blank()]
}

async function save() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const result = await book.request<AccountDetail>('accounts/' + props.account.id + '/positions', {
      sourceId: source.value,
      date: date.value,
      positions: rows.value.map(p => ({ ...p, value: p.value || null, basis: p.basis || null })),
    })
    emit('saved', result, 'Position statement recorded.')
    rows.value = [blank()]
    confirmedEmpty.value = false
    if (editor.value) editor.value.open = false
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="panel stack">
    <h2>Holdings</h2>
    <p class="muted">{{ account.method === 'components' ? 'Complete holdings determine this account’s value.' : 'Reported equity already includes the holdings.' }}</p>
    <HoldingsTable :account="account" />
    <details ref="editor">
      <summary>Record positions</summary>
      <form class="form" @submit.prevent="save">
        <p>Enter the complete statement, including cash as CASH with quantity 1. Use total values in {{ account.currency }}. Leave unknown amounts empty.</p>
        <div class="columns">
          <label v-if="account.sources.filter(s => s.verified).length > 1">Statement source
            <select v-model="source">
              <option v-for="s in account.sources.filter(s => s.verified)" :key="s.id" :value="s.id">{{ s.label }}{{ s.id === holdingsSource ? ' · Holdings' : '' }}{{ s.id === basisSource ? ' · Basis' : '' }}</option>
            </select>
          </label>
          <label>Statement date<input v-model="date" type="date" required :max="todayUTC()"></label>
        </div>
        <small v-if="source !== holdingsSource && source !== basisSource" class="notice">This statement will be saved for reference only. It supplies neither holdings nor cost basis.</small>
        <small v-else-if="holdingsSource !== basisSource" class="notice">
          This source supplies {{ source === basisSource ? 'cost basis' : 'holdings' }}. The two sources must agree on date, symbol and quantity to show basis.
        </small>
        <Button v-if="account.positions?.length" class="secondary" label="Start from current holdings" @click="copyPositions" />
        <fieldset v-for="(row, i) in rows" :key="i">
          <legend>Position {{ i + 1 }}</legend>
          <div class="fields">
            <label>Symbol<input v-model.trim="row.symbol" maxlength="32" required></label>
            <label>Quantity<input v-model.trim="row.quantity" inputmode="decimal" required></label>
            <label>Market value<input v-model.trim="row.value" inputmode="decimal"></label>
            <label>Cost basis<input v-model.trim="row.basis" inputmode="decimal"></label>
            <Button class="link" :label="'Remove ' + (i + 1)" @click="rows.splice(i, 1)" />
          </div>
        </fieldset>
        <label v-if="!rows.length" class="check"><input v-model="confirmedEmpty" type="checkbox" required> This statement has no positions.</label>
        <p v-if="error" role="alert" class="error">{{ error }}</p>
        <div class="actions">
          <Button class="secondary" label="Add position" :disabled="rows.length >= 500" @click="rows.push(blank())" />
          <Button type="submit" label="Save statement" :disabled="busy" />
        </div>
      </form>
    </details>
    <details v-if="account.statements.length">
      <summary>Original statements ({{ account.statements.length }})</summary>
      <div v-for="(statement, index) in account.statements" :key="index" class="entry">
        <h3>{{ statement.date }} · {{ sourceName(account, statement.sourceId) }}</h3>
        <small>Recorded {{ new Date(statement.observedAt).toLocaleString() }}</small>
        <p v-if="!statement.positions.length">No positions</p>
        <p v-for="row in statement.positions" :key="row.symbol">
          {{ row.symbol }} · {{ countLabel(row.quantity, 'unit') }} · {{ cash(row.value, account.currency) }} · Basis {{ cash(row.basis, account.currency) }}
        </p>
      </div>
    </details>
  </section>
</template>
