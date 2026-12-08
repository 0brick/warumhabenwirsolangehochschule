<script setup lang="ts">
import {
  ColorModeToggle,
  DataTable,
  FaqSection,
  HeroSection,
  SiteFooter,
  SiteHeader,
  StatsSection,
} from 'civic-ui'
import BarChart from './components/BarChart.vue'
import type { GroupTableRow } from './data/groups'
import {
  eveningChart,
  longDayChart,
  methodology,
  stats,
  tableColumns,
  tableRows,
  weeklyChart,
} from './data/groups'

const navItems = [
  { label: 'Graphen', href: '#graphen' },
  { label: 'Alle Gruppen', href: '#tabelle' },
  { label: 'So wurde gerechnet', href: '#methodik' },
]

const footerColumns = [
  {
    title: 'Auf dieser Seite',
    links: [
      { label: 'Graphen', href: '#graphen' },
      { label: 'Alle Gruppen', href: '#tabelle' },
      { label: 'So wurde gerechnet', href: '#methodik' },
    ],
  },
]
</script>

<template>
  <SiteHeader :items="navItems">
    <template #brand>
      <a href="/">Warum haben wir so lange Hochschule?</a>
    </template>
    <template #actions>
      <ColorModeToggle />
    </template>
  </SiteHeader>

  <main id="main-content">
    <HeroSection
      size="compact"
      background="primary"
      eyebrow="Stundenplanvergleich · Matrikel 2026 · DHSN Dresden"
      title="30,4 Stunden pro Woche."
      text="Kein anderer der 11 veröffentlichten Stundenpläne liegt höher. Die Graphen zeigen den Vergleich im ersten Studienjahr."
    />

    <StatsSection :stats="stats" />

    <section id="graphen" class="cui-section">
      <div class="cui-container">
        <h2>Vergleich</h2>
        <div class="charts">
          <BarChart
            title="Ø Veranstaltungsstunden pro Woche"
            note="Durchschnitt über alle Wochen mit Veranstaltungen. Oben unsere Gruppe 3IT26-1."
            unit="h"
            :rows="weeklyChart"
            :max="34"
          />
          <BarChart
            title="Lange Tage"
            note="Anteil der Präsenztage, an denen mehr als 8 Stunden zwischen erster und letzter Veranstaltung liegen."
            :rows="longDayChart"
            :max="100"
          />
          <BarChart
            title="Abende ab 18 Uhr"
            note="Anzahl der Präsenztage, die erst um 18:00 Uhr oder später enden."
            :rows="eveningChart"
          />
        </div>
      </div>
    </section>

    <section id="tabelle" class="cui-section cui-section--subtle">
      <div class="cui-container">
        <h2>Alle Gruppen im Überblick</h2>
        <DataTable
          :columns="tableColumns"
          :rows="tableRows"
          row-key="id"
          caption="Stundenplanvergleich aller veröffentlichten Gruppen der Matrikel 2026, sortiert nach Wochenstunden"
          striped
        >
          <template #cell-name="{ row }">
            <strong v-if="(row as GroupTableRow).me">{{ (row as GroupTableRow).name }}</strong>
            <template v-else>{{ (row as GroupTableRow).name }}</template>
          </template>
        </DataTable>
      </div>
    </section>

    <section id="methodik" class="cui-section">
      <div class="cui-container">
        <FaqSection title="So wurde gerechnet" :items="methodology" narrow />
      </div>
    </section>
  </main>

  <SiteFooter
    :columns="footerColumns"
    copyright="Stand 08.12.2026 · Daten: Webcal-Stundenpläne der DHSN Dresden · Keine offizielle Seite der Hochschule"
  >
    <template #brand>
      <span>Warum haben wir so lange Hochschule?</span>
    </template>
  </SiteFooter>
</template>
