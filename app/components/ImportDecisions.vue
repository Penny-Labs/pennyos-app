<script setup lang="ts">
import Button from 'primevue/button'
import type { ImportRow } from '~/utils/activity'

defineProps<{ rows: ImportRow[], preview: boolean, busy: boolean }>()
defineEmits<{ edit: [index: number], open: [id: string] }>()
const titles = { error: 'Check row', insert: 'New', update: 'Update', duplicate: 'Duplicate' }
const table = ref<HTMLTableElement>()
defineExpose({
  focus() {
    table.value?.focus({ preventScroll: true })
    table.value?.scrollIntoView({ block: 'start' })
  },
})
</script>

<template>
  <table ref="table" tabindex="-1" :aria-busy="busy" class="decisions">
    <caption class="sr-only">Statement transactions and classifications</caption>
    <thead><tr><th>Transaction</th><th>Classification and category</th><th class="number">Amount</th></tr></thead>
    <tbody>
      <tr v-for="(row, index) in rows" :key="row.line">
        <td class="identity">
          <Button v-if="row.transactionId" :disabled="busy" class="link" :label="row.entry.description" @click="$emit('open', row.transactionId)" />
          <template v-else>{{ row.entry.description }}</template>
          <small>{{ row.entry.date }} · Line {{ row.line }}</small>
          <details>
            <summary>Source values</summary>
            <small>{{ originalValues(row.original) }}</small>
            <small v-if="row.original.externalId">Transaction ID · {{ row.entry.externalId }}</small>
            <small v-else>PennyOS generated a matching ID for this row.</small>
            <small v-if="row.previousRevision">Prior revision {{ row.previousRevision }}</small>
            <small v-if="row.entry.basis">Basis {{ cash(row.entry.basis, row.entry.currency) }}</small>
            <small v-if="row.rule">Rule at preview · {{ ruleNames(row.rule) }}</small>
          </details>
        </td>
        <td class="classification">
          <span>{{ classificationLabel(previewClass(row)) }}</span>
          <small v-if="previewClass(row).reference">Reference {{ previewClass(row).reference }}</small>
          <small v-if="row.manualName">Personal display name kept</small>
          <small v-else-if="row.rule?.rename">Name at preview · {{ row.rule.rename }}</small>
          <small v-if="row.manualIgnore">Personal reporting choice kept</small>
          <small v-else-if="row.rule?.ignore">Ignored in reports at preview</small>
          <small v-if="row.manualTags">Personal tags kept</small>
          <small v-else-if="row.rule?.tags?.length">Tags at preview · {{ row.rule.tags.join(', ') }}</small>
          <small v-if="row.split?.needsReview" class="error">{{ preview ? 'Amount or type changed. Review the split after applying.' : 'This import changed a split. Check the current transaction.' }}</small>
          <small v-else-if="row.split">Split kept · {{ row.split.parts.map(p => p.category).join(' · ') }}</small>
          <small v-else-if="row.preserved">Correction kept</small>
          <small v-else-if="preview && row.correction">Your edit</small>
          <small v-else-if="preview && row.rule">Rule · {{ ruleNames(row.rule) }}</small>
          <Button
            v-if="preview && !row.split && !row.preserved && row.action !== 'duplicate'"
            class="link" :disabled="busy"
            :label="!previewClass(row).category || previewClass(row).kind === 'unclassified' ? 'Categorize' : 'Edit category'"
            @click="$emit('edit', index)"
          />
        </td>
        <td class="number">
          {{ cash(row.entry.amount, row.entry.currency) }}
          <small>{{ titles[row.action] }}</small>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.decisions { scroll-margin-top: 14px; }
.decisions th:first-child { width: 47%; }
.decisions th:last-child { width: 20%; }
.penny .decisions button.link { display: block; text-align: left; padding: 0; overflow-wrap: anywhere; min-height: 30px; }
.penny .decisions summary { padding: 6px 0; font-size: 13px; min-height: 30px; font-weight: 500; color: var(--muted); }
.penny .decisions summary:hover { color: var(--text); }
.penny .decisions .classification { padding-inline: 16px; }
@media(max-width: 740px) {
  .decisions, .decisions tbody { display: block; }
  .decisions thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .decisions tr { display: grid; grid-template-columns: minmax(0, 1fr) minmax(5rem, 36%); gap: 4px 8px; padding-block: 12px; border-top: 1px solid var(--line); }
  .penny .decisions td { border: none; padding: 0; }
  .decisions .number { grid-column: 2; grid-row: 1; }
  .penny .decisions .classification { grid-column: 1 / -1; padding: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 0 10px; }
  .penny .decisions .classification button { margin-left: auto; }
  .penny .decisions button.link, .penny .decisions summary { min-height: 44px; }
  .penny .decisions summary { padding-block: 12px; }
}
</style>
