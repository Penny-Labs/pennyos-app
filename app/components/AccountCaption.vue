<script setup lang="ts">
const props = defineProps<{ accountId: string }>()
const book = useBook()
const account = computed(() => book.byId.value.get(props.accountId))
</script>

<template>
  <small class="account-caption">
    <BankIcon v-if="account?.institution" :name="account.institution" />
    <span>{{ book.accountName(accountId) }}<slot /></span>
  </small>
</template>

<style scoped>
.penny .account-caption { display: flex; align-items: flex-start; gap: 6px; --bank-size: 18px; }
</style>
