<script setup lang="ts">
import type { RuleField, RuleGroup } from '~/utils/rules'

defineProps<{ level: number }>()
const group = defineModel<RuleGroup>({ required: true })
const ordered = (field: RuleField) => field === 'amount' || field === 'date'

function changeField(index: number, event: Event) {
  group.value.terms[index] = newCondition((event.target as HTMLSelectElement).value as RuleField)
}

function addGroup() {
  group.value.terms.push({ mode: 'any', terms: [newCondition()] })
}
</script>

<template>
  <div class="conditions stack" role="group" :aria-label="'Conditions level ' + level">
    <div class="row">
      <label class="join">Match
        <select v-model="group.mode" aria-label="Combine conditions">
          <option value="all">All conditions</option>
          <option value="any">Any condition</option>
        </select>
      </label>
      <slot />
    </div>
    <div v-for="(term, i) in group.terms" :key="i">
      <RuleConditions v-if="'mode' in term" :model-value="term" :level="level + 1" @update:model-value="group.terms[i] = $event">
        <button v-if="group.terms.length > 1" type="button" class="link danger" @click="group.terms.splice(i, 1)">Remove group</button>
      </RuleConditions>
      <div v-else class="term">
        <div class="fields">
          <label>Field
            <select :value="term.field" @change="changeField(i, $event)">
              <option v-for="(label, key) in ruleFields" :key="key" :value="key">{{ label }}</option>
            </select>
          </label>
          <label>Comparison
            <select v-model="term.operator">
              <option v-for="(label, key) in ordered(term.field) ? comparisonsByField.ordered : comparisonsByField.text" :key="key" :value="key">{{ label }}</option>
            </select>
          </label>
        </div>
        <label>Value
          <select v-if="term.field === 'kind' && ['equals', 'not_equals'].includes(term.operator)" v-model="term.value" required>
            <option value="" disabled>Choose a classification</option>
            <option v-for="(label, key) in actions" :key="key" :value="key">{{ label }}</option>
          </select>
          <input v-else v-model.trim="term.value" required maxlength="240" :type="term.field === 'date' ? 'date' : 'text'" :inputmode="term.field === 'amount' ? 'decimal' : 'text'">
        </label>
        <div v-if="!ordered(term.field) || group.terms.length > 1" class="row">
          <label v-if="!ordered(term.field)" class="check"><input v-model="term.caseSensitive" type="checkbox">Case sensitive</label>
          <button v-if="group.terms.length > 1" type="button" class="link danger" @click="group.terms.splice(i, 1)">Remove condition</button>
        </div>
      </div>
    </div>
    <div class="actions">
      <button type="button" class="link" @click="group.terms.push(newCondition())">Add condition</button>
      <button v-if="level < 5" type="button" class="link" @click="addGroup">Add group</button>
    </div>
  </div>
</template>

<style scoped>
.conditions { min-width: 0; border-inline-start: 2px solid var(--outline); padding-inline-start: 12px; gap: 12px; }
.penny .conditions .join { display: flex; align-items: center; gap: 8px; }
.term { display: grid; gap: 6px; padding-block-start: 10px; border-top: 1px solid var(--line); }
.term .fields { grid-template-columns: repeat(auto-fit, minmax(min(170px,100%),1fr)); }
@media(max-width: 540px) {
  .conditions { padding-inline-start: 6px; }
  .penny .conditions .join { flex-wrap: wrap; }
}
</style>
