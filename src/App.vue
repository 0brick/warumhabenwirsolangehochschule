<script setup lang="ts">
import { ref } from 'vue'
import { ColorModeToggle, FaqSection, SiteFooter, SiteHeader, Tabs } from 'civic-ui'
import MatrikelPanel from './components/MatrikelPanel.vue'
import { fetchedAt, formatDateTime, matrikels, methodology } from './data/plans'

const tabItems = matrikels.map((year) => ({ id: String(year), label: String(year) }))
const active = ref(String(matrikels[0]))

const navItems = [
  { label: 'Vergleich', href: '#vergleich' },
  { label: 'So wird gerechnet', href: '#methodik' },
]

const footerColumns = [
  {
    title: 'Auf dieser Seite',
    links: [
      { label: 'Vergleich', href: '#vergleich' },
      { label: 'So wird gerechnet', href: '#methodik' },
    ],
  },
]
</script>

<template>
  <SiteHeader :items="navItems">
    <template #brand>
      <a href="/" class="brand">Stundenplanvergleich</a>
    </template>
    <template #actions>
      <ColorModeToggle />
    </template>
  </SiteHeader>

  <main id="main-content">
    <section id="vergleich" class="cui-section">
      <div class="cui-container">
        <h1 class="page-title">Stundenplanvergleich</h1>
        <p class="page-lead">
          Wochenstunden, lange Tage und Abendtermine der veröffentlichten Gruppen, gegliedert nach
          Matrikel. Berücksichtigt wird ausschließlich die Unterrichtszeit der Theoriephasen;
          Praxisphasen, Prüfungen und Selbststudium bleiben unberücksichtigt. Die Berechnung erfolgt
          aus den Webcal-Stundenplänen der DHSN Dresden. Datenstand:
          {{ formatDateTime(fetchedAt) }} Uhr.
        </p>

        <Tabs v-model="active" :tabs="tabItems" fill>
          <!-- One slot per Matrikel; add a slot when a new Matrikel is published. -->
          <template #2026><MatrikelPanel :matrikel="2026" /></template>
          <template #2025><MatrikelPanel :matrikel="2025" /></template>
          <template #2024><MatrikelPanel :matrikel="2024" /></template>
          <template #2023><MatrikelPanel :matrikel="2023" /></template>
        </Tabs>
      </div>
    </section>

    <!-- FaqSection brings its own section and container, so it must not be wrapped again. -->
    <FaqSection
      id="methodik"
      class="cui-section--subtle"
      title="So wird gerechnet"
      :items="methodology"
      narrow
    />
  </main>

  <SiteFooter
    :columns="footerColumns"
    :copyright="`Quelle: Webcal-Stundenpläne der DHSN Dresden (planlos.dd.dhsn.de), Datenstand ${formatDateTime(fetchedAt)} Uhr · Keine offizielle Seite der Hochschule`"
  />
</template>
