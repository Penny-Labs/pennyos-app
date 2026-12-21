<script setup lang="ts">
import { ColorType, createChart, LineSeries, type IChartApi } from 'lightweight-charts'
import type { ChartPoint } from '~/utils/charts'

const props = defineProps<{ symbol: string, points: ChartPoint[], currency: string }>()
const scale = priceScale(props.points)
const host = ref<HTMLDivElement>()
const selected = shallowRef<ChartPoint>()
const last = computed(() => props.points.findLast(p => p.value !== null))
const current = computed(() => selected.value || last.value)
let chart: IChartApi | undefined

onMounted(() => {
  const css = getComputedStyle(host.value!)
  const color = (key: string) => css.getPropertyValue(key).trim()
  chart = createChart(host.value!, {
    autoSize: true,
    layout: { background: { type: ColorType.Solid, color: color('--panel') }, textColor: color('--muted'), attributionLogo: true },
    grid: { vertLines: { visible: false }, horzLines: { color: color('--line') } },
    timeScale: { borderVisible: false, fixLeftEdge: true, fixRightEdge: true, lockVisibleTimeRangeOnResize: true },
    rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.15, bottom: 0.23 } },
    handleScroll: { vertTouchDrag: false, mouseWheel: false },
    handleScale: { mouseWheel: false },
  })
  const style = { color: color('--green'), priceLineVisible: false, lastValueVisible: false }
  // TradingView skips whitespace when connecting a line. Hide just the
  // segment before a missing price and draw observations independently.
  const trend = chart.addSeries(LineSeries, { ...style, lineWidth: 2, crosshairMarkerVisible: false })
  trend.setData(props.points.map((point, i) => point.value === null
    ? { time: point.date }
    : { time: point.date, value: scale.coordinate(point.value), color: props.points[i + 1]?.value === null ? 'transparent' : style.color }))
  const markers = chart.addSeries(LineSeries, {
    ...style, lineVisible: false, pointMarkersVisible: true, pointMarkersRadius: 4,
  })
  const byDate = new Map(props.points.map(point => [Date.parse(point.date) / 1000, point]))
  markers.setData(props.points.map(point => point.value === null
    ? { time: point.date }
    : { time: point.date, value: scale.coordinate(point.value) }))
  chart.subscribeCrosshairMove(({ time }) => {
    selected.value = time === undefined ? undefined : byDate.get(typeof time === 'number' ? time
      : typeof time === 'string' ? Date.parse(time) / 1000 : Date.UTC(time.year, time.month - 1, time.day) / 1000)
  })
  chart.timeScale().fitContent()
})
onBeforeUnmount(() => chart?.remove())
</script>

<template>
  <div>
    <div v-if="current" class="row">
      <strong>{{ cash(current.value, currency) }} {{ currency }}</strong>
      <span>{{ current.date }}</span>
    </div>
    <small v-if="scale.offset">Vertical axis · Change from {{ cash(scale.offset, currency) }}</small>
    <div ref="host" class="plot" role="group" :aria-label="symbol + ' recorded unit prices'" />
    <small>
      <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">TradingView Lightweight Charts™</a>
      · Copyright (с) 2025 TradingView, Inc. · <a href="/licenses/index.html" target="_blank" rel="noopener">Chart credits</a>
    </small>
  </div>
</template>

<style scoped>
.plot { contain: layout paint; height: 244px; width: 100%; min-width: 0; margin-block: 12px; }
@media (max-width: 700px) { .plot { height: 196px; } }
</style>
