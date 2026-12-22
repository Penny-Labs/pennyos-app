<script setup lang="ts">
import type { Account } from '~/utils/finance'

defineProps<{ account?: Pick<Account, 'institution'> }>()
</script>

<template>
  <div class="account-identity">
    <BankIcon v-if="account?.institution" :name="account.institution" />
    <div><slot /></div>
  </div>
</template>

<style scoped>
.account-identity { display: flex; align-items: center; gap: 10px; min-width: 0; }
.account-identity > div { min-width: 0; text-wrap: balance; }
@media (max-width: 420px) {
  .account-identity { --bank-size: 26px; gap: 7px; }
}
</style>
