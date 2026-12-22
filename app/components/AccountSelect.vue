<script setup lang="ts">
import type { Account } from '~/utils/finance'

defineOptions({ inheritAttrs: false })
const id = defineModel<string>({ required: true })
const props = defineProps<{ accounts: Account[] }>()
const selected = computed(() => props.accounts.find(a => a.id === id.value))
</script>

<template>
  <span class="account-select">
    <BankIcon v-if="selected?.institution" :name="selected.institution" />
    <select v-model="id" v-bind="$attrs">
      <slot />
      <option v-for="account in accounts" :key="account.id" :value="account.id">{{ accountLabel(account) }} · {{ account.currency }}</option>
    </select>
  </span>
</template>

<style scoped>
.account-select { position: relative; min-width: 0; }
.bank-icon { position: absolute; top: 50%; left: 9px; transform: translateY(-50%); pointer-events: none; --bank-size: 26px; }
.penny .bank-icon + select { padding-left: 44px; }
</style>
