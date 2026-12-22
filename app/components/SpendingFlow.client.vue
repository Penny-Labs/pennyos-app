<script setup lang="ts">
import * as am5 from '@amcharts/amcharts5'
import * as flow from '@amcharts/amcharts5/flow'
import type { FlowLink } from '~/utils/insights'

const props = defineProps<{ links: FlowLink[], purchases?: FlowLink[], currency: string }>()
const mode = ref<'flow' | 'purchases'>('flow')
const merchantView = computed(() => mode.value === 'purchases' && !!props.purchases?.length)
const visible = computed(() => merchantView.value ? props.purchases! : props.links)
const drawing = computed(() => {
  if (!narrow.value || merchantView.value) return visible.value
  // Compact the redundant spending junction on phones. The full routing
  // and exact labels are still available in the table and when zoomed.
  return visible.value.filter(link => link.to !== 'Spending')
    .map(link => link.from === 'Spending' ? { ...link, from: 'Cash flow' } : link)
})
const outcome = computed(() => {
  const gap = props.links.find(link => link.from === 'Shortfall')
  const left = props.links.find(link => link.to === 'Left over')
  if (gap) return cash(fromCents(gap.amount), props.currency) + ' more spent than recorded income after refunds.'
  if (left) return cash(fromCents(left.amount), props.currency) + ' left after spending and refunds.'
  return 'Recorded income and spending balance after refunds.'
})
const host = ref<HTMLDivElement>()
const zoom = ref(1)
const viewport = useTemplateRef<HTMLDivElement>('viewport')
const zoomIn = useTemplateRef<HTMLButtonElement>('zoomIn')
const narrow = ref(false)
const showTable = ref(false)
let root: am5.Root | undefined
let resize: ResizeObserver | undefined
let resizeFrame = 0

const layout = computed(() => {
  const outgoing = new Set<string>()
  const incoming = new Set<string>()
  const amounts = new Map<string, bigint>()
  for (const { from, to, amount } of drawing.value) {
    outgoing.add(from)
    incoming.add(to)
    amounts.set(to, (amounts.get(to) ?? 0n) + amount)
  }
  const sources = [...outgoing].filter(key => !incoming.has(key))
  const targets = [...incoming].filter(key => !outgoing.has(key))
  for (const { from, amount } of drawing.value) {
    if (!incoming.has(from)) amounts.set(from, (amounts.get(from) ?? 0n) + amount)
  }
  const categories = [...incoming].filter(key => key.startsWith('Spent · ') || key === 'Other expenses')
  const height = Math.max(245, 48 * Math.max(sources.length, targets.length, categories.length) + 36)
  return { amounts, incoming, outgoing, categories, targets, height }
})

function changeMode(view: typeof mode.value) {
  mode.value = view
  zoom.value = 1
  viewport.value?.scrollTo({ left: 0, top: 0 })
}

async function resetZoom() {
  changeMode(mode.value)
  await nextTick()
  zoomIn.value?.focus()
}

function nodeColor(id: string) {
  const { categories, targets } = layout.value
  if (id === 'Shortfall') return '#ff9994'
  if (id === 'Spending' || id === 'Purchases') return expenseColor
  if (id === 'Cash flow') return '#99c4fa'
  if (id === 'Net refunds') return '#78dcce'
  if (categories.includes(id)) return chartColors[categories.indexOf(id)]!
  if (id.startsWith('Merchant · ') || id === 'Other merchants') return chartColors[targets.indexOf(id)]!
  return incomeColor
}

