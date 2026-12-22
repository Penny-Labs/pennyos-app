<script setup lang="ts">
import Button from 'primevue/button'
import type { ReportPeriod } from '~/utils/reports'

const props = defineProps<{ period: ReportPeriod, page: string }>()
defineEmits<{ refresh: [] }>()
const book = useBook()
const route = useRoute()
const dialog = ref<HTMLDialogElement>()
const start = ref('')
const end = ref('')
const chosen = ref<string[]>([])
const summary = computed(() => {
  const ids = props.period.accountIds
  if (ids.length === book.accounts.value.length) return 'All accounts'
  return ids.length === 1 ? book.accountName(ids[0]!) : ids.length + ' accounts'
})

function open() {
  start.value = props.period.from
  end.value = props.period.through
  chosen.value = [...props.period.accountIds]
  dialog.value?.showModal()
}

function apply() {
  dialog.value?.close()
  book.go(props.page, {
    section: ['portfolio', 'net-worth'].includes(props.page) ? route.query.section : undefined,
    from: start.value, through: end.value, currency: props.period.currency === 'USD' ? undefined : props.period.currency,
    accounts: chosen.value.length === book.accounts.value.length ? undefined : chosen.value.join(','),
  })
}

function preset(months: number) {
  const today = todayUTC()
  const date = new Date(today + 'T00:00:00Z')
  date.setUTCDate(1)
  if (months === 0) date.setUTCMonth(0)
  else date.setUTCMonth(date.getUTCMonth() - (months - 1))
  start.value = date.toISOString().slice(0, 10)
  end.value = today
}

function lastMonth() {
  const date = new Date(todayUTC().slice(0, 8) + '01T00:00:00Z')
  date.setUTCDate(0)
  end.value = date.toISOString().slice(0, 10)
  start.value = end.value.slice(0, 8) + '01'
}
</script>

<template>
  <div class="row scope">
    <p>{{ period.from === '0001-01-01' ? 'All dates through' : period.from + ' –' }} {{ period.through }} UTC <span class="muted"> · {{ summary }} · {{ period.currency }}</span></p>
    <div class="actions">
      <Button class="link" label="Refresh" @click="$emit('refresh')" />
      <Button class="secondary" aria-haspopup="dialog" label="Dates and accounts" @click="open" />
      <slot />
    </div>
    <dialog ref="dialog" aria-labelledby="scope-title">
      <form class="form" @submit.prevent="apply">
        <h2 id="scope-title">Dates and accounts</h2>
        <div class="actions">
          <Button class="link" label="This month" @click="preset(1)" />
          <Button class="link" label="Last month" @click="lastMonth" />
          <Button v-if="page === 'transactions'" class="link" label="All dates" @click="start = '0001-01-01'; end = todayUTC()" />
          <Button class="link" label="Three months" @click="preset(3)" />
          <Button class="link" label="Year to date" @click="preset(0)" />
        </div>
        <div class="fields">
          <label>From<input v-model="start" type="date" required :max="end"></label>
          <label>Through<input v-model="end" type="date" required :min="start" :max="todayUTC()"></label>
        </div>
        <fieldset v-if="book.accounts.value.length > 1">
          <legend>Accounts in this report</legend>
          <div class="actions">
            <Button class="link" label="Select all" @click="chosen = book.accounts.value.map(a => a.id)" />
            <Button class="link" label="Clear selection" @click="chosen = []" />
          </div>
          <label v-for="item in book.accounts.value" :key="item.id" class="check">
            <input v-model="chosen" type="checkbox" :value="item.id">
            <BankIcon v-if="item.institution" :name="item.institution" />
            <span>{{ accountLabel(item) }}<small>{{ book.ownerName(item) }} · {{ item.currency }}{{ item.included ? '' : ' · Excluded from totals' }}</small></span>
          </label>
        </fieldset>
        <div class="actions">
          <Button type="submit" :disabled="book.accounts.value.length > 0 && !chosen.length" label="Apply filters" />
          <Button class="link" label="Cancel" @click="dialog?.close()" />
        </div>
      </form>
    </dialog>
  </div>
</template>

<style scoped>
.scope { border-block: 1px solid var(--line); padding-block: 10px; font-size: 14px; }
fieldset { max-height: 40dvh; overflow: auto; }
</style>
