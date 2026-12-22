<script setup lang="ts">
import type { ShareItem } from '~/utils/distribution'

const props = withDefaults(defineProps<{
  title: string
  items: ShareItem[]
  currency?: string
  interactive?: boolean
  actionLabel?: string
  caption?: string
}>(), { currency: 'USD', caption: 'Net spent', actionLabel: undefined })
const emit = defineEmits<{ select: [name: string] }>()
const state = computed(() => distribution(props.items))
const active = ref<string | null>()
const expanded = ref(false)
const legend = useTemplateRef<HTMLElement>('legend')
const more = useTemplateRef<HTMLButtonElement>('more')
const toggle = useTemplateRef<HTMLButtonElement>('toggle')
const show = computed(() => {
  if (expanded.value) return props.items
  if (!state.value.rest.length) return props.items.slice(0, 6)
  return state.value.main
})
const selected = computed(() => state.value.wedges.find(item => item.key === active.value))
const amount = (n: bigint) => cash(fromCents(n), props.currency)
const focusAmount = computed(() => amount(selected.value?.amount ?? state.value.net))
const label = (key: string | null) => key === null ? 'Other' : key || 'Uncategorized'
const highlight = (key: string) => {
  active.value = state.value.main.some(i => i.name === key)
    ? key : state.value.rest.some(i => i.name === key) ? null : undefined
}
function color(item: ShareItem) {
  if (item.amount <= 0n) return 'transparent'
  return state.value.wedges.find(w => w.key === item.name)?.color ?? chartColors.at(-1)
}
function share(item: ShareItem) {
  if (item.amount <= 0n || !state.value.positive) return ''
  if (item.percentage) return item.percentage + '%'
  const percent = Number((item.amount * 1000n + state.value.positive / 2n) / state.value.positive) / 10
  return percent ? percent + '%' : '<0.1%'
}
async function expand(showAll: boolean) {
  const count = show.value.length
  expanded.value = showAll
  active.value = undefined
  await nextTick()
  if (!showAll) (more.value ?? toggle.value)?.focus()
  else (legend.value?.querySelectorAll('button')[count] ?? toggle.value)?.focus()
}
function choose(key: string | null) {
  if (key === null) void expand(true)
  else if (props.interactive) emit('select', key)
}
watch(() => props.items, () => {
  active.value = undefined
  expanded.value = false
})
</script>

<template>
  <section class="panel stack distribution" :aria-label="title">
    <div class="row"><h2>{{ title }}</h2><slot /></div>
    <div class="mix" :class="{ plain: !state.positive }">
      <div v-if="state.positive" class="wheel" aria-hidden="true" @mouseleave="active = undefined">
        <svg viewBox="0 0 120 120">
          <circle
            v-for="item in state.wedges" :key="item.key === null ? 'tail' : 'slice-' + item.key"
            cx="60" cy="60" r="50" fill="none" :stroke="item.color" stroke-width="14"
            pathLength="100" transform="rotate(-90 60 60)" :stroke-dashoffset="-item.offset"
            :stroke-dasharray="(state.wedges.length === 1 ? 100 : item.length - Math.min(.55, item.length / 5)) + ' 100'"
            :class="{ dim: selected && selected.key !== item.key, pick: interactive || item.key === null }"
            @mouseenter="active = item.key" @click="choose(item.key)"
          />
        </svg>
        <div>
          <small>{{ selected ? label(selected.key) : caption }}</small>
          <strong :class="{ long: focusAmount.length > 11 }">{{ focusAmount }}</strong>
        </div>
      </div>
      <div ref="legend" class="legend" @mouseleave="active = undefined" @focusout="active = undefined">
        <div
          v-for="item in show" :key="item.name" class="legend-row"
          :class="{ active: item.name === active }" @mouseenter="highlight(item.name)" @focusin="highlight(item.name)"
        >
          <i :style="{ backgroundColor: color(item) }" aria-hidden="true" />
          <button
            v-if="interactive" type="button" class="link" :aria-label="actionLabel && actionLabel + ' ' + label(item.name)"
            @click="emit('select', item.name)"
          >{{ label(item.name) }}</button>
          <span v-else>{{ label(item.name) }}</span>
          <small>{{ share(item) }}</small>
          <strong>{{ amount(item.amount) }}</strong>
        </div>
        <div v-if="!expanded && state.remainder" class="legend-row" @mouseenter="active = null" @focusin="active = null">
          <i :style="{ backgroundColor: chartColors.at(-1) }" aria-hidden="true" />
          <button ref="more" type="button" class="link" :aria-expanded="false" @click="expand(true)">
            Other ({{ state.rest.length }})<span class="sr-only"> · Show all {{ items.length }}</span>
          </button>
          <small>{{ share({ name: 'Other', amount: state.remainder }) }}</small>
          <strong>{{ amount(state.remainder) }}</strong>
        </div>
      </div>
    </div>
    <small v-if="state.net !== state.positive && state.positive">
      Shares use positive totals of {{ amount(state.positive) }}. Negative amounts reduce the total by {{ amount(state.positive - state.net) }}.
    </small>
    <button v-if="items.length > 6 && (expanded || !state.remainder)" ref="toggle" type="button" class="link expand" :aria-expanded="expanded" @click="expand(!expanded)">
      {{ expanded ? 'Show less' : 'Show all ' + items.length }}
    </button>
  </section>
</template>

<style scoped>
.distribution { container-type: inline-size; }
.mix { display: grid; grid-template-columns: minmax(142px, .78fr) minmax(238px, 1.25fr); gap: 18px; align-items: center; margin-block: auto; }
.mix.plain { grid-template-columns: 1fr; }
.wheel { position: relative; width: min(100%, 218px); margin-inline: auto; aspect-ratio: 1; container-type: inline-size; }
.wheel svg { display: block; width: 100%; }
.wheel > div { position: absolute; inset: 0 15%; display: grid; align-content: center; text-align: center; gap: 3px; pointer-events: none; }
.wheel small { font-size: clamp(11px, 7cqi, 14px); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wheel strong { font-size: clamp(15px, 10cqi, 24px); letter-spacing: -.03em; }
.wheel strong.long { font-size: clamp(11px, 7cqi, 17px); }
.pick { cursor: pointer; }
.dim { opacity: .46; }
.legend { min-width: 0; }
.legend-row { display: grid; grid-template-columns: 9px minmax(60px,1fr) auto minmax(0,auto); align-items: center; gap: 8px; font-size: 14px; min-height: 41px; }
.legend-row + .legend-row { border-top: 1px solid var(--line); }
.legend-row i { display: block; width: 9px; height: 9px; border-radius: 50%; }
.legend-row strong { justify-self: end; text-align: right; max-width: 13ch; }
.legend-row small { font-size: 12px; }
.legend-row.active i { outline: 1px solid var(--text); outline-offset: 2px; }
.penny .legend-row button.link { padding: 5px 0; min-height: 40px; text-align: left; }
.expand { align-self: center; }
@container (max-width: 450px) {
  .mix { grid-template-columns: 1fr; gap: 8px; }
  .wheel { max-width: 180px; }
}
</style>
