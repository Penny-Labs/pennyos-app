<script setup lang="ts">
import type { CSVColumn, CSVKindRule, CSVMapping } from '~/utils/statement'

const props = defineProps<{ columns: CSVColumn[], accounts: string[], types: CSVKindRule[], currency: string }>()
const fields = defineModel<CSVMapping>({ required: true })
const amountMode = defineModel<string>('amountMode', { required: true })
const additional = computed(() => {
  const m = fields.value
  return [m.memo, m.category, m.kind, m.currency, m.reference, m.basis, m.account].filter(Boolean).length
})

function changeKind(value: string, event: Event) {
  const kind = (event.target as HTMLSelectElement).value as CSVKindRule['kind']
  const rules = (fields.value.kindRules || []).filter(rule => rule.value !== value)
  fields.value.kindRules = [...rules, { value, kind }]
}

function changeMode(event: Event) {
  const mode = (event.target as HTMLSelectElement).value
  amountMode.value = mode
  const m = fields.value
  m.invert = mode === 'invert'
  if (mode === 'split') m.amount = 0
  else m.debit = m.credit = 0
  if (mode !== 'direction') {
    m.direction = 0
    m.inflowValue = m.outflowValue = ''
  }
}
</script>

<template>
  <div class="stack">
    <div class="columns">
      <StatementColumn v-model="fields.date" label="Transaction date" :columns="columns" empty="Choose a column" />
      <label>Date order
        <select v-model="fields.dateOrder">
          <option value="">Detect automatically</option>
          <option value="mdy">Month / day / year</option>
          <option value="dmy">Day / month / year</option>
          <option value="ymd">Year / month / day</option>
          <option value="excel">Excel serial date</option>
          <option value="unix">Unix seconds</option>
          <option value="unix_ms">Unix milliseconds</option>
        </select>
      </label>
      <StatementColumn v-model="fields.description" label="Description" :columns="columns" empty="Use memo or fallback" />
      <StatementColumn v-model="fields.externalId" label="Transaction ID" :columns="columns" empty="Generate IDs" />
    </div>
    <label>How amounts are shown
      <select :value="amountMode" @change="changeMode">
        <option value="signed">Negative is money out</option>
        <option value="invert">Positive is money out</option>
        <option value="split">Debit and credit columns</option>
        <option value="direction">Debit or credit label</option>
      </select>
    </label>
    <div class="columns">
      <template v-if="amountMode === 'split'">
        <StatementColumn v-model="fields.debit" label="Money out" :columns="columns" />
        <StatementColumn v-model="fields.credit" label="Money in" :columns="columns" />
      </template>
      <StatementColumn v-else v-model="fields.amount" label="Amount" :columns="columns" empty="Choose a column" />
      <StatementColumn v-if="amountMode === 'direction'" v-model="fields.direction" label="Direction" :columns="columns" empty="Choose a column" />
      <label v-if="!fields.minorUnits">Number format
        <select v-model="fields.decimalMark">
          <option value="">Detect automatically</option>
          <option value=".">1,234.56</option>
          <option value=",">1.234,56</option>
        </select>
      </label>
      <label class="check"><input v-model="fields.minorUnits" type="checkbox">Amounts in cents</label>
    </div>
    <div v-if="amountMode === 'direction'" class="columns">
      <label>Money out label<input v-model.trim="fields.outflowValue" placeholder="Debit, DR, out…" maxlength="120"></label>
      <label>Money in label<input v-model.trim="fields.inflowValue" placeholder="Credit, CR, in…" maxlength="120"></label>
    </div>
    <label v-if="!fields.description">Fallback description
      <input v-model="fields.fallbackDescription" maxlength="240" placeholder="For rows without a description">
    </label>
    <label v-if="fields.account">Account in file
      <select v-model="fields.accountValue">
        <option value="">{{ accounts.length === 1 ? 'Only account in file' : 'Choose an account' }}</option>
        <option v-for="value in accounts" :key="value" :value="value">{{ value }}</option>
      </select>
    </label>
    <details v-if="fields.kind && types.length">
      <summary>Classify statement labels · {{ types.length }}</summary>
      <div class="columns">
        <label v-for="item in types" :key="item.value">{{ item.value }}
          <select
            :aria-label="'Classify ' + item.value"
            :value="fields.kindRules?.find(rule => rule.value === item.value)?.kind ?? item.kind"
            @change="changeKind(item.value, $event)"
          >
            <option value="">Use fallback</option>
            <option v-for="(title, kind) in actions" :key="kind" :value="kind">{{ title }}</option>
          </select>
        </label>
      </div>
    </details>
    <label>If classification is missing or unknown
      <select v-model="fields.defaultKind">
        <option value="">Leave unclassified</option>
        <option value="by_sign">Use the amount sign</option>
        <template v-for="(title, kind) in actions" :key="kind">
          <option v-if="kind !== 'unclassified'" :value="kind">{{ title }}</option>
        </template>
      </select>
      <small v-if="fields.defaultKind === 'by_sign'">Money in counts as income and money out as spending. Check transfers, refunds and payments.</small>
    </label>
    <details>
      <summary>More fields · {{ additional }} mapped</summary>
      <div class="columns">
        <StatementColumn v-model="fields.memo" label="Append memo" :columns="columns" />
        <StatementColumn v-model="fields.category" label="Category" :columns="columns" />
        <StatementColumn v-model="fields.kind" label="Classification" :columns="columns" @update:model-value="fields.kindRules = []" />
        <StatementColumn v-model="fields.currency" label="Currency" :columns="columns" :empty="'Use ' + props.currency" />
        <StatementColumn v-model="fields.reference" label="Matching reference" :columns="columns" />
        <StatementColumn v-model="fields.basis" label="Sale cost basis" :columns="columns" />
        <StatementColumn v-model="fields.account" label="Account column" :columns="columns" empty="One account for all rows" @update:model-value="fields.accountValue = ''" />
        <label v-if="fields.description">Fallback description
          <input v-model="fields.fallbackDescription" maxlength="240" placeholder="If description is blank">
        </label>
      </div>
    </details>
  </div>
</template>

<style scoped>
.columns { align-items: start; }
</style>
