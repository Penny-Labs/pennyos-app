<script setup lang="ts">
import type { Account } from '~/utils/finance'

const props = defineProps<{ account?: Account, disabled?: boolean }>()
const book = useBook()
const archived = shallowRef<Account[]>([])
const busy = ref(false)
const confirm = ref(false)
const error = ref('')

async function load() {
  error.value = ''
  try {
    archived.value = await book.request<Account[]>('accounts/archived')
  }
  catch (e) { error.value = messageFor(e) }
}
async function change(account: Account) {
  if (busy.value) return
  error.value = ''
  busy.value = true
  try {
    const action = props.account ? 'archive' : 'restore'
    await book.request('accounts/' + account.id + '/' + action, {})
    await book.go('accounts', { record: props.account ? undefined : account.id, accounts: undefined })
  }
  catch (e) { error.value = messageFor(e) }
  finally { busy.value = false }
}
onMounted(() => { if (!props.account) void load() })
</script>

<template>
  <template v-if="account">
    <button type="button" class="link danger" :disabled="disabled || busy" @click="error = ''; confirm = true">Archive account</button>
    <EditDialog v-if="confirm" :title="'Archive ' + accountLabel(account) + '?'" :error="error" :busy="busy" danger submit="Archive account" @cancel="confirm = false" @confirm="change(account)">
      <p>This removes the account, its activity, rules and imports from active lists and all reporting periods. Restore the account from Accounts to bring everything back.</p>
    </EditDialog>
  </template>
  <section v-else-if="archived.length || error" class="panel stack" aria-label="Archived accounts">
    <h2>Archived accounts</h2>
    <div v-if="error" class="row"><p role="alert" class="error">{{ error }}</p><button class="link" @click="load">Reload archive</button></div>
    <small v-if="archived.length">Restoring an account includes its history in reports again.</small>
    <div v-for="item in archived" :key="item.id" class="row entry">
      <AccountIdentity :account="item">
        {{ accountLabel(item) }}
        <small>{{ kinds[item.kind] }} · {{ book.ownerName(item) }} · {{ item.currency }}</small>
      </AccountIdentity>
      <button class="secondary" :aria-label="'Restore ' + accountLabel(item)" :disabled="busy" @click="change(item)">Restore</button>
    </div>
  </section>
</template>