function draw() {
  root?.dispose()
  const chart = am5.Root.new(host.value!)
  root = chart
  const small = narrow.value
  const { incoming, outgoing, amounts } = layout.value
  const series = chart.container.children.push(flow.Sankey.new(chart, {
    sourceIdField: 'from', targetIdField: 'to', valueField: 'value', nodeWidth: small ? 7 : 11,
    paddingRight: small ? 90 : 157, paddingLeft: 1, paddingTop: 14, paddingBottom: 28,
    nodePadding: 32, nodeSort: 'descending', nodeAlign: 'justify',
  }))
  series.nodes.nodes.template.setAll({ draggable: false, toggleKey: 'none', cursorOverStyle: 'default' })
  series.nodes.labels.template.setAll({
    fill: am5.color('#f6f7fb'), fontSize: small ? 11 : 13, fontWeight: '500',
    paddingLeft: small ? 10 : 16, paddingRight: 0, maxWidth: small ? 96 : 162,
    oversizedBehavior: 'truncate', populateText: false, ignoreFormatting: true,
  })
  series.nodes.labels.template.adapters.add('maxWidth', (width, label) => {
    const id = (label.dataItem?.dataContext as { id?: string } | undefined)?.id
    return small && id && outgoing.has(id) ? Math.min(155, Math.floor((host.value!.clientWidth - 90) / 2)) : width
  })
  series.nodes.labels.template.adapters.add('text', (_, label) => {
    const id = (label.dataItem?.dataContext as { id?: string } | undefined)?.id
    if (!id || (small && !merchantView.value && incoming.has(id) && outgoing.has(id))) return ''
    return flowLabel(id) + '\n' + cash(fromCents(amounts.get(id)!), props.currency)
  })
  series.nodes.rectangles.template.setAll({ strokeOpacity: 0 })
  series.links.template.setAll({ fillOpacity: 0.35, tooltipText: '{display}' })
  series.nodes.data.setAll([...amounts].map(([id]) => ({ id, fill: am5.color(nodeColor(id)) })))
  series.data.setAll(drawing.value.map(l => ({
    from: l.from, to: l.to, value: Number(l.amount) / 100,
    display: flowLabel(l.from) + ' → ' + flowLabel(l.to) + '\n' + cash(fromCents(l.amount), props.currency),
  })))
}

onMounted(() => {
  narrow.value = host.value!.clientWidth < 680
  draw()
  // Compact routing can change the chart height. Apply it on the next
  // frame so the resize notification never resizes its own target.
  resize = new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(() => { narrow.value = host.value!.clientWidth < 680 })
  })
  resize.observe(host.value!)
})
watch([drawing, narrow, () => props.currency], draw, { flush: 'post' })
onBeforeUnmount(() => {
  cancelAnimationFrame(resizeFrame)
  resize?.disconnect()
  root?.dispose()
})
</script>

<template>
  <section class="panel stack sankey" aria-label="Spending flow">
    <div class="row">
      <h2>Spending flow</h2>
      <div v-if="purchases?.length" class="actions switch-view" role="group" aria-label="Flow breakdown">
        <button type="button" class="secondary" :aria-pressed="!merchantView" @click="changeMode('flow')">Cash flow</button>
        <button type="button" class="secondary" :aria-pressed="merchantView" @click="changeMode('purchases')">By merchant</button>
      </div>
      <div class="actions zoom">
        <button type="button" class="secondary" aria-label="Zoom out" :disabled="zoom <= 1" @click="zoom -= 0.25">−</button>
        <span>{{ zoom * 100 }}%</span>
        <button ref="zoomIn" type="button" class="secondary" aria-label="Zoom in" :disabled="zoom >= 2" @click="zoom += 0.25">+</button>
        <button v-if="zoom > 1" type="button" class="link" @click="resetZoom">Reset zoom</button>
      </div>
    </div>
    <small v-if="merchantView">Purchases by category and merchant, before refunds. Split purchases follow their assigned categories.</small>
    <small v-else>{{ outcome }} Transfers stay separate.</small>
    <div ref="viewport" class="flow-area" role="group" tabindex="0" aria-label="Spending flow diagram">
      <div ref="host" aria-hidden="true" :style="{ width: zoom * 100 + '%', height: layout.height * zoom + 'px' }" />
    </div>
    <details @toggle="showTable = ($event.target as HTMLDetailsElement).open">
      <summary>View flows as a table</summary>
      <table v-if="showTable" aria-label="Spending flow amounts">
        <thead><tr><th>From</th><th>To</th><th class="number">{{ currency }}</th></tr></thead>
        <tbody>
          <tr v-for="link in visible" :key="link.from + ':' + link.to">
            <td>{{ flowLabel(link.from) }}</td><td>{{ flowLabel(link.to) }}</td>
            <td class="number">{{ cash(fromCents(link.amount), currency) }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </section>
</template>

<style scoped>
.penny .sankey { gap: 10px; }
.flow-area { min-width: 0; overflow: auto; }
.flow-area > div { min-width: 244px; }
.sankey .zoom { gap: 6px; }
.zoom .secondary { width: 38px; padding-inline: 0; font-size: 18px; }
.zoom span { min-width: 3.5em; text-align: center; font-size: 13px; }
.sankey details { border-top: 1px solid var(--line); }
.sankey summary { padding-bottom: 0; min-height: 32px; }
@media (max-width: 680px) {
  .penny .sankey .switch-view { order: 3; }
  .sankey .zoom .secondary { min-width: 34px; width: 34px; }
  .sankey table { table-layout: fixed; font-size: 13px; }
  .sankey th:last-child { width: 34%; }
}
</style>
