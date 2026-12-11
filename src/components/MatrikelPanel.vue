<script setup lang="ts">
import { computed, ref } from 'vue'
import { DataTable } from 'civic-ui'
import BarChart from './BarChart.vue'
import GroupDrawer from './GroupDrawer.vue'
import {
  chartCeiling,
  chartOf,
  columns,
  formatHours,
  groupsOf,
  overviewOf,
  tableOf,
  type Group,
  type TableRow,
} from '../data/plans'

const props = defineProps<{ matrikel: number }>()

const selected = ref<Group | null>(null)
const chart = computed(() => chartOf(props.matrikel))
const rows = computed(() => tableOf(props.matrikel))

function open(code: string) {
  selected.value = groupsOf(props.matrikel).find((group) => group.code === code) ?? null
}

const summary = computed(() => {
  const { count, avg, min, max } = overviewOf(props.matrikel)
  const groups = `${count} ${count === 1 ? 'Gruppe' : 'Gruppen'}`
  const range = count > 1 ? ` · Spanne ${formatHours(min)} bis ${formatHours(max)} h` : ''
  return `${groups} · Ø ${formatHours(avg)} h/Woche${range}`
})
</script>

<template>
  <div class="panel">
    <p class="panel-summary">{{ summary }}</p>
    <BarChart
      title="Ø Veranstaltungsstunden pro Woche"
      note="Mittelwert über alle Kalenderwochen mit Lehrveranstaltungen. Wochen ohne Unterricht sowie Praxisphasen, Prüfungen und Selbststudium bleiben unberücksichtigt."
      unit="h"
      :rows="chart"
      :max="chartCeiling"
      :on-select="open"
    />
    <p class="panel-hint">Eintrag auswählen, um Raum-, Lehrkräfte- und Fächerverteilung zu öffnen.</p>

    <ul class="group-list">
      <li v-for="row in rows" :key="row.id">
        <button
          type="button"
          class="group-row"
          :aria-label="`Details zu ${row.code} öffnen`"
          @click="open(row.code)"
        >
          <span class="group-head">
            <span class="group-code">{{ row.code }}</span>
            <span class="group-avg">{{ row.avg }}&nbsp;h</span>
          </span>
          <span class="group-meta">
            {{ row.programmeName }} · max. {{ row.maxWeek }}&nbsp;h · {{ row.weeks }} Wochen
          </span>
        </button>
      </li>
    </ul>

    <div class="table-wrap">
      <DataTable
        :columns="columns"
        :rows="rows"
        row-key="id"
        :caption="`Wochenstunden, lange Tage und Abendtermine der Gruppen der Matrikel ${matrikel}`"
        @row-click="(row: TableRow) => open(row.code)"
        striped
      >
        <template #cell-code="{ value }">
          {{ value }}<span class="cui-visually-hidden"> – Details öffnen</span>
        </template>
      </DataTable>
    </div>

    <GroupDrawer :group="selected" @close="selected = null" />
  </div>
</template>

<style scoped>
.panel {
  display: grid;
  gap: var(--cui-space-5);
  padding-block-start: var(--cui-space-5);
}

.panel-summary,
.panel-hint {
  margin: 0;
  font-size: var(--cui-fz-sm);
  color: var(--cui-text-muted);
}

.panel-hint {
  margin-block-start: calc(-1 * var(--cui-space-3));
}

/* Narrow screens get a tap list instead of the nine-column table, which would
   otherwise be a sideways-scrolling strip. */
.group-list {
  display: none;
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--cui-border);
  border-radius: var(--cui-radius-lg);
  overflow: hidden;
}

.group-list li + li {
  border-block-start: 1px solid var(--cui-border);
}

.group-row {
  display: grid;
  gap: var(--cui-space-1);
  width: 100%;
  padding: var(--cui-space-3) var(--cui-space-4);
  font: inherit;
  text-align: left;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}

.group-row:active {
  background: var(--cui-bg-subtle);
}

.group-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--cui-space-3);
}

.group-code {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.group-avg {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.group-meta {
  font-size: var(--cui-fz-sm);
  color: var(--cui-text-muted);
}

@media (width <= 640px) {
  .group-list {
    display: grid;
  }

  .table-wrap {
    display: none;
  }
}
</style>
