<script setup lang="ts">
import Button from 'primevue/button'
import type { Account, AccountDetail } from '~/utils/finance'
import type { ChartPoint } from '~/utils/charts'
import type { ReportPeriod } from '~/utils/reports'

const props = defineProps<{ account: Account, symbol: string, period?: ReportPeriod }>()
defineEmits<{ close: [] }>()
const book = useBook()
const dialog = ref<HTMLDialogElement>()
const points = shallowRef<ChartPoint[]>()
const known = computed(() => points.value?.filter(p => p.value !== null) || [])
const error = ref('')
async function load() {
  error.value = ''
  try {
    const detail = await book.request<AccountDetail>('accounts/' + props.account.id)
    points.value = unitPrices(detail, props.symbol, props.period?.from || '', props.period?.through || todayUTC())
  }
  catch (e) {
    error.value = messageFor(e)
  }
}
onMounted(() => {
  dialog.value?.showModal()
  void load()
})
</script>

<template>
  <dialog ref="dialog" class="prices" aria-labelledby="holding-prices" @close="$emit('close')">
    <div class="stack">
      <div class="row">
        <h2 id="holding-prices">{{ symbol }} · Unit price</h2>
        <Button class="secondary" label="Close" @click="dialog?.close()" />
      </div>
      <p>{{ accountLabel(account) }}<template v-if="period"> · {{ period.from }} – {{ period.through }}</template></p>
      <div v-if="error" class="actions">
        <p role="alert" class="error">{{ error }}</p>
        <Button label="Retry" class="link" @click="load" />
      </div>
      <p v-else-if="!points" role="status">Loading statements…</p>
      <template v-else>
        <LazyHoldingChart v-if="known.length > 1" :points="points" :currency="account.currency" :symbol="symbol" />
        <p v-else class="notice">
          <template v-if="known.length">One recorded price · {{ cash(known[0]!.value, account.currency) }} on {{ known[0]!.date }}.</template>
          <template v-else>No prices available in this period.</template>
          Record position values and quantities on two dates to see a chart.
          <WorkspaceLink v-if="period" :to="book.link('accounts', { record: account.id })">Open account</WorkspaceLink>
        </p>
        <small>Statement value divided by units, rounded to cents. Prices come from the selected holdings source. No live quotes.<template v-if="known.length > 1"> Lines join consecutive statements with a known price.</template></small>
        <details v-if="points.length > 1">
          <summary>View statement prices</summary>
          <table>
            <thead><tr><th>Date</th><th class="number">Price per unit · {{ account.currency }}</th></tr></thead>
            <tbody>
              <tr v-for="point in points" :key="point.date">
                <td>{{ point.date }}</td><td class="number">{{ cash(point.value, account.currency) }}</td>
              </tr>
            </tbody>
          </table>
        </details>
      </template>
    </div>
  </dialog>
</template>

<style scoped>
.penny .prices { width: min(740px, 100% - 24px); }
@media (max-width: 700px) { .penny .prices { padding: 16px; } }
</style>
