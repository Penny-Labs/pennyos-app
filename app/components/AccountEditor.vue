<script setup lang="ts">
import Button from 'primevue/button'
import type { Account, AccountInput, Kind } from '~/utils/finance'

const props = defineProps<{ account?: Account }>()
const book = useBook()
const original = props.account
const input = reactive<AccountInput>({
  name: original?.name ?? '', kind: original?.kind ?? 'bank', currency: original?.currency ?? 'USD',
  owner: original?.owner ?? 'personal', method: original?.method ?? 'reported',
  businessId: original?.businessId, included: original?.included ?? true, embeddedIn: original?.embeddedIn,
})
const debt = computed(() => ['card', 'loan', 'liability'].includes(input.kind))
const investments = computed(() => ['brokerage', 'retirement', 'hsa'].includes(input.kind))
const availableKinds = computed(() => (Object.keys(kinds) as Kind[]).filter(kind => kind !== 'ownership'))
const equity = computed(() => book.accounts.value.filter(a => !a.capabilities.debt && a.currency === input.currency
  && a.owner === input.owner && a.businessId === input.businessId && a.method === 'reported' && a.kind !== 'ownership'))
const date = ref(todayUTC())
const amount = ref('')
const error = ref('')
const busy = ref(false)
watch(() => input.kind, () => {
  input.method = 'reported'
  input.embeddedIn = undefined
})

async function save() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    if (original) {
      await book.request('accounts/' + original.id, input, 'PUT')
      await book.go('accounts')
    }
    else {
      const opening = amount.value && input.method === 'reported' ? { amount: amount.value, date: date.value } : undefined
      const created = await book.request<Account>('accounts', { ...input, opening })
      await book.go('accounts', { record: created.id })
    }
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
  <form class="panel form editor" @submit.prevent="save">
    <h2>{{ original ? 'Edit account' : 'Add account' }}</h2>
    <label>Account name
      <input v-model.trim="input.name" maxlength="120" required>
    </label>
    <div class="columns">
      <label>Account type
        <select v-model="input.kind" :disabled="!!original">
          <option v-for="key in availableKinds" :key="key" :value="key">{{ kinds[key] }}</option>
        </select>
      </label>
      <label>Currency
        <select v-model="input.currency" :disabled="!!original" @change="input.embeddedIn = undefined">
          <option v-for="currency in ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'CHF']" :key="currency">{{ currency }}</option>
        </select>
      </label>
    </div>
    <label v-if="investments">Account value
      <select v-model="input.method">
        <option value="reported">Reported equity</option>
        <option value="components">Sum of holdings including cash</option>
      </select>
    </label>
    <div v-if="!original && input.method === 'reported'" class="columns">
      <label>{{ debt ? 'Amount owed' : 'Opening balance' }}
        <input v-model.trim="amount" inputmode="decimal" placeholder="Unknown">
        <small>{{ debt ? 'Enter a positive amount.' : 'Leave blank if unknown.' }}</small>
      </label>
      <label>Valuation date<input v-model="date" type="date" :max="todayUTC()" :required="!!amount"></label>
    </div>
    <label v-if="debt && equity.length">Already deducted from
      <select v-model="input.embeddedIn">
        <option :value="undefined">None · subtract this debt separately</option>
        <option v-for="parent in equity" :key="parent.id" :value="parent.id">{{ parent.name }}</option>
      </select>
      <small>Select an asset only if its reported equity already deducts this debt.</small>
    </label>
    <label class="check"><input v-model="input.included" type="checkbox"> Include in financial summaries</label>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="actions">
      <Button :label="original ? 'Save account' : 'Create account'" type="submit" :disabled="busy || !input.name" />
      <NuxtLink v-if="!original" :to="book.link('accounts')">Cancel</NuxtLink>
    </div>
  </form>
</template>
