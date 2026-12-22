<script setup lang="ts">
import Button from 'primevue/button'
import type { Entry } from '~/utils/activity'
import type { Rule, RuleReview } from '~/utils/rules'

const props = defineProps<{ rule?: Rule, accountId?: string, importId?: string, preview?: boolean, entry?: Entry, manual?: boolean }>()
const emit = defineEmits<{ close: [], saved: [message: string, applied: boolean] }>()
const book = useBook()
const accounts = book.accounts.value.filter(a => a.capabilities.activity)
const accountId = ref(props.rule?.accountId || props.accountId || accounts[0]!.id)
const account = computed(() => book.byId.value.get(accountId.value)!)
const form = ref(props.rule ? structuredClone(toRaw(props.rule.definition)) : newDefinition(props.entry, props.manual))
const tags = ref(form.value.tags?.join(', ') || '')
const state = ref(form.value.draft ? 'draft' : form.value.enabled ? 'active' : 'paused')
function group() {
  const rule = form.value
  if (rule.match === 'group') return
  rule.conditions = { mode: 'all', terms: [
    { field: 'description', operator: rule.match, value: rule.pattern, caseSensitive: rule.caseSensitive },
  ] }
  rule.match = 'group'
  rule.pattern = ''
  rule.caseSensitive = false
}
const dialog = ref<HTMLDialogElement>()
const review = shallowRef<RuleReview>()
const results = ref<HTMLElement>()
const busy = ref(false)
const error = ref('')
const scope = computed(() => props.preview ? 'this preview' : props.importId ? 'this import' : 'the full history of ' + accountLabel(account.value))
const draft = computed(() => ({
  accountId: accountId.value, version: props.rule?.version, importId: props.importId,
  definition: {
    ...form.value, minimum: form.value.minimum || null, maximum: form.value.maximum || null,
    tags: tags.value.split(',').map(name => name.trim()).filter(Boolean),
    enabled: state.value === 'active', draft: state.value === 'draft',
  },
}))

watch(draft, () => {
  review.value = undefined
  error.value = ''
}, { deep: true, flush: 'sync' })

async function submit(action: 'test' | 'save' | 'apply') {
  if (busy.value) return
  error.value = ''
  busy.value = true
  try {
    if (action === 'test') {
      review.value = await book.request<RuleReview>('rules/test', draft.value)
      await nextTick()
      results.value?.focus({ preventScroll: true })
      results.value?.scrollIntoView({ block: 'start' })
      return
    }
    const checked = action === 'apply' ? review.value : undefined
    if (action === 'apply' && !checked?.changes) return
    const path = props.rule ? 'rules/' + props.rule.id : 'rules'
    await book.request(path, { ...draft.value, applyToken: checked?.token }, props.rule ? 'PUT' : undefined)
    const message = checked
      ? 'Rule saved. Updated ' + countLabel(checked.changes, 'transaction') + ' in ' + scope.value + '.'
      : 'Rule saved. Existing transactions and saved previews are unchanged.'
    emit('saved', message, !!checked)
  }
  catch (e) {
    error.value = messageFor(e)
    review.value = undefined
  }
  finally {
    busy.value = false
  }
}

