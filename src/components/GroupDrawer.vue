<script setup lang="ts">
import { computed } from 'vue'
import { Modal } from 'civic-ui'
import ShareBars from './ShareBars.vue'
import {
  excludedLabels,
  formatBlock,
  formatDay,
  formatHours,
  topShares,
  type Group,
} from '../data/plans'

const props = defineProps<{ group: Group | null }>()
const emit = defineEmits<{ close: [] }>()

type ExcludedKey = keyof typeof excludedLabels

const rooms = computed(() => topShares(props.group?.rooms ?? []))
const lecturers = computed(() => topShares(props.group?.lecturers ?? []))
const subjects = computed(() => topShares(props.group?.subjects ?? []))
const weekdays = computed(() => topShares(props.group?.weekdays ?? [], 7))

const figures = computed(() => {
  const group = props.group
  if (!group) return []
  return [
    { label: 'Ø pro Woche', value: `${formatHours(group.avg)} h` },
    { label: 'Stärkste Woche', value: `${formatHours(group.maxWeek)} h` },
    { label: 'Theoriewochen', value: String(group.weeks) },
    { label: 'Unterrichtstage', value: String(group.days) },
    {
      label: 'Lange Tage',
      value: `${group.longDays} (${Math.round((group.longDays / group.days) * 100)} %)`,
    },
    { label: 'Abende ab 18 Uhr', value: String(group.evenings) },
    { label: 'Gesamt', value: `${Math.round(group.total)} h` },
    { label: 'Planstand', value: group.planStand ? formatDay(group.planStand) : '–' },
  ]
})

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`

function describeExcluded(key: ExcludedKey, events: number, days: number, hours: number) {
  if (key === 'practice') return `${plural(days, 'Tag', 'Tage')} · Platzhalter, keine Veranstaltung`
  const count = key === 'exam' ? plural(events, 'Prüfung', 'Prüfungen') : plural(events, 'Termin', 'Termine')
  const span =
    key === 'exam' ? `${plural(days, 'Tag', 'Tage')} mit Prüfungen` : plural(days, 'Tag', 'Tage')
  return `${count} · ${span} · ${formatHours(hours)} h`
}

const excluded = computed(() => {
  const group = props.group
  if (!group) return []
  return (Object.keys(excludedLabels) as ExcludedKey[])
    .map((key) => ({ key, label: excludedLabels[key], ...group.excluded[key] }))
    .filter((row) => row.events > 0)
    .map((row) => ({
      key: row.key,
      label: row.label,
      value: describeExcluded(row.key, row.events, row.days, row.hours),
    }))
})
</script>

<template>
  <Modal
    :model-value="Boolean(group)"
    placement="end"
    :title="group?.code ?? 'Gruppe'"
    @update:model-value="(open: boolean) => { if (!open) emit('close') }"
  >
    <div v-if="group" class="drawer">
      <p class="drawer-sub">{{ group.programmeName }} · Matrikel {{ group.matrikel }}</p>
            <p v-if="group.first && group.last" class="drawer-range">
        Erfasster Zeitraum: {{ formatDay(group.first) }} bis {{ formatDay(group.last) }}
      </p>

      <dl class="figures">
        <div v-for="figure in figures" :key="figure.label" class="figure">
          <dt>{{ figure.label }}</dt>
          <dd>{{ figure.value }}</dd>
        </div>
      </dl>

      <div v-if="group.practiceBlocks.length" class="practice">
        <h3 class="section-title">Praxisphasen im Kalender</h3>
        <ul class="practice-list">
          <li v-for="block in group.practiceBlocks" :key="block.from">
            {{ formatBlock(block) }}
            <span class="muted">· {{ block.days }} Tage</span>
          </li>
        </ul>
        <p class="note">Die Einträge dienen als Platzhalter und werden nicht als Unterrichtszeit gewertet.</p>
      </div>

      <ShareBars title="Unterrichtszeit nach Wochentag" :items="weekdays" />
      <ShareBars title="Unterrichtszeit nach Raum" :items="rooms" />
      <ShareBars title="Unterrichtszeit nach Lehrkraft" :items="lecturers" />
      <ShareBars title="Unterrichtszeit nach Fach" :items="subjects" />

      <section v-if="excluded.length" class="excluded">
        <h3 class="section-title">Nicht berücksichtigt</h3>
        <p class="note">
          {{ group.lessons }} der {{ group.events }} Kalendertermine sind Lehrveranstaltungen.
        </p>
        <dl class="figures">
          <div v-for="row in excluded" :key="row.key" class="figure">
            <dt>{{ row.label }}</dt>
            <dd>{{ row.value }}</dd>
          </div>
        </dl>
        <p v-if="excluded.some((row) => row.key === 'exam')" class="note">
          Prüfungen sind je Modul und Semester einmal gezählt; im Kalender stehen sie oft mehrfach.
        </p>
      </section>

      <a
        class="plan-link"
        :href="`https://planlos.dd.dhsn.de/plan/${group.code}`"
        target="_blank"
        rel="noopener"
      >
        Vollständigen Stundenplan öffnen ↗
      </a>
    </div>
  </Modal>
</template>

<style scoped>
.drawer {
  display: grid;
  /* Cap the column at the drawer width; an implicit auto column would grow to the
     widest child and push the content past the drawer edge on narrow phones. */
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cui-space-5);
  padding-block: var(--cui-space-2) var(--cui-space-7);
}

.drawer-sub {
  margin: 0;
  font-size: var(--cui-fz-sm);
  color: var(--cui-text-muted);
}

.drawer-range {
  margin: calc(-1 * var(--cui-space-4)) 0 0;
  font-size: var(--cui-fz-sm);
  color: var(--cui-text-muted);
}

.figures {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--cui-space-3);
  margin: 0;
}

.figure {
  display: grid;
  gap: var(--cui-space-1);
}

.figure dt {
  font-size: var(--cui-fz-sm);
  color: var(--cui-text-muted);
}

.figure dd {
  margin: 0;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.section-title {
  margin: 0;
  font-size: var(--cui-fz-base);
  font-weight: 600;
}

.practice {
  display: grid;
  gap: var(--cui-space-2);
  padding: var(--cui-space-3) var(--cui-space-4);
  background: var(--cui-bg-subtle);
  border-radius: var(--cui-radius-md);
}

.practice-list {
  display: grid;
  gap: var(--cui-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
  font-variant-numeric: tabular-nums;
}

.muted {
  color: var(--cui-text-muted);
}

.note {
  margin: 0;
  font-size: var(--cui-fz-sm);
  color: var(--cui-text-muted);
}

.excluded {
  display: grid;
  gap: var(--cui-space-3);
}

.plan-link {
  font-weight: 600;
  text-underline-offset: 0.2em;
}
</style>
