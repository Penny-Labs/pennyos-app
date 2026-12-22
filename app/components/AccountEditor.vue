<script setup lang="ts">
import Button from 'primevue/button'
import type { Account, AccountInput, Kind } from '~/utils/finance'

const props = defineProps<{ account?: Account }>()
const book = useBook()
const original = props.account
const household = book.workspace.features.household
const personalView = book.selected.includes('personal')
const homeView = book.selected.includes('household')
const businesses = computed(() => book.businesses.value.filter(b => original || book.selected.includes(b.id)))
const initialBusiness = personalView || homeView ? undefined : businesses.value[0]?.id
const input = reactive<AccountInput>({
  name: original?.name ?? '', institution: original?.institution ?? '',
  kind: original?.kind ?? 'bank', currency: original?.currency ?? 'USD',
  owner: original?.owner ?? (initialBusiness ? 'business' : personalView ? 'personal' : 'household'), method: original?.method ?? 'reported',
  businessId: original?.businessId ?? initialBusiness, included: original?.included ?? true, embeddedIn: original?.embeddedIn,
})
const institutionList = useId()
const showInstitution = computed(() => !!original?.institution || !['asset', 'property', 'ownership'].includes(input.kind))
const institutions = computed(() => [...new Set(book.accounts.value.flatMap(a => a.institution ? [a.institution] : []))].sort())
const debt = computed(() => ['card', 'loan', 'liability'].includes(input.kind))
const investments = computed(() => ['brokerage', 'retirement', 'hsa'].includes(input.kind))
const availableKinds = computed(() => (Object.keys(kinds) as Kind[]).filter(kind => kind !== 'ownership' || (personalView && book.businesses.value.length > 0)))
const equity = computed(() => book.accounts.value.filter(a => !a.capabilities.debt && a.currency === input.currency
  && a.owner === input.owner && a.businessId === input.businessId && a.method === 'reported' && a.kind !== 'ownership'))
const date = ref(todayUTC())
const amount = ref('')
const error = ref('')
const busy = ref(false)
watch(() => input.kind, () => {
  if (input.kind === 'ownership') {
    input.owner = 'personal'
    input.businessId = book.businesses.value[0]?.id
  }
  else if (input.owner !== 'business') input.businessId = undefined
  input.method = 'reported'
  input.embeddedIn = undefined
})

function changeOwner(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  input.embeddedIn = undefined
  if (value === 'personal' || value === 'joint' || value === 'household') {
    input.owner = value
    input.businessId = undefined
  }
  else {
    input.owner = 'business'
    input.businessId = value
  }
}

async function save() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const institution = showInstitution.value && input.institution !== (original?.institution ?? '') ? input.institution : undefined
    const account = { ...input, institution }
    if (original) {
      await book.request('accounts/' + original.id, account, 'PUT')
      await book.go('accounts', { accounts: undefined, views: input.owner === 'business' ? input.businessId : input.owner === 'joint' ? 'personal' : input.owner })
    }
    else {
      const opening = amount.value && input.method === 'reported' ? { amount: amount.value, date: date.value } : undefined
      const created = await book.request<Account>('accounts', { ...account, opening })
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
    <div :class="{ columns: showInstitution }">
      <label>Account name
        <input v-model.trim="input.name" maxlength="120" placeholder="e.g. Checking" required>
      </label>
      <label v-if="showInstitution">
        <span>Bank or institution <span class="muted">(optional)</span></span>
        <input v-model.trim="input.institution" :list="institutionList" maxlength="120" placeholder="e.g. Wells Fargo">
        <datalist :id="institutionList">
          <option v-for="name in institutions" :key="name" :value="name" />
        </datalist>
      </label>
    </div>
    <div class="columns">
      <label>Account type
        <select v-model="input.kind" :disabled="!!original">
          <option v-for="key in availableKinds" :key="key" :value="key">{{ kinds[key] }}</option>
        </select>
      </label>
      <label>Currency
        <select v-model="input.currency" :disabled="!!original" @change="input.embeddedIn = undefined">
          <option v-for="currency in currencies" :key="currency">{{ currency }}</option>
        </select>
      </label>
    </div>
    <label v-if="input.kind === 'ownership'">Business interest
      <select v-model="input.businessId" required>
        <option v-for="b in book.businesses.value" :key="b.id" :value="b.id">{{ b.name }}</option>
      </select>
      <small>Enter the value of your own stake. In combined views the business accounts replace this value.</small>
    </label>
    <label v-else-if="household || businesses.length">Financial owner
      <select :value="input.businessId ?? input.owner" @change="changeOwner">
        <option v-if="original || personalView" value="personal">Personal</option>
        <option v-if="household && (original || homeView)" value="household">Household</option>
        <option v-if="household && (original || personalView || homeView)" value="joint">Joint · Personal and Household</option>
        <option v-for="b in businesses" :key="b.id" :value="b.id">{{ b.name }} · Business</option>
      </select>
      <small v-if="original">Changing the owner moves this account and its full activity history.</small>
    </label>
    <label v-if="investments">Account value
      <select v-model="input.method">
        <option value="reported">Reported equity</option>
        <option value="components">Sum of holdings including cash</option>
      </select>
    </label>
    <div v-if="!original && input.method === 'reported'" class="columns panels">
      <label>{{ debt ? 'Amount owed' : 'Opening balance' }}
        <input v-model.trim="amount" inputmode="decimal" placeholder="Unknown">
        <small>{{ debt ? 'Enter a positive amount.' : 'Leave blank if unknown.' }}</small>
      </label>
      <label>Valuation date<input v-model="date" type="date" :max="todayUTC()" :required="!!amount"></label>
    </div>
    <label v-if="debt && equity.length">Already deducted from
      <select v-model="input.embeddedIn">
        <option :value="undefined">None · subtract this debt separately</option>
        <option v-for="parent in equity" :key="parent.id" :value="parent.id">{{ accountLabel(parent) }}</option>
      </select>
      <small>Select an asset only if its reported equity already deducts this debt.</small>
    </label>
    <label class="check"><input v-model="input.included" type="checkbox"> Include in financial summaries</label>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="actions">
      <Button :label="busy ? 'Saving…' : original ? 'Save account' : 'Create account'" type="submit" :disabled="busy || !input.name" />
      <WorkspaceLink v-if="!original && !busy" :to="book.link('accounts')">Cancel</WorkspaceLink>
    </div>
  </form>
</template>
