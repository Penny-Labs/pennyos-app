<script setup lang="ts">
import Button from 'primevue/button'
import type { Business } from '~/utils/finance'

const props = defineProps<{ page: string }>()
const book = useBook()
const { businesses, workspace, selected } = book
const options = computed(() => [
  { id: 'personal', name: 'Personal' },
  ...(workspace.features.household ? [{ id: 'household', name: 'Household' }] : []),
  ...businesses.value,
])
const summary = computed(() => options.value.filter(v => selected.includes(v.id)).map(v => v.name).join(' + '))
const chosen = ref([...selected])
const dialog = ref<HTMLDialogElement>()
const editing = ref<string>()
const name = ref('')
const percent = ref('')
const busy = ref(false)
const error = ref('')

function open() {
  editing.value = undefined
  chosen.value = [...selected]
  dialog.value?.showModal()
}

function edit(b?: Business) {
  error.value = ''
  editing.value = b?.id ?? ''
  name.value = b?.name ?? ''
  percent.value = b?.ownershipPercent ?? ''
}

async function save() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const id = editing.value
    const saved = await book.request<Business>(id ? 'businesses/' + id : 'businesses',
      { name: name.value, ownershipPercent: percent.value || null }, id ? 'PUT' : undefined)
    if (id) businesses.value = businesses.value.map(b => b.id === id ? saved : b)
    else {
      businesses.value.push(saved)
      chosen.value = [saved.id]
    }
    editing.value = undefined
  }
  catch (e) {
    error.value = e instanceof ApiError && e.status === 409 ? 'This business name is already in use.' : messageFor(e)
  }
  finally {
    busy.value = false
  }
}

function apply() {
  dialog.value?.close()
  book.go(props.page, { views: chosen.value.join(','), accounts: undefined })
}
</script>

<template>
  <div class="selector">
    <small>Financial views</small>
    <Button class="secondary" aria-haspopup="dialog" :label="summary" @click="open" />
    <dialog ref="dialog" aria-labelledby="view-title" @cancel="busy && $event.preventDefault()">
      <div v-if="editing === undefined" class="stack">
        <h2 id="view-title">Financial views</h2>
        <p>Choose one or combine several. Each account contributes once.</p>
        <label class="check"><input v-model="chosen" type="checkbox" value="personal"> Personal</label>
        <label v-if="workspace.features.household" class="check">
          <input v-model="chosen" type="checkbox" value="household"> Household
        </label>
        <template v-if="workspace.features.business">
          <h3>Businesses</h3>
          <p class="muted">Combined views use the selected business accounts in place of your ownership stake.</p>
          <div v-for="b in businesses" :key="b.id" class="row">
            <div>
              <label class="check"><input v-model="chosen" type="checkbox" :value="b.id"> {{ b.name }}</label>
              <small>{{ b.ownershipPercent === null ? 'Ownership unknown' : b.ownershipPercent + '% ownership' }}</small>
            </div>
            <Button class="link" :label="'Edit ' + b.name" @click="edit(b)" />
          </div>
          <Button class="secondary" label="Add business" @click="edit()" />
        </template>
        <div class="actions">
          <Button label="Apply views" :disabled="!chosen.length" @click="apply" />
          <Button class="link" label="Cancel" @click="dialog?.close()" />
        </div>
      </div>
      <form v-else class="form" @submit.prevent="save">
        <h2 id="view-title">{{ editing ? 'Edit business' : 'Add business' }}</h2>
        <label>Business name<input v-model.trim="name" maxlength="100" required></label>
        <label>Ownership percentage<input v-model.trim="percent" inputmode="decimal" placeholder="Unknown"></label>
        <small>This describes your share. Record the value of your stake separately in Personal.</small>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <div class="actions">
          <Button label="Save business" type="submit" :disabled="busy" />
          <Button class="link" label="Cancel" :disabled="busy" @click="editing = undefined" />
        </div>
      </form>
    </dialog>
  </div>
</template>

<style scoped>
.selector { min-width: 0; max-width: 100%; }
.selector small { margin-bottom: 4px; }
.selector > button { max-width: min(340px,100%); text-align: left; }
</style>
