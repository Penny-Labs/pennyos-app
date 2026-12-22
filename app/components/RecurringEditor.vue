<script setup lang="ts">
import type { RecurringItem, RecurringSeries } from '~/utils/schedule'
const props = defineProps<{ item: RecurringItem, history?: RecurringSeries, busy: boolean, error: string, stale: boolean, creating: boolean }>()
defineEmits<{ save: [item: RecurringItem], close: [], remove: [] }>()
const book = useBook()
const draft = ref({ ...props.item })
const account = computed(() => book.byId.value.get(draft.value.accountId))
const latest = computed(() => props.history?.history[0])
watch(() => draft.value.kind, (kind) => {
  if (kind === 'income') draft.value.review = ''
})
</script>

<template>
  <EditDialog
    :title="creating ? 'Add recurring item' : 'Edit recurring item'" submit="Save recurring item"
    :busy="busy" :error="error" :disabled="stale" @confirm="$emit('save', draft)" @cancel="$emit('close')"
  >
    <p v-if="creating && draft.match" class="notice">Check the amount, frequency and first date. Saving adds a reminder and keeps the original transaction.</p>
    <label>Name<input v-model.trim="draft.name" required maxlength="240"></label>
    <div class="fields">
      <label>Type<select v-model="draft.kind">
        <option v-for="(label,key) in recurringKinds" :key="key" :value="key">{{ label }}</option>
      </select></label>
      <label>Status<select v-model="draft.status">
        <option value="active">Active</option><option value="paused">Paused</option>
        <option value="cancelled">Cancelled</option><option v-if="draft.match" value="dismissed">Dismissed</option>
      </select></label>
    </div>
    <label>Account
      <select v-model="draft.accountId" @change="draft.currency = account?.currency ?? draft.currency; draft.match = ''">
        <option value="">No account</option>
        <option v-for="a in book.accounts.value.filter(a => a.capabilities.activity)" :key="a.id" :value="a.id">{{ accountLabel(a) }} · {{ a.currency }}</option>
      </select>
    </label>
    <div class="fields">
      <label>Amount<input v-model.trim="draft.amount" inputmode="decimal" required pattern="[0-9]{1,16}([.][0-9]{1,2})?"></label>
      <label>Currency<select v-model="draft.currency" :disabled="!!account"><option v-for="c in currencies" :key="c">{{ c }}</option></select></label>
    </div>
    <div v-if="history && matchesSeries(draft, history)" class="notice">
      <strong>Matching transactions</strong>
      <small v-for="point in history.history" :key="point.entryId">
        <WorkspaceLink :to="book.link('transactions', { from: point.date, through: point.date, accounts: history.accountId, currency: history.currency, entry: point.entryId })">{{ point.date }} · {{ cash(point.amount, history.currency) }}</WorkspaceLink>
      </small>
      <small v-if="latest && latest.date > draft.paidThrough">The schedule uses the latest matching payment on {{ latest.date }}.</small>
      <button v-if="latest && latest.amount !== draft.amount" class="link" type="button" @click="draft.amount = latest.amount">Use latest amount</button>
    </div>
    <div class="fields">
      <label>First scheduled date<input v-model="draft.start" type="date" required></label>
      <label>Frequency<select v-model="draft.frequency"><option v-for="(label,key) in frequencies" :key="key" :value="key">{{ label }}</option></select></label>
    </div>
    <div class="fields">
      <label>Paid through<input v-model="draft.paidThrough" type="date" :max="todayUTC()"></label>
      <label>Remind me (days before)<input v-model.number="draft.reminder" type="number" min="0" max="60" required></label>
    </div>
    <label v-if="draft.kind !== 'income'">Follow-up
      <select v-model="draft.review">
        <option value="">None</option>
        <option v-for="(label,key) in reviews" :key="key" :value="key">{{ label }}</option>
      </select>
    </label>
    <p v-if="draft.review === 'cancel'" class="notice">Cancel with your provider. Save the confirmation in Notes, then mark this item cancelled.</p>
    <p v-if="draft.review === 'negotiate'" class="notice">Compare recent charges with your plan, ask the provider for a lower rate and record the outcome here.</p>
    <label>Notes<textarea v-model.trim="draft.notes" maxlength="1000" rows="2" /></label>
    <small>Reminders appear in PennyOS. This changes only your schedule. It won’t pay a bill or contact a provider.</small>
    <button v-if="!creating" type="button" class="link danger" :disabled="busy" @click="$emit('remove')">Remove from schedule</button>
  </EditDialog>
</template>
