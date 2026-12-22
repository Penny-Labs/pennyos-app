<script setup lang="ts">
import * as am5 from '@amcharts/amcharts5'
import * as xy from '@amcharts/amcharts5/xy'
import type { ChartPoint } from '~/utils/charts'

const props = defineProps<{ points: ChartPoint[], monthly?: boolean, activity?: boolean, spending?: boolean, label: string, currency?: string, units?: 'points' }>()
const emit = defineEmits<{ select: [date: string] }>()
const scale = computed(() => priceScale(props.activity || props.spending ? [] : props.points))
const el = ref<HTMLDivElement>()
let root: am5.Root | undefined

function draw(host: HTMLDivElement) {
  root?.dispose()
  const canvas = am5.Root.new(host)
  root = canvas
  canvas.utc = true
  // Avoid SI prefixes like "20m" for a two-cent change.
  canvas.numberFormatter.set('smallNumberThreshold', 0)
  const css = getComputedStyle(host)
  const color = (name: string) => am5.color(css.getPropertyValue(name).trim())
  const ink = color('--muted')
  const green = color('--green')
  const chart = canvas.container.children.push(xy.XYChart.new(canvas, {
    paddingTop: 8, paddingRight: 12, paddingLeft: 0, paddingBottom: 20,
    panX: false, panY: false, wheelX: 'none', wheelY: 'none',
  }))
  const xRenderer = xy.AxisRendererX.new(canvas, { minGridDistance: 72 })
  xRenderer.grid.template.set('visible', false)
  xRenderer.labels.template.setAll({ fill: ink, fontSize: 12, oversizedBehavior: 'hide' })
  const yRenderer = xy.AxisRendererY.new(canvas, { minGridDistance: 40 })
  yRenderer.labels.template.setAll({ fill: ink, fontSize: 12, paddingRight: 10 })
  yRenderer.grid.template.setAll({ stroke: color('--outline'), strokeOpacity: 0.32 })
  const xAxis = chart.xAxes.push(xy.DateAxis.new(canvas, {
    renderer: xRenderer,
    baseInterval: { timeUnit: props.monthly ? 'month' : 'day', count: 1 },
    markUnitChange: false, maxDeviation: 0,
    dateFormats: { day: 'MMM d', week: 'MMM d', month: 'MMM yy', year: 'yyyy' },
  }))
  const nonnegative = props.spending && props.points.every(p => p.value === null || !p.value.startsWith('-'))
  const yAxis = chart.yAxes.push(xy.ValueAxis.new(canvas, {
    renderer: yRenderer, min: nonnegative ? 0 : undefined, extraMax: 0.12, extraMin: nonnegative ? 0 : 0.1,
    maxPrecision: props.units ? 0 : 2, numberFormat: props.units ? '#' : '#.##a',
  }))
  const data = props.points.map(p => ({
    date: p.date, time: Date.parse(p.date),
    label: props.monthly ? p.date.slice(0, 7) : p.date,
    amount: p.value === null ? undefined : scale.value.coordinate(p.value),
    display: props.units && p.value !== null ? Number(p.value) + ' points' : cash(p.value, props.currency),
    out: Number(p.out ?? 0), outDisplay: cash(p.out ?? '0.00'),
  }))
  if (props.activity || props.spending) {
    for (const key of ['amount', 'out'] as const) {
      const incoming = key === 'amount'
      if (!data.some(point => point[key])) continue
      const series = chart.series.push(xy.ColumnSeries.new(canvas, {
        xAxis, yAxis, valueXField: 'time', valueYField: key, clustered: false,
        fill: incoming ? green : ink,
      }))
      series.columns.template.setAll({
        width: am5.percent(72), maxWidth: 44, cursorOverStyle: props.activity ? 'pointer' : 'default', strokeOpacity: 0,
        tooltipText: props.spending ? '{label} · {display}' : incoming ? '{label} · In {display}' : '{label} · Out {outDisplay}',
      })
      if (props.activity) series.columns.template.events.on('click', (ev) => {
        const point = ev.target.dataItem?.dataContext as { date: string } | undefined
        if (point) emit('select', point.date)
      })
      series.data.setAll(data)
    }
  }
  else {
    // Draw exact observations. Do not interpolate an account's value
    // across days without a complete set of balances.
    const series = chart.series.push(xy.LineSeries.new(canvas, {
      xAxis, yAxis, valueXField: 'time', valueYField: 'amount', connect: !!props.units, stroke: green,
    }))
    series.strokes.template.setAll({ strokeWidth: 2 })
    series.bullets.push(() => am5.Bullet.new(canvas, {
      sprite: am5.Circle.new(canvas, { radius: 4, fill: green, tooltipText: '{label} · {display}' }),
    }))
    series.data.setAll(data)
  }
}

onMounted(() => draw(el.value!))
watch(() => props.points, () => draw(el.value!))
onBeforeUnmount(() => root?.dispose())
</script>

<template>
  <small v-if="scale.offset">Vertical axis · Change in {{ currency ?? 'USD' }} from {{ cash(scale.offset, currency) }}</small>
  <div ref="el" role="group" :aria-label="label" class="money-chart" />
</template>

<style scoped>
.money-chart { contain: layout paint; height: 232px; min-width: 0; width: 100%; font-size: 12px; }
@media (max-width: 700px) { .money-chart { height: 200px; } }
</style>
