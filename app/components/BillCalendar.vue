<script setup lang="ts">
import type { RecurringItem } from '~/utils/schedule'
const props = defineProps<{ items: RecurringItem[] }>()
defineEmits<{ edit: [item: RecurringItem] }>()
const today = todayUTC()
const offset = ref(0)
const day = ref('')
const month = computed(() => monthRange(today, offset.value))
const first = computed(() => new Date(month.value.from + 'T00:00:00Z'))
const title = computed(() => first.value.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }))
const list = computed(() => upcoming(props.items, month.value.from, month.value.through))
const displayed = computed(() => list.value.filter(o => !day.value || o.date === day.value))
const days = computed(() => Array.from({ length: Number(month.value.through.slice(-2)) }, (_, i) => {
  const date = addDays(month.value.from, i)
  const items = list.value.filter(o => o.date === date)
  return { date, number: i + 1, items, label: date + ' · ' + countLabel(items.length, 'item') }
}))
watch(offset, () => { day.value = '' })
</script>

<template>
  <section class="panel stack" aria-label="Payment calendar">
    <div class="row">
      <h2 aria-live="polite">{{ title }}</h2>
      <div class="actions">
        <button class="secondary" @click="offset--">Previous month</button>
        <button v-if="offset" class="link" @click="offset = 0">Today</button>
        <button class="secondary" @click="offset++">Next month</button>
      </div>
    </div>
    <div class="week">
      <small v-for="d in ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']" :key="d">{{ d }}</small>
      <template v-for="d in days" :key="d.date">
        <button
          v-if="d.items.length" :style="d.number === 1 ? { gridColumnStart: first.getUTCDay() + 1 } : {}"
          class="secondary day" :class="{ today: d.date === today }"
          :aria-label="d.label" :aria-pressed="day === d.date" @click="day = day === d.date ? '' : d.date"
        >
          <span>{{ d.number }}</span>
          <small v-for="o in d.items.slice(0, 2)" :key="o.item.id" :class="o.item.kind">{{ o.item.name }}</small>
          <small v-if="d.items.length > 2">+{{ d.items.length - 2 }}</small>
        </button>
        <span v-else class="day muted" :class="{ today: d.date === today }" :style="d.number === 1 ? { gridColumnStart: first.getUTCDay() + 1 } : {}">{{ d.number }}</span>
      </template>
    </div>
    <small>Scheduled dates · Select a day to see amounts. Paid dates are hidden.</small>
    <button v-if="day" class="link" @click="day = ''">Show whole month</button>
    <p v-if="!list.length">No payments or income scheduled this month.</p>
    <div v-for="o in displayed" :key="o.item.id + o.date" class="row entry">
      <div>
        <button class="link" @click="$emit('edit', o.item)">{{ o.item.name }}</button>
        <small>{{ o.date }} · {{ recurringKinds[o.item.kind] }}</small>
      </div>
      <strong :class="{ positive: o.item.kind === 'income' }">{{ o.item.kind === 'income' ? '+' : '−' }}{{ cash(o.item.amount, o.item.currency) }}</strong>
    </div>
  </section>
</template>

<style scoped>
.week { display: grid; grid-template-columns: repeat(7, minmax(0,1fr)); gap: 4px; }
.week > small { text-align: center; padding-block: 8px; }
.penny .day { min-height: 88px; border: 0; border-radius: 6px; padding: 8px; text-align: left; background: var(--ground); }
.penny button.day { display: block; background: var(--raised); color: var(--text); }
.penny .day.today { box-shadow: inset 0 0 0 1px var(--green); }
.penny .day[aria-pressed=true] { box-shadow: inset 0 0 0 2px var(--focus); }
.penny .day small { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.penny .day .income { color: var(--green); }
.penny .day .subscription { color: var(--focus); }
.penny button.day:hover { background: var(--line); color: var(--text); }
@media(max-width: 700px) {
  .penny .day { min-height: 48px; padding: 3px; text-align: center; }
  .penny .day small { display: inline-block; width: 6px; height: 6px; border-radius: 50%; margin-right: 2px; font-size: 0; background: currentColor; }
  .day span { display: block; }
}
</style>
