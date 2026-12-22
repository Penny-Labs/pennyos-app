<script setup lang="ts">
import type { RecordedHoldings, TargetMix, TargetWeight } from '~/utils/portfolio'

const props = defineProps<{ recorded: RecordedHoldings, allAccounts: boolean }>()
const book = useBook()
const plan = shallowRef<TargetMix>()
const busy = ref(false)
const stale = ref(false)
const error = ref('')
const message = ref('')
const editing = ref(false)
const clearing = ref(false)
const options = useId()
let next = 0
function line(target: TargetWeight = { symbol: '', percent: '' }) {
  return { key: next++, ...target }
}
const draft = ref<ReturnType<typeof line>[]>([])
const total = computed(() => draft.value.reduce((sum, t) => sum + (amountInput(t.percent) ?? 0n), 0n))
const duplicate = computed(() => {
  const names = draft.value.map(t => t.symbol.toUpperCase()).filter(Boolean)
  return new Set(names).size !== names.length
})
const valid = computed(() => !duplicate.value && total.value === 10000n
  && draft.value.every(t => t.symbol && (amountInput(t.percent) ?? 0n) > 0n))
const comparison = computed(() => plan.value?.targets.length && props.recorded.weights.size
  ? compareWeights(props.recorded.weights, plan.value.targets) : [])
const basic = computed(() => Array.from(props.recorded.weights, ([symbol, percent]) => ({ symbol, percent }))
  .filter(t => t.percent !== '0.00'))

async function load() {
  busy.value = true
  error.value = message.value = ''
  try {
    plan.value = await book.request<TargetMix>('portfolio-targets')
    stale.value = false
  }
  catch (e) { error.value = messageFor(e) }
  finally { busy.value = false }
}

function edit(initial: TargetWeight[]) {
  error.value = message.value = ''
  draft.value = initial.length ? initial.map(line) : [line()]
  editing.value = true
}

function close() {
  editing.value = clearing.value = false
  if (!stale.value) error.value = ''
}

async function save() {
  if (busy.value || stale.value || !plan.value || (!clearing.value && !valid.value)) return
  busy.value = true
  error.value = message.value = ''
  try {
    const targets = clearing.value ? [] : draft.value.map(({ symbol, percent }) => ({ symbol, percent }))
    plan.value = await book.request<TargetMix>('portfolio-targets', { version: plan.value.version, targets }, 'PUT')
    message.value = clearing.value ? 'Target mix removed.' : 'Target mix saved.'
    close()
  }
  catch (e) {
    stale.value = e instanceof ApiError && e.status === 409
    error.value = stale.value ? 'The target mix changed. Reload the latest mix before editing.' : messageFor(e)
    if (stale.value) clearing.value = false
  }
  finally { busy.value = false }
}
onMounted(() => { if (props.allAccounts) void load() })
</script>

