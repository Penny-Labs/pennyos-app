<script setup lang="ts">
import type { SavingsGoal, Schedule, SaveSchedule } from '~/utils/schedule'

const props = defineProps<{ data: Schedule, busy: boolean, error: string, stale: boolean, save: SaveSchedule }>()
const emit = defineEmits<{ begin: [] }>()
const book = useBook()
const today = todayUTC()
const draft = ref<SavingsGoal>()
const remove = ref<SavingsGoal>()
const creating = computed(() => !props.data.goals.some(g => g.id === draft.value?.id))
const linked = computed(() => book.byId.value.get(draft.value?.accountId || ''))
const choices = computed(() => book.accounts.value.filter(a => a.kind === 'bank'))
const progress = computed(() => props.data.goals.map(goal => ({ goal, result: goalProgress(goal, book.byId.value, today) })))
function edit(goal?: SavingsGoal) {
  emit('begin')
  draft.value = goal ? { ...goal } : {
    id: crypto.randomUUID(), name: '', currency: 'USD', accountId: '', target: '', saved: '0.00', monthly: '0.00',
    by: monthRange(today, 11).through,
  }
}
async function apply(goal: SavingsGoal, deleting = false) {
  const goals = props.data.goals.filter(item => item.id !== goal.id)
  if (!deleting) goals.push(goal)
  if (await props.save({ ...props.data, goals })) draft.value = remove.value = undefined
}
</script>

<template>
  <div class="row">
    <p class="muted">Track a balance or record progress manually. Savings plans never move money.</p>
    <button :disabled="busy || stale" @click="edit()">New goal</button>
  </div>
  <section v-if="!progress.length" class="panel stack">
    <h2>What are you saving for?</h2>
    <p>Set an amount and a date to see how much you would need to put aside each month.</p>
  </section>
  <div v-else class="columns panels">
    <section v-for="{ goal, result } in progress" :key="goal.id" class="panel stack" :aria-label="goal.name">
      <div class="row"><h2>{{ goal.name }}</h2><small>By {{ goal.by }} · {{ goal.currency }}</small></div>
      <template v-if="result">
        <div>
          <strong class="saved">{{ cash(fromCents(result.saved), goal.currency) }}</strong> of {{ cash(goal.target, goal.currency) }}
          <progress :value="Math.min(100, Math.max(0, ratio(result.saved, result.target)))" max="100" :aria-label="goal.name" />
          <small>{{ result.account ? accountLabel(result.account) + ' · As of ' + result.account.effective + (result.account.stale ? ' · Stale' : '') : 'Manually recorded' }}</small>
        </div>
        <strong v-if="result.remaining === 0n" class="positive">Goal reached</strong>
        <template v-else>
          <div class="row"><span>Remaining</span><strong>{{ cash(fromCents(result.remaining), goal.currency) }}</strong></div>
          <template v-if="goal.by >= today">
            <div class="row"><span>Planned per month</span><strong>{{ cash(goal.monthly, goal.currency) }}</strong></div>
            <div class="row"><span>Needed per month</span><strong>{{ cash(fromCents(result.required), goal.currency) }}</strong></div>
            <p :class="result.onTrack ? 'positive' : 'notice'">{{ result.onTrack ? 'On track at the planned amount' : 'The current plan falls short.' }}</p>
            <small>One contribution per calendar month, starting this month. No interest assumed.</small>
          </template>
          <p v-else class="notice">Your target date has passed. Review the remaining amount or change the date.</p>
        </template>
      </template>
      <p v-else class="notice">This account has no available balance in the selected view.</p>
      <div class="actions">
        <button class="secondary" :disabled="busy || stale" @click="edit(goal)">Edit goal</button>
        <button class="link danger" :disabled="busy || stale" @click="emit('begin'); remove = goal">Delete</button>
      </div>
    </section>
  </div>
  <EditDialog v-if="draft" :title="creating ? 'New savings goal' : 'Edit goal'" :busy="busy" :error="error" submit="Save goal" :disabled="stale" @confirm="apply(draft)" @cancel="draft = undefined">
    <label>Goal name<input v-model.trim="draft.name" required maxlength="100"></label>
    <label>Track progress
      <select v-model="draft.accountId" @change="draft.currency = linked?.currency ?? draft.currency">
        <option value="">Enter amount saved</option>
        <option v-for="a in choices" :key="a.id" :value="a.id">{{ accountLabel(a) }} · {{ a.currency }}</option>
      </select>
    </label>
    <small v-if="linked">The full dated balance is compared with this goal. It is not reserved for this purpose.</small>
    <div class="fields">
      <label>Target amount<input v-model.trim="draft.target" required inputmode="decimal" pattern="[0-9]{1,16}([.][0-9]{1,2})?"></label>
      <label>Currency<select v-model="draft.currency" :disabled="!!linked"><option v-for="c in currencies" :key="c">{{ c }}</option></select></label>
    </div>
    <label v-if="!linked">Amount saved<input v-model.trim="draft.saved" required inputmode="decimal" pattern="[0-9]{1,16}([.][0-9]{1,2})?"></label>
    <label>Monthly contribution<input v-model.trim="draft.monthly" required inputmode="decimal" pattern="[0-9]{1,16}([.][0-9]{1,2})?"></label>
    <label>Target date<input v-model="draft.by" type="date" required></label>
  </EditDialog>
  <ConfirmRemoval v-if="remove" title="Delete goal?" action="Delete goal" :busy="busy" :error="error" @cancel="remove = undefined" @confirm="apply(remove, true)">
    <p>Delete {{ remove.name }} and its progress? Account balances won’t change.</p>
  </ConfirmRemoval>
</template>

<style scoped>
.saved { font-size: 24px; letter-spacing: -.02em; }
progress { display: block; margin-block: 12px; width: 100%; accent-color: var(--green); height: 12px; }
</style>
