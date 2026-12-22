<script setup lang="ts">
import * as am5 from '@amcharts/amcharts5'
import * as flow from '@amcharts/amcharts5/flow'

const props = defineProps<{ links: ReturnType<typeof flowLinks>, currency: string }>()
const host = ref<HTMLDivElement>()
const zoom = ref(1)
const viewport = useTemplateRef<HTMLDivElement>('viewport')
const zoomIn = useTemplateRef<HTMLButtonElement>('zoomIn')
let root: am5.Root | undefined

async function resetZoom() {
  zoom.value = 1
  await nextTick()
  viewport.value?.scrollTo({ left: 0, top: 0 })
  zoomIn.value?.focus()
}

function draw() {
  root?.dispose()
  const node = host.value!
  const chart = am5.Root.new(node)
  root = chart
  const css = getComputedStyle(node)
  const color = (key: string) => am5.color(css.getPropertyValue('--' + key).trim())
  const series = chart.container.children.push(flow.Sankey.new(chart, {
    sourceIdField: 'from', targetIdField: 'to', valueField: 'value', nodeWidth: 10,
    paddingRight: 110, paddingLeft: 4, paddingTop: 10, paddingBottom: 24, nodePadding: 18,
  }))
  series.nodes.set('colors', am5.ColorSet.new(chart, { colors: [color('green'), color('muted'), color('focus')], reuse: true }))
  series.nodes.labels.template.setAll({ fill: color('text'), fontSize: 13, maxWidth: 100, oversizedBehavior: 'truncate', populateText: false })
  series.nodes.labels.template.adapters.add('text', (_, label) => {
    const id = (label.dataItem?.dataContext as { id?: string } | undefined)?.id
    return typeof id === 'string' ? id.replace(/^Spent · /, '') : ''
  })
  series.nodes.rectangles.template.setAll({ strokeOpacity: 0 })
  series.links.template.setAll({ fillOpacity: 0.35, tooltipText: '{display}' })
  series.data.setAll(props.links.map(l => ({ from: l.from, to: l.to, value: Number(l.amount) / 100, display: cash(fromCents(l.amount), props.currency) })))
}

onMounted(draw)
watch(() => props.links, draw)
onBeforeUnmount(() => root?.dispose())
</script>

<template>
  <section class="panel stack">
    <div class="row">
      <h2>Spending flow</h2>
      <div class="actions">
        <button type="button" class="secondary" aria-label="Zoom out" :disabled="zoom <= 1" @click="zoom -= 0.25">−</button>
        <span>{{ zoom * 100 }}%</span>
        <button ref="zoomIn" type="button" class="secondary" aria-label="Zoom in" :disabled="zoom >= 2" @click="zoom += 0.25">+</button>
        <button v-if="zoom > 1" type="button" class="link" @click="resetZoom">Reset zoom</button>
      </div>
    </div>
    <div ref="viewport" class="flow-area" role="group" tabindex="0" aria-label="Spending flow diagram">
      <div ref="host" aria-hidden="true" :style="{ width: zoom * 100 + '%', height: Math.max(250, links.length * 37) * zoom + 'px' }" />
    </div>
    <details>
      <summary>View flows as a table</summary>
      <table>
        <thead><tr><th>From</th><th>To</th><th class="number">{{ currency }}</th></tr></thead>
        <tbody>
          <tr v-for="link in links" :key="link.from + link.to"><td>{{ link.from }}</td><td>{{ link.to }}</td><td class="number">{{ cash(fromCents(link.amount), currency) }}</td></tr>
        </tbody>
      </table>
    </details>
    <small>Net refunds enter on the left. A shortfall is spending above recorded income and net refunds. Transfers stay separate.</small>
  </section>
</template>

<style scoped>
.flow-area { min-width: 0; overflow: auto; }
.flow-area > div { min-width: 290px; }
</style>
