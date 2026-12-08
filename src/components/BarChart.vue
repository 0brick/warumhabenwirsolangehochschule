<script setup lang="ts">
import { computed } from 'vue'
import type { ChartRow } from '../data/groups'

const props = withDefaults(
  defineProps<{
    title: string
    note?: string
    rows: ChartRow[]
    /** Fixed scale maximum; defaults to the largest value. */
    max?: number
    /** Unit behind each value, e.g. "h". */
    unit?: string
  }>(),
  { note: '', max: 0, unit: '' },
)

const ceiling = computed(() =>
  props.max > 0 ? props.max : Math.max(...props.rows.map((row) => row.value), 1),
)

function barWidth(value: number) {
  return `${Math.min(100, Math.max(0, (value / ceiling.value) * 100))}%`
}
</script>

<template>
  <figure class="chart">
    <figcaption class="chart-caption">
      <h3 class="chart-title">{{ title }}</h3>
      <p v-if="note" class="chart-note">{{ note }}</p>
    </figcaption>
    <ul class="chart-rows">
      <li v-for="row in rows" :key="row.label" class="chart-row" :class="{ 'is-me': row.me }">
        <span class="chart-label">{{ row.label }}</span>
        <span class="chart-track" aria-hidden="true">
          <span class="chart-bar" :style="{ width: barWidth(row.value) }" />
        </span>
        <span class="chart-value">
          {{ row.display }}<template v-if="unit">&nbsp;{{ unit }}</template>
          <span v-if="row.me" class="cui-visually-hidden">, unsere Gruppe</span>
        </span>
      </li>
    </ul>
  </figure>
</template>

<style scoped>
.chart {
  margin: 0;
  padding: var(--cui-space-5);
  background: var(--cui-surface);
  border: 1px solid var(--cui-border);
  border-radius: var(--cui-radius-lg);
}

.chart-caption {
  margin: 0;
}

.chart-title {
  margin: 0;
  font-size: var(--cui-fz-h4);
}

.chart-note {
  max-width: 62ch;
  margin: var(--cui-space-2) 0 0;
  font-size: var(--cui-fz-sm);
  color: var(--cui-text-muted);
}

.chart-rows {
  display: grid;
  gap: 0.6rem;
  margin: var(--cui-space-5) 0 0;
  padding: 0;
  list-style: none;
}

.chart-row {
  display: grid;
  grid-template-columns: 9.2rem minmax(0, 1fr) 5.6rem;
  align-items: center;
  gap: var(--cui-space-3);
  font-size: var(--cui-fz-sm);
}

.chart-label {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--cui-text);
}

.chart-track {
  height: 1.8rem;
  overflow: hidden;
  background: var(--cui-bg-muted);
  border-radius: var(--cui-radius-sm);
}

.chart-bar {
  display: block;
  height: 100%;
  background: var(--cui-color-grey-500);
  border-radius: var(--cui-radius-sm);
}

.chart-value {
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--cui-text-muted);
  white-space: nowrap;
}

.chart-row.is-me .chart-label,
.chart-row.is-me .chart-value {
  color: var(--cui-text);
  font-weight: 700;
}

.chart-row.is-me .chart-bar {
  background: var(--cui-primary);
}

@media (width <= 480px) {
  .chart {
    padding: var(--cui-space-4);
  }

  .chart-row {
    grid-template-columns: 6.8rem minmax(0, 1fr) 5.2rem;
    gap: var(--cui-space-2);
  }
}
</style>