<template>
  <section class="panel stack targets" aria-label="Target mix">
    <div class="row">
      <h2>Target mix</h2>
      <div v-if="plan && !stale" class="actions">
        <button v-if="plan.targets.length" class="link danger" @click="clearing = true">Clear targets</button>
        <button v-if="!plan.targets.length && basic.length" class="secondary" @click="edit(basic)">Start from holdings</button>
        <button @click="edit(plan.targets)">{{ plan.targets.length ? 'Edit targets' : 'Set targets' }}</button>
      </div>
    </div>
    <p v-if="message" role="status">{{ message }}</p>
    <small>Compare recorded weights with your plan for all included USD investments in this view. Saving a mix never changes positions or places orders.</small>
    <template v-if="!allAccounts">
      <p>The account filter leaves out part of this portfolio.</p>
      <WorkspaceLink :to="book.link('portfolio', { accounts: undefined, section: 'targets' })">Use all investment accounts</WorkspaceLink>
    </template>
    <div v-else-if="error && !editing && !clearing" class="actions">
      <p role="alert" class="error">{{ error }}</p>
      <button class="secondary" :disabled="busy" @click="load">Reload target mix</button>
    </div>
    <p v-else-if="!plan" role="status">Loading target mix…</p>
    <template v-else>
      <PortfolioCoverage :recorded="recorded" />
      <p v-if="!plan.targets.length">Choose symbols and percentages that add up to 100%. You can include cash or a symbol you haven’t recorded yet.</p>
      <template v-else-if="comparison.length">
        <table>
          <caption class="sr-only">Recorded and target percentages</caption>
          <thead><tr><th>Symbol</th><th class="number">Recorded</th><th class="number">Target</th><th class="number">Gap</th></tr></thead>
          <tbody>
            <tr v-for="row in comparison" :key="row.symbol">
              <td>{{ row.symbol }}</td>
              <td class="number">{{ row.current }}%<div class="weight" aria-hidden="true"><span :style="{ width: row.current + '%' }" /></div></td>
              <td class="number">{{ row.target }}%<div class="weight target" aria-hidden="true"><span :style="{ width: row.target + '%' }" /></div></td>
              <td class="number">{{ cents(row.difference) > 0n ? '+' : '' }}{{ row.difference }}</td>
            </tr>
          </tbody>
        </table>
        <small>Gap is the recorded weight minus the target, in percentage points. A symbol outside the plan has a target of 0%.</small>
      </template>
      <div v-for="t in comparison.length ? [] : plan.targets" :key="t.symbol" class="row entry">
        <span>{{ t.symbol }}</span><strong>{{ t.percent }}%</strong>
      </div>
    </template>
  </section>
  <EditDialog
    v-if="editing" title="Set target mix" :busy="busy" :disabled="!valid || stale" :error="error"
    submit="Save target mix" @confirm="save" @cancel="close">
    <small>Enter a positive share for each symbol. Use CASH for cash held in these accounts.</small>
    <datalist :id="options">
      <option v-for="h in recorded.holdings" :key="h.symbol" :value="h.symbol" />
    </datalist>
    <div v-for="(t, index) in draft" :key="t.key" class="target-row">
      <label>Symbol {{ index + 1 }}<input v-model.trim="t.symbol" required maxlength="32" :list="options" :disabled="busy"></label>
      <label>Percent {{ index + 1 }}<input v-model.trim="t.percent" required inputmode="decimal" :disabled="busy"></label>
      <button v-if="draft.length > 1" type="button" class="link" :aria-label="'Remove target ' + (index + 1)" :disabled="busy" @click="draft.splice(index, 1)">Remove</button>
    </div>
    <div class="row">
      <button class="link" type="button" :disabled="busy" @click="draft.push(line())">Add symbol</button>
      <span role="status">Allocated {{ fromCents(total) }}% of 100%</span>
    </div>
    <small v-if="duplicate" class="error" role="alert">Use each symbol only once.</small>
    <small v-else-if="draft.some(t => t.percent && (amountInput(t.percent) ?? 0n) <= 0n)" role="alert" class="error">Use positive percentages with up to two decimal places.</small>
  </EditDialog>
  <ConfirmRemoval
    v-if="clearing" title="Clear this target mix?" action="Clear target mix" :busy="busy" :error="error"
    @cancel="close" @confirm="save">
    <p>Your holdings, balances and activity will stay unchanged.</p>
  </ConfirmRemoval>
</template>

<style scoped>
.target-row { display: grid; gap: 10px; align-items: end; grid-template-columns: minmax(0, 1fr) minmax(0, .8fr) auto; }
.target-row label { min-width: 0; }
.weight { height: 5px; background: var(--line); margin-block: 6px; border-radius: 3px; overflow: hidden; }
.weight span { display: block; height: 100%; background: var(--green); }
.weight.target span { background: var(--muted); }
@media (max-width: 440px) {
  .target-row { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 3px 10px; }
  .target-row button { justify-self: start; }
  .penny .targets :is(th, td) { font-size: 12px; padding-inline: 4px; }
}
</style>
