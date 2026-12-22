<script setup lang="ts">
defineProps<{ items: Array<{ label: string, value: string, hint?: string, tone?: 'positive' | 'error' }> }>()
</script>

<template>
  <dl class="panel metric-row">
    <div v-for="item in items" :key="item.label">
      <dt>{{ item.label }}</dt>
      <dd :class="item.tone">
        {{ item.value }}
        <small v-if="item.hint">{{ item.hint }}</small>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
.metric-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 152px), 1fr)); gap: 20px; }
.metric-row > div { container-type: inline-size; }
.metric-row dt { color: var(--muted); font-size: 14px; }
.metric-row dd { font-size: clamp(17px, 12cqi, 27px); font-weight: 650; letter-spacing: -.03em; }
.metric-row dd small { margin-top: 2px; letter-spacing: normal; }
@media (max-width: 700px) {
  .metric-row { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 16px 10px; }
  .metric-row dt { font-size: 13px; }
}
</style>
