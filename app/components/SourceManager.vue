<script setup lang="ts">
import Button from 'primevue/button'
import type { AccountDetail, AccountSource, SourceField } from '~/utils/finance'

const props = defineProps<{ account: AccountDetail }>()
const emit = defineEmits<{ saved: [detail: AccountDetail, message: string] }>()
const book = useBook()
const path = 'accounts/' + props.account.id + '/sources'
const label = ref('')
const reference = ref('')
const editing = ref('')
const fields = ref<SourceField[]>([])
const available = computed(() => Array.from(new Set(props.account.sources.flatMap(s => s.fields))))
const error = ref('')
const busy = ref(false)
const declining = ref<AccountSource>()

async function decline() {
  if (busy.value || !declining.value) return
  busy.value = true
  error.value = ''
  try {
    const result = await book.request<AccountDetail>(path + '/' + declining.value.id, undefined, 'DELETE')
    emit('saved', result, 'Match declined. You can now use the reference on another account.')
    editing.value = ''
    declining.value = undefined
  }
  catch (e) {
    error.value = messageFor(e)
  }
  finally {
    busy.value = false
  }
}

async function save(id?: string) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const result = id
      ? await book.request<AccountDetail>(path + '/' + id, { verified: true, fields: fields.value }, 'PUT')
      : await book.request<AccountDetail>(path, { label: label.value, reference: reference.value })
    emit('saved', result, id ? 'Source selection saved.' : 'Source added. Confirm the match before using it.')
    editing.value = ''
    if (!id) {
      label.value = ''
      reference.value = ''
    }
  }
  catch (e) {
    error.value = e instanceof ApiError && e.status === 409
      ? 'This source and reference already belong to an account in this workspace.' : messageFor(e)
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="panel stack">
    <h2>Sources</h2>
    <p class="muted">Match statements to this account once. Each field uses a single verified source.</p>
    <div v-for="source in account.sources" :key="source.id" class="entry">
      <div class="row">
        <div>
          <h3>{{ source.label }} · {{ source.verified ? 'Verified' : 'Unconfirmed' }}</h3>
          <small v-if="source.reference !== account.id">{{ source.reference }}</small>
          <p>{{ source.fields.length ? 'Supplies ' + source.fields.join(', ') : 'No fields selected' }}</p>
        </div>
        <div v-if="!source.verified || available.some(field => !source.fields.includes(field))" class="actions">
          <Button
            class="secondary" :label="source.verified ? 'Choose fields' : 'Review match'" :disabled="busy"
            @click="editing = source.id; fields = []; error = ''" />
          <Button v-if="!source.verified" class="link danger" label="Decline match" :disabled="busy" @click="declining = source; error = ''" />
        </div>
      </div>
      <form v-if="editing === source.id" class="form" @submit.prevent="save(source.id)">
        <p>Confirm this is the same account. Moving a field keeps its history. Its current value may become unknown until you enter a new statement.</p>
        <label v-for="field in available.filter(f => !source.fields.includes(f))" :key="field" class="check">
          <input v-model="fields" type="checkbox" :value="field"> Use {{ source.label }} for {{ field }}
        </label>
        <div class="actions">
          <Button type="submit" label="Confirm match and fields" :disabled="busy" />
          <Button class="link" label="Cancel" @click="editing = ''" />
        </div>
      </form>
    </div>
    <details>
      <summary>Add a source</summary>
      <form class="form editor" @submit.prevent="save()">
        <label>Source label<input v-model.trim="label" required maxlength="80"></label>
        <label>Statement reference<input v-model.trim="reference" required maxlength="120"></label>
        <small>Use a short alias. Never enter credentials or a full account number.</small>
        <Button label="Add unconfirmed source" type="submit" :disabled="busy" />
      </form>
    </details>
    <p v-if="error && !declining" class="error" role="alert">{{ error }}</p>
    <ConfirmRemoval
      v-if="declining" :title="'Decline match for ' + declining.label + '?'" action="Decline match"
      :busy="busy" :error="error" @cancel="declining = undefined; error = ''" @confirm="decline"
    >
      <p>Remove the proposed match for {{ declining.reference }} from {{ accountLabel(account) }}. Verified sources and financial records stay unchanged.</p>
    </ConfirmRemoval>
  </section>
</template>
