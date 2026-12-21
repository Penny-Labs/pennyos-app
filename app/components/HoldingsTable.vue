<script setup lang="ts">
import type { Account } from '~/utils/finance'
defineProps<{ account: Account }>()
</script>

<template>
  <p v-if="account.positions === null">No position statement available.</p>
  <template v-else>
    <p class="muted">{{ account.positionsDate }} · {{ account.currency }}</p>
    <p v-if="!account.positions.length">The statement shows no positions.</p>
    <table v-else>
      <caption class="sr-only">{{ account.name }} holdings</caption>
      <thead><tr><th>Holding</th><th class="number">Value</th><th class="number">Basis</th></tr></thead>
      <tbody>
        <tr v-for="position in account.positions" :key="position.symbol">
          <td>{{ position.symbol }}<small>{{ countLabel(position.quantity, 'unit') }}</small></td>
          <td class="number">{{ cash(position.value, account.currency) }}</td>
          <td class="number">{{ cash(position.basis, account.currency) }}</td>
        </tr>
      </tbody>
    </table>
  </template>
</template>
