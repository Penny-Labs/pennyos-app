<script setup lang="ts">
import type { FlowRecord } from '~/utils/reports'

const props = defineProps<{ name: string, records: FlowRecord[] }>()
defineEmits<{ close: [] }>()
const book = useBook()
const dialog = ref<HTMLDialogElement>()
const page = ref(1)
const size = ref(25)
const rows = computed(() => props.records.slice((page.value - 1) * size.value, page.value * size.value))
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog ref="dialog" aria-labelledby="category-transactions" @close="$emit('close')">
    <div class="stack">
      <div class="row">
        <h2 id="category-transactions">{{ name }}</h2>
        <button class="secondary" @click="dialog?.close()">Close</button>
      </div>
      <small>{{ countLabel(new Set(records.map(r => r.id)).size, 'transaction') }} · Expenses increase spending and refunds reduce it.</small>
      <div v-for="row in rows" :key="row.id + ':' + (row.portion ?? 0)" class="row entry">
        <div>
          <WorkspaceLink :to="book.link('transactions', { from: row.entry.date, through: row.entry.date, accounts: row.accountId, currency: row.entry.currency, entry: row.id })">
            {{ row.entry.description }}
          </WorkspaceLink>
          <small>{{ row.entry.date }} · {{ book.byId.value.get(row.accountId)?.name }} · {{ categoryLabel(row) }}{{ row.portion ? ' · Part ' + row.portion : '' }}</small>
        </div>
        <strong>{{ cash(row.contribution, row.entry.currency) }}</strong>
      </div>
      <PageControls v-if="records.length > 25" v-model:page="page" v-model:size="size" name="Budget transactions" :total="records.length" />
    </div>
  </dialog>
</template>

<style scoped>
.penny dialog { width: min(590px,100% - 32px); }
.penny .entry > div { flex: 1 1 200px; }
</style>
