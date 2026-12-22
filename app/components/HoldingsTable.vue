<script setup lang="ts">
import Button from 'primevue/button'
import type { ReportPeriod } from '~/utils/reports'
import type { Account } from '~/utils/finance'
defineProps<{ account: Account, period?: ReportPeriod }>()
const selected = ref('')
</script>

<template>
  <p v-if="account.positions === null">No position statement available.</p>
  <template v-else>
    <p class="muted">{{ account.positionsDate }} · {{ account.currency }}</p>
    <p v-if="!account.positions.length">The statement shows no positions.</p>
    <table v-else>
      <caption class="sr-only">{{ accountLabel(account) }} holdings</caption>
      <thead><tr><th>Holding</th><th class="number">Value</th><th class="number">Basis</th></tr></thead>
      <tbody>
        <tr v-for="position in account.positions" :key="position.symbol">
          <td>
            <template v-if="position.symbol === 'CASH'">CASH</template>
            <Button v-else class="link" :label="position.symbol" :aria-label="'View ' + position.symbol + ' price history'" @click="selected = position.symbol" />
            <small>{{ countLabel(position.quantity, 'unit') }}</small>
          </td>
          <td class="number">{{ cash(position.value, account.currency) }}</td>
          <td class="number">{{ cash(position.basis, account.currency) }}</td>
        </tr>
      </tbody>
    </table>
    <HoldingHistory v-if="selected" :symbol="selected" :account="account" :period="period" @close="selected = ''" />
  </template>
</template>
