<script setup lang="ts">
import * as am5 from '@amcharts/amcharts5'
import * as xy from '@amcharts/amcharts5/xy'
import type { TimelinePoint, TimelineSeries } from '~/utils/timeline'

const props = defineProps<{ points: TimelinePoint[], series: TimelineSeries[], currency: string, label: string }>()
const host = useTemplateRef<HTMLDivElement>('host')
let root: am5.Root | undefined

function draw() {
  root?.dispose()
  const el = host.value!
  const canvas = am5.Root.new(el)
  root = canvas
  canvas.utc = true
  canvas.numberFormatter.set('smallNumberThreshold', 0)
  const css = getComputedStyle(el)
  const muted = am5.color(css.getPropertyValue('--muted').trim())
  const grid = am5.color(css.getPropertyValue('--outline').trim())
  const chart = canvas.container.children.push(xy.XYChart.new(canvas, {
    paddingTop: 8, paddingBottom: 17, paddingLeft: 0, paddingRight: 10,
    panX: false, panY: false, wheelX: 'none', wheelY: 'none',
  }))
  const x = xy.AxisRendererX.new(canvas, { minGridDistance: 62 })
  x.grid.template.set('visible', false)
  x.labels.template.setAll({ fill: muted, fontSize: 12, paddingTop: 9, oversizedBehavior: 'hide' })
  // Flow columns each represent a calendar bucket. Pace observations can
  // have uneven spacing around today's cutoff and use the actual UTC date.
  const timed = props.points[0]?.time !== undefined
  const categories = timed
    ? chart.xAxes.push(xy.DateAxis.new(canvas, {
        renderer: x, maxDeviation: 0, baseInterval: { timeUnit: 'day', count: 1 }, markUnitChange: false,
        dateFormats: { day: 'MMM d', week: 'MMM d', month: 'MMM yy', year: 'yyyy' },
      }))
    : chart.xAxes.push(xy.CategoryAxis.new(canvas, { renderer: x, categoryField: 'label', maxDeviation: 0 }))
  if (!timed) categories.data.setAll(props.points)
  const y = xy.AxisRendererY.new(canvas, { minGridDistance: 44 })
  y.labels.template.setAll({ fill: muted, fontSize: 12, paddingRight: 9 })
  y.grid.template.setAll({ stroke: grid, strokeOpacity: 0.35, strokeDasharray: [3, 4] })
  const nonnegative = props.points.every(point => point.values.every(n => n === null || n >= 0n))
  const values = chart.yAxes.push(xy.ValueAxis.new(canvas, {
    renderer: y, maxPrecision: 2, numberFormat: '#.##a', extraMax: 0.09,
    min: nonnegative ? 0 : undefined, extraMin: nonnegative ? 0 : 0.1,
  }))
  const baseline = values.createAxisRange(values.makeDataItem({ value: 0 }))
  baseline.get('grid')?.setAll({ strokeOpacity: 0.9, strokeDasharray: [] })
  props.series.forEach(({ name, color, style }, i) => {
    const paint = am5.color(color)
    const tooltip = am5.Tooltip.new(canvas, {
      labelText: '{range}\n' + name + '  {amount}', pointerOrientation: 'horizontal',
    })
    const options = {
      name, xAxis: categories, yAxis: values, valueYField: 'value',
      ...(timed ? { valueXField: 'time' } : { categoryXField: 'label' }),
      fill: paint, stroke: paint, tooltip,
    }
    const series = style === 'bar'
      ? chart.series.push(xy.ColumnSeries.new(canvas, options))
      : chart.series.push(style === 'step' ? xy.StepLineSeries.new(canvas, options) : xy.LineSeries.new(canvas, options))
    if (series instanceof xy.ColumnSeries) {
      series.columns.template.setAll({ width: am5.percent(84), maxWidth: 38, strokeOpacity: 0, cornerRadiusTL: 2, cornerRadiusTR: 2 })
    }
    else {
      series.strokes.template.setAll({ strokeWidth: 2.4, strokeDasharray: style === 'dashed' ? [5, 4] : [] })
      if (style === 'step') series.fills.template.setAll({ visible: true, fillOpacity: 0.065 })
      const dot = props.points.findLastIndex(point => point.values[i] != null)
      series.bullets.push((root, _series, item) => {
        if ((item.dataContext as { index: number }).index !== dot) return
        return am5.Bullet.new(root, { sprite: am5.Circle.new(root, { radius: 3.5, fill: paint }) })
      })
    }
    series.data.setAll(props.points.map((point, index) => {
      const value = point.values[i]
      return {
        index, time: point.time, label: point.label, range: point.range,
        // Only chart coordinates use floating point.
        value: value == null ? undefined : Number(value) / 100,
        amount: value == null ? '' : cash(fromCents(value), props.currency),
      }
    }))
  })
  const cursor = chart.set('cursor', xy.XYCursor.new(canvas, { behavior: 'none' }))
  cursor.lineY.set('visible', false)
  cursor.lineX.setAll({ stroke: muted, strokeOpacity: 0.65 })
}
onMounted(draw)
watch([() => props.points, () => props.series, () => props.currency], draw, { flush: 'post' })
onBeforeUnmount(() => root?.dispose())
</script>

<template>
  <div ref="host" role="img" class="timeline-plot" :aria-label="label" />
</template>

<style scoped>
.timeline-plot { height: 230px; width: 100%; min-width: 0; contain: layout paint; }
@media (max-width: 680px) { .timeline-plot { height: 190px; } }
</style>
