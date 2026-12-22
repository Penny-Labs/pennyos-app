<script setup lang="ts">
import type { RecordedHoldings } from '~/utils/portfolio'
import type { Account } from '~/utils/finance'
import type { ReportPeriod } from '~/utils/reports'

const props = defineProps<{ recorded: RecordedHoldings, period: ReportPeriod }>()
const book = useBook()
const open = ref('')
const price = shallowRef<{ symbol: string, account: Account }>()
const page = ref(1)
const size = ref(25)
const holdingId = useId()
const mix = computed(() => props.recorded.weights.size > 1
  ? props.recorded.holdings.map(h => ({ name: h.symbol, amount: h.value!, percentage: props.recorded.weights.get(h.symbol)! }))
  : [])
async function reveal(symbol: string) {
  const index = props.recorded.holdings.findIndex(h => h.symbol === symbol)
  page.value = Math.floor(index / size.value) + 1
  open.value = symbol
  await nextTick()
  document.getElementById(holdingId + '-' + symbol)?.focus()
}
const shown = computed(() => props.recorded.holdings.slice((page.value - 1) * size.value, page.value * size.value))
function money(amount: bigint | null) {
  return amount === null ? 'Unknown' : cash(fromCents(amount))
}
</script>

<template>
  <DistributionRing v-if="mix.length" title="Holdings allocation" caption="Positions" action-label="View positions for" :items="mix" interactive @select="reveal">
    <small>Statement values through {{ period.through }} · USD</small>
  </DistributionRing>
  <section class="panel stack consolidated" aria-label="Holdings by symbol">
    <div class="row">
      <div>
        <h2>Holdings by symbol</h2>
        <small>{{ recorded.missing.length || recorded.unknown ? 'Known subtotal' : 'Statement total' }} · {{ money(recorded.knownValue) }}{{ recorded.knownValue === null ? '' : ' USD' }}</small>
      </div>
      <button v-if="recorded.holdings.length" class="secondary" @click="downloadCSV(holdingCSV(recorded.holdings), 'holdings', period.through)">Export holdings CSV</button>
    </div>
    <PortfolioCoverage :recorded="recorded" />
    <small>Weights use the latest recorded positions through {{ period.through }}, including cash. Reported account balances can differ. Expand a symbol to check its accounts and dates.</small>
    <template v-if="recorded.holdings.length">
      <table>
        <caption class="sr-only">Combined positions in USD</caption>
        <thead>
          <tr><th>Symbol</th><th class="number">Value</th><th class="number basis">Cost basis</th><th class="number">Gain / loss</th></tr>
        </thead>
        <tbody>
          <template v-for="h in shown" :key="h.symbol">
            <tr>
              <td>
                <button :id="holdingId + '-' + h.symbol" type="button" class="link" :aria-expanded="open === h.symbol" @click="open = open === h.symbol ? '' : h.symbol">
                  <span aria-hidden="true">{{ open === h.symbol ? '−' : '+' }}</span> {{ h.symbol }}
                </button>
                <small>{{ countLabel(h.lots.length, 'account') }}</small>
              </td>
              <td class="number">
                {{ money(h.value) }}
                <small v-if="recorded.weights.size">{{ recorded.weights.get(h.symbol) }}%</small>
              </td>
              <td class="number basis">{{ h.symbol === 'CASH' ? '—' : money(h.basis) }}</td>
              <td class="number" :class="{ positive: h.gain !== null && h.gain > 0n }">
                {{ h.symbol === 'CASH' ? '—' : h.gain === null ? 'Unknown' : signedCash(fromCents(h.gain)) }}
              </td>
            </tr>
            <tr v-if="open === h.symbol" class="sources">
              <td colspan="4">
                <div v-for="{ account, position } in h.lots" :key="account.id" class="row">
                  <AccountIdentity :account="account">
                    <WorkspaceLink :to="book.link('accounts', { record: account.id })">{{ accountLabel(account) }}</WorkspaceLink>
                    <small>{{ account.positionsDate }} · {{ countLabel(position.quantity, 'unit') }}</small>
                  </AccountIdentity>
                  <div class="number">
                    {{ cash(position.value) }}
                    <small v-if="h.symbol !== 'CASH'">Basis · {{ position.basis === null ? 'Unknown' : cash(position.basis) }}</small>
                  </div>
                  <button v-if="h.symbol !== 'CASH'" class="link" :aria-label="'Price history for ' + h.symbol + ' in ' + accountLabel(account)" @click="price = { symbol: h.symbol, account }">Price history</button>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
      <PageControls v-model:page="page" v-model:size="size" name="Holding" :total="recorded.holdings.length" />
      <small>Unrealized gain or loss is the statement value minus the total recorded cost basis. Missing values or costs leave the result unknown. Cash has no gain calculation.</small>
    </template>
    <HoldingHistory v-if="price" :account="price.account" :period="period" :symbol="price.symbol" @close="price = undefined" />
  </section>
</template>

<style scoped>
.consolidated .sources { background: var(--raised); }
.consolidated .sources .row { padding: 8px 12px; }
.penny .consolidated td button.link { min-height: 36px; padding: 0; text-align: left; }
@media (max-width: 680px) {
  .consolidated .basis { display: none; }
  .consolidated th { width: calc(100% / 3); }
  .penny .consolidated :is(th,td) { padding-inline: 3px; font-size: 13px; }
  .consolidated .sources .row > div { flex-basis: 40%; }
}
</style>
