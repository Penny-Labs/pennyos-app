<script setup lang="ts">
import * as am5 from '@amcharts/amcharts5'
import * as xy from '@amcharts/amcharts5/xy'
import type { Projection } from '~/utils/forecast'
const props = defineProps<{ points: Projection[], bands?: boolean }>()
const el = ref<HTMLDivElement>()
let root: am5.Root | undefined
let update: (() => void) | undefined
const legend = computed(() => props.bands ? ['Median', '25th–75th', '10th–90th', 'Buffer'] : ['Base', 'Optimistic', 'Stress', 'Buffer'])
const offset = computed(() => magnitude(props.points[0]?.base ?? 0n) > 2n ** 51n ? props.points[0]!.base : 0n)
function draw() {
  root?.dispose()
  const host = el.value!
  const canvas = am5.Root.new(host)
  root = canvas
  const css = getComputedStyle(host)
  const color = (key: string) => am5.color(css.getPropertyValue('--' + key).trim())
  const chart = canvas.container.children.push(xy.XYChart.new(canvas, {
    paddingLeft: 0, paddingRight: 12, paddingBottom: 18, panX: false, panY: false,
  }))
  const x = xy.AxisRendererX.new(canvas, { minGridDistance: 64 })
  const y = xy.AxisRendererY.new(canvas, { minGridDistance: 40 })
  x.grid.template.set('visible', false)
  y.grid.template.setAll({ stroke: color('outline'), strokeOpacity: 0.4 })
  for (const labels of [x.labels, y.labels]) labels.template.setAll({ fill: color('muted'), fontSize: 12 })
  const months = chart.xAxes.push(xy.CategoryAxis.new(canvas, { categoryField: 'date', renderer: x, startLocation: 0.15, endLocation: 0.85 }))
  const values = chart.yAxes.push(xy.ValueAxis.new(canvas, { renderer: y, maxPrecision: 2, numberFormat: '#.##a', extraMax: 0.1, extraMin: 0.1 }))
  const points = () => props.points.map((p) => {
    const row: Record<string, number | string> = { date: p.date.slice(0, 7) }
    for (const [key, value] of Object.entries(p)) {
      if (typeof value !== 'bigint') continue
      row[key] = Number(value - offset.value) / 100
      row[key + 'Label'] = cash(fromCents(value))
    }
    return row
  })
  update = () => {
    const data = points()
    months.data.setAll(data)
    chart.series.each(series => series.data.setAll(data))
  }
  type Field = Exclude<keyof Projection, 'date'>
  function line(name: string, key: Field, ink: string, bottom?: Field) {
    const series = chart.series.push(xy.LineSeries.new(canvas, {
      name, xAxis: months, yAxis: values, valueYField: key, categoryXField: 'date', openValueYField: bottom,
      stroke: color(ink), fill: color(ink),
      tooltip: !bottom ? am5.Tooltip.new(canvas, { labelText: name + ' · {' + key + 'Label}' }) : undefined,
    }))
    series.strokes.template.setAll({
      strokeOpacity: bottom ? 0 : 1, strokeWidth: key === 'base' || key === 'p50' ? 3 : 2,
      strokeDasharray: key === 'buffer' ? [6, 4] : undefined,
    })
    if (bottom) series.fills.template.setAll({ visible: true, fillOpacity: key === 'p75' ? 0.35 : 0.16 })
  }
  if (props.bands) {
    line('10th–90th', 'p90', 'focus', 'p10')
    line('25th–75th', 'p75', 'focus', 'p25')
    line('Median', 'p50', 'green')
  }
  else {
    line('Optimistic', 'optimistic', 'focus')
    line('Stress', 'stress', 'negative')
    line('Base', 'base', 'green')
  }
  line('Buffer', 'buffer', 'muted')
  update()
  chart.set('cursor', xy.XYCursor.new(canvas, { behavior: 'none' }))
}
onMounted(draw)
watch(() => props.points, () => update?.())
onBeforeUnmount(() => root?.dispose())
</script>

<template>
  <div class="actions legend" :class="{ bands }"><small v-for="key in legend" :key="key">{{ key }}</small></div>
  <small v-if="offset">Axis shows the change from {{ cash(fromCents(offset)) }}</small>
  <div ref="el" class="plot" aria-hidden="true" />
</template>

<style scoped>
.plot { height: 285px; width: 100%; contain: layout paint; }
.legend small::before { content: ''; display: inline-block; width: 16px; margin-right: 6px; vertical-align: middle; border-top: 3px solid var(--green); }
.legend small:nth-child(2)::before { border-color: var(--focus); }
.legend small:nth-child(3)::before { border-color: var(--negative); }
.legend small:last-child::before { border-top: 2px dashed var(--muted); }
.legend.bands :is(small:nth-child(2),small:nth-child(3))::before { border-color: var(--focus); border-width: 8px; opacity: .5; }
.legend.bands small:nth-child(3)::before { opacity: .2; }
</style>