function send(event: SubmitEvent) {
  const action = event.submitter?.getAttribute('value')
  void submit(action === 'save' || action === 'apply' ? action : 'test')
}
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="rule-editor" aria-labelledby="rule-title" @close="$emit('close')" @cancel="busy && $event.preventDefault()">
    <form class="form" @submit.prevent="send">
      <div class="row">
        <h2 id="rule-title">{{ rule ? 'Edit rule' : 'Create rule' }}</h2>
        <Button type="button" label="Cancel" class="link" :disabled="busy" @click="dialog?.close()" />
      </div>
      <fieldset class="form" :disabled="busy">
        <label v-if="!rule && !props.accountId && accounts.length > 1">Account
          <select v-model="accountId"><option v-for="a in accounts" :key="a.id" :value="a.id">{{ accountLabel(a) }} · {{ a.currency }}</option></select>
        </label>
        <p v-else class="muted">{{ accountLabel(account) }} · {{ account.currency }}</p>
        <small v-if="rule && importId">Editing this rule updates it for the account. Test it below to review this statement first.</small>
        <label>Rule name<input v-model.trim="form.name" required maxlength="100" placeholder="Weekly groceries"></label>
        <RuleConditions v-if="form.conditions" v-model="form.conditions" :level="1" />
        <template v-else>
          <div class="matcher">
            <label>Description
              <select v-model="form.match">
                <option v-for="(name, key) in matchNames" :key="key" :value="key">{{ name }}</option>
              </select>
            </label>
            <label>Text to match<input v-model.trim="form.pattern" required maxlength="240" placeholder="Merchant or recurring phrase"></label>
          </div>
          <div class="row">
            <label class="check"><input v-model="form.caseSensitive" type="checkbox">Case sensitive</label>
            <button type="button" class="link" @click="group">Combine conditions</button>
          </div>
        </template>
        <small>Conditions use the original transaction. Leave dates and reference numbers out of merchant names to match future purchases.</small>
        <div class="fields">
          <label>Direction
            <select v-model="form.direction">
              <option v-for="(name, key) in directions" :key="key" :value="key">{{ name }}</option>
            </select>
          </label>
          <label>Source
            <select v-model="form.source">
              <option v-for="(name, key) in ruleSources" :key="key" :value="key" :disabled="!!importId && key === 'manual'">{{ name }}</option>
            </select>
          </label>
        </div>
        <details :open="!!rule?.definition.minimum || !!rule?.definition.maximum">
          <summary>Amount range and priority</summary>
          <div class="fields">
            <label>Minimum ({{ account.currency }})<input v-model.trim="form.minimum" inputmode="decimal" placeholder="Any"></label>
            <label>Maximum ({{ account.currency }})<input v-model.trim="form.maximum" inputmode="decimal" placeholder="Any"></label>
            <label>Priority<input v-model.number="form.priority" type="number" min="1" max="9999" required></label>
          </div>
          <small>Use positive amounts for either direction. Lower priority numbers run first.</small>
        </details>
        <div class="fields">
          <label>Classification
            <select v-model="form.kind">
              <option value="">Keep classification</option>
              <option v-for="(name, key) in actions" :key="key" :value="key">{{ name }}</option>
            </select>
          </label>
          <CategoryInput v-model="form.category" :account-id="accountId" />
        </div>
        <label>Rename matches to<input v-model.trim="form.rename" maxlength="240" placeholder="Keep the current name"></label>
        <TagInput v-model="tags" />
        <label class="check"><input v-model="form.ignore" type="checkbox"> Ignore matches in reports</label>
        <small v-if="form.ignore">Matching entries stay in Transactions and are excluded from cash flow and budgets. They still count as posted for balance checks.</small>
        <small>Blank actions keep existing values. Personal edits take priority. Rules always match the original statement.</small>
        <label>Rule status
          <select v-model="state">
            <option value="active">Active · Run on future transactions</option>
            <option value="paused">Paused · Apply only when requested</option>
            <option value="draft">Draft · Test only</option>
          </select>
        </label>
        <label class="check"><input v-model="form.continue" type="checkbox">Continue to later rules after a match</label>
        <small v-if="form.continue">For new transactions, later rules can add tags and fill blank actions. The test below checks this rule alone.</small>
      </fieldset>
      <div v-if="review" ref="results" class="notice results" role="status" tabindex="-1">
        <strong>{{ review.changes }} would change · {{ review.matched }} matched</strong>
        <small>Tested against {{ scope }}.</small>
        <p v-if="review.protected">{{ review.protected }} protected. PennyOS keeps personal edits, splits, duplicates and sale details.</p>
        <small v-if="review.examples.length < review.changes">Showing {{ review.examples.length }} examples.</small>
        <div v-for="(example, i) in review.examples" :key="i" class="entry">
          <div class="row"><span>{{ example.description }}</span><span>{{ cash(example.amount, account.currency) }}</span></div>
          <small>{{ example.date }} · {{ classificationLabel(example.before) }}<template v-if="classificationLabel(example.before) !== classificationLabel(example.after)"> → {{ classificationLabel(example.after) }}</template></small>
          <small v-if="example.manualName">Personal display name kept</small>
          <small v-else-if="example.rename">Name · {{ example.previousName }} → {{ example.rename }}</small>
          <small v-if="example.manualIgnore">Personal reporting choice kept</small>
          <small v-else-if="example.ignore">Exclude from cash flow and budgets</small>
          <small v-if="example.manualTags">Personal tags kept</small>
          <small v-else-if="example.beforeTags || example.afterTags">Tags · {{ example.beforeTags?.join(', ') || 'None' }} → {{ example.afterTags?.join(', ') || 'None' }}</small>
        </div>
      </div>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <small v-if="state === 'draft'">A draft can be tested. Change its status before applying it.</small>
      <small v-else-if="!review">Test against {{ scope }} without changing anything. Saving alone leaves existing records as they are.</small>
      <small v-else-if="review.changes">Choose Save and apply to update {{ scope }}. Save rule alone leaves these transactions unchanged.</small>
      <small v-else>No changes to apply. You can still save the rule for future matches.</small>
      <div class="actions">
        <Button type="submit" value="test" label="Test rule" class="secondary" :disabled="busy" />
        <Button type="submit" value="save" label="Save rule" :class="{ secondary: !!review?.changes }" :disabled="busy" />
        <Button v-if="review?.changes && state !== 'draft'" type="submit" value="apply" :label="'Save and apply to ' + review.changes" :disabled="busy" />
      </div>
      <p v-if="busy" role="status">Checking transactions…</p>
    </form>
  </dialog>
</template>

<style scoped>
.penny .rule-editor { width: min(640px, 100% - 24px); max-height: 92dvh; }
.penny .rule-editor fieldset { padding: 0; border: 0; margin: 0; gap: 10px; }
.results { scroll-margin-block: 16px; }
.matcher { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 12px; }
.entry { margin-top: 8px; font-size: 14px; }
@media(max-width: 540px) {
  .matcher { grid-template-columns: minmax(0, 1fr); }
  .penny .rule-editor { padding: 16px; }
}
</style>
