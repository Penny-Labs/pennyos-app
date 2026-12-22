<script setup lang="ts">
import Button from 'primevue/button'
import type { CompositionLine } from '~/utils/reports'

const props = defineProps<{ snapshot?: CompositionLine[] }>()
const compact = computed(() => !!props.snapshot)
const { accounts, link, ownerName } = useBook()
const search = ref('')
const kind = ref('')
const order = ref('name')
const offset = ref(0)
const size = computed(() => compact.value ? 5 : 12)
const matches = computed(() => {
  if (props.snapshot) return props.snapshot.map(line => line.account)
  const items = accounts.value.filter(a => (!kind.value || a.kind === kind.value)
    && accountLabel(a).toLowerCase().includes(search.value.trim().toLowerCase()))
  return items.sort((a, b) => order.value === 'date' ? b.effective.localeCompare(a.effective) : accountLabel(a).localeCompare(accountLabel(b)))
})
const visible = computed(() => matches.value.slice(offset.value, offset.value + size.value))
watch([search, kind, order], () => { offset.value = 0 })
</script>

<template>
  <section class="panel stack" aria-labelledby="balances">
    <div class="row">
      <h2 id="balances">Account balances</h2>
      <div v-if="compact && matches.length" class="actions">
        <WorkspaceLink :to="link('net-worth')">Breakdown ({{ matches.length }})</WorkspaceLink>
        <WorkspaceLink :to="link('accounts')">Manage</WorkspaceLink>
      </div>
    </div>
    <div v-if="!compact && accounts.length" class="toolbar">
      <label>Find an account<input v-model="search" type="search" placeholder="Name or bank"></label>
      <label v-if="new Set(accounts.map(a => a.kind)).size > 1">Type
        <select v-model="kind">
          <option value="">All types</option>
          <option v-for="item in [...new Set(accounts.map(a => a.kind))]" :key="item" :value="item">{{ kinds[item] }}</option>
        </select>
      </label>
      <label v-if="accounts.length > 1">Sort by
        <select v-model="order">
          <option value="name">Name</option>
          <option value="date">Newest balance</option>
        </select>
      </label>
    </div>
    <template v-if="!accounts.length">
      <p>Start with a bank account, card, investment, asset or debt. You can add a balance later.</p>
      <WorkspaceLink :to="link('accounts', { record: 'new' })">Add your first account</WorkspaceLink>
    </template>
    <p v-else-if="!visible.length" role="status">No accounts match these filters.</p>
    <template v-else>
      <table>
        <caption class="sr-only">Account balances by currency and date</caption>
        <thead><tr><th>Account</th><th class="number">Balance</th></tr></thead>
        <tbody>
          <tr v-for="item in visible" :key="item.id">
            <td>
              <AccountIdentity :account="item">
                <WorkspaceLink :to="link('accounts', { record: item.id })">{{ accountLabel(item) }}</WorkspaceLink>
                <small>{{ kinds[item.kind] }} · {{ ownerName(item) }}{{ item.included ? '' : ' · Excluded' }}</small>
              </AccountIdentity>
            </td>
            <td class="number">
              {{ cash(item.balance, item.currency) }} {{ item.currency }}
              <small>{{ item.capabilities.debt ? 'Owed · ' : '' }}{{ item.effective || 'Undated' }}{{ item.stale ? ' · Stale' : '' }}</small>
            </td>
          </tr>
        </tbody>
      </table>
      <small v-if="compact && matches.length > size">Showing {{ visible.length }} of {{ matches.length }} balances. Open the breakdown to see all accounts.</small>
      <div v-if="!compact && matches.length > size" class="row">
        <Button label="Previous" class="secondary" :disabled="offset === 0" @click="offset -= size" />
        <span role="status">{{ offset + 1 }}–{{ offset + visible.length }} of {{ matches.length }}</span>
        <Button label="Next" class="secondary" :disabled="offset + size >= matches.length" @click="offset += size" />
      </div>
    </template>
  </section>
</template>
