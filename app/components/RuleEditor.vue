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
const form = ref(props.rule ? { ...props.rule.definition } : newDefinition(props.entry, props.manual))
const dialog = ref<HTMLDialogElement>()
const review = shallowRef<RuleReview>()
const results = ref<HTMLElement>()
const busy = ref(false)
const error = ref('')
const scope = computed(() => props.preview ? 'this preview' : props.importId ? 'this import' : 'the full history of ' + account.value.name)
const draft = computed(() => ({
  accountId: accountId.value, version: props.rule?.version, importId: props.importId,
  definition: { ...form.value, minimum: form.value.minimum || null, maximum: form.value.maximum || null },
}))

watch(draft, () => {
  review.value = undefined
  error.value = ''
}, { flush: 'sync' })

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
          <select v-model="accountId"><option v-for="a in accounts" :key="a.id" :value="a.id">{{ a.name }} · {{ a.currency }}</option></select>
        </label>
        <p v-else class="muted">{{ account.name }} · {{ account.currency }}</p>
        <small v-if="rule && importId">Editing this rule updates it for the account. Test it below to review this statement first.</small>
        <label>Rule name<input v-model.trim="form.name" required maxlength="100" placeholder="Weekly groceries"></label>
        <div class="matcher">
          <label>Description
            <select v-model="form.match">
              <option v-for="(name, key) in matchNames" :key="key" :value="key">{{ name }}</option>
            </select>
          </label>
          <label>Text to match<input v-model.trim="form.pattern" required maxlength="240" placeholder="Merchant or recurring phrase"></label>
        </div>
        <small>Matches ignore case. Remove changing dates and reference numbers to catch future transactions.</small>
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
          <small>Use positive amounts for either direction. The first matching rule wins, starting with the lowest priority number.</small>
        </details>
        <div class="fields">
          <label>Classification
            <select v-model="form.kind">
              <option value="">Keep source classification</option>
              <option v-for="(name, key) in actions" :key="key" :value="key">{{ name }}</option>
            </select>
          </label>
          <CategoryInput v-model="form.category" :account-id="accountId" />
        </div>
        <small>Leave category blank to keep the source category. Your manual corrections always take precedence.</small>
        <label class="check"><input v-model="form.enabled" type="checkbox">Run automatically on future transactions</label>
      </fieldset>
      <div v-if="review" ref="results" class="notice results" role="status" tabindex="-1">
        <strong>{{ review.changes }} would change · {{ review.matched }} matched</strong>
        <small>Tested against {{ scope }}.</small>
        <p v-if="review.protected">{{ review.protected }} protected. Corrections, duplicate rows and conflicting sale details are skipped.</p>
        <small v-if="review.examples.length < review.changes">Showing {{ review.examples.length }} examples.</small>
        <div v-for="(example, i) in review.examples" :key="i" class="entry">
          <div class="row"><span>{{ example.description }}</span><span>{{ cash(example.amount, account.currency) }}</span></div>
          <small>{{ example.date }} · {{ classificationLabel(example.before) }} → {{ classificationLabel(example.after) }}</small>
        </div>
      </div>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <small v-if="!review">Test against {{ scope }} without changing anything. Saving alone leaves existing records as they are.</small>
      <small v-else-if="review.changes">Choose Save and apply to update {{ scope }}. Save rule alone leaves these transactions unchanged.</small>
      <small v-else>No changes to apply. You can still save the rule for future matches.</small>
      <div class="actions">
        <Button type="submit" value="test" label="Test rule" class="secondary" :disabled="busy" />
        <Button type="submit" value="save" label="Save rule" :class="{ secondary: !!review?.changes }" :disabled="busy" />
        <Button v-if="review?.changes" type="submit" value="apply" :label="'Save and apply to ' + review.changes" :disabled="busy" />
      </div>
      <p v-if="busy" role="status">Checking transactions…</p>
    </form>
  </dialog>
</template>

<style scoped>
.penny .rule-editor { width: min(570px, 100% - 24px); max-height: 92dvh; }
.penny .rule-editor fieldset { padding: 0; border: 0; margin: 0; gap: 10px; }
.results { scroll-margin-block: 16px; }
.matcher { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 12px; }
.entry { margin-top: 8px; font-size: 14px; }
@media(max-width: 540px) {
  .matcher { grid-template-columns: minmax(0, 1fr); }
  .penny .rule-editor { padding: 16px; }
}
</style>
