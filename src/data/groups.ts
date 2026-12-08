export interface GroupPlan {
  /** Full name as published in the timetable system. */
  name: string
  /** Short group code used as chart label. */
  short: string
  /** Average lesson hours per theory week. */
  avg: number
  /** Busiest week, in lesson hours. */
  maxWeek: number
  /** Days with more than 8 h between first and last lesson. */
  longDays: number
  /** Days with at least one lesson (denominator for longDays). */
  days: number
  /** Days that end at 18:00 or later. */
  evenings: number
  /** Total lesson hours in the published plans. */
  total: number
  /** Our own group, highlighted in charts. */
  me: boolean
}

const raw: [string, number, number, number, number, number, number, boolean][] = [
  ['3IT26-1', 30.4, 43.5, 64, 108, 52, 730, true],
  ['3HT26-1', 24.6, 39.0, 31, 111, 7, 615, false],
  ['3MI26-1', 22.4, 36.0, 23, 109, 22, 560, false],
  ['3AM26-1', 21.8, 51.2, 34, 105, 13, 611, false],
  ['3LE26-1', 20.8, 51.2, 30, 97, 15, 542, false],
  ['3SP26-2', 18.7, 36.0, 13, 59, 14, 300, false],
  ['3FB26-1 / -1.1', 16.2, 42.0, 12, 83, 4, 388, false],
  ['3SP26-1', 15.0, 37.5, 19, 63, 35, 330, false],
  ['3WI26-1 / -2', 14.5, 31.5, 7, 84, 3, 363, false],
  ['3IN26-1', 13.1, 25.5, 8, 71, 3, 314, false],
  ['3HA26-1 (BWL Handel)', 13.1, 28.5, 8, 71, 2, 314, false],
]

export const groups: GroupPlan[] = raw.map(
  ([name, avg, maxWeek, longDays, days, evenings, total, me]) => ({
    name,
    short: name.split(' ')[0]!,
    avg,
    maxWeek,
    longDays,
    days,
    evenings,
    total,
    me,
  }),
)

export const me = groups.find((group) => group.me)!

/** 30,4 statt 30.4 – deutsche Schreibweise. */
export const formatHours = (value: number) => value.toFixed(1).replace('.', ',')

export const formatPercent = (value: number) => `${Math.round(value)}\u00a0%`

const longDayRatio = (group: GroupPlan) => (group.longDays / group.days) * 100

export interface ChartRow {
  label: string
  value: number
  display: string
  me?: boolean
}

export const weeklyChart: ChartRow[] = [...groups]
  .sort((a, b) => b.avg - a.avg)
  .map((group) => ({
    label: group.short,
    value: group.avg,
    display: formatHours(group.avg),
    me: group.me,
  }))

export const longDayChart: ChartRow[] = [...groups]
  .sort((a, b) => longDayRatio(b) - longDayRatio(a))
  .map((group) => ({
    label: group.short,
    value: longDayRatio(group),
    display: formatPercent(longDayRatio(group)),
    me: group.me,
  }))

export const eveningChart: ChartRow[] = [...groups]
  .sort((a, b) => b.evenings - a.evenings)
  .map((group) => ({
    label: group.short,
    value: group.evenings,
    display: String(group.evenings),
    me: group.me,
  }))

export const stats = [
  {
    value: '2,3×',
    label: 'so viele Wochenstunden wie BWL Handel',
  },
  {
    value: 'Platz 1',
    label: 'von 11 veröffentlichten Gruppen',
  },
  {
    value: '59\u00a0%',
    label: 'der Präsenztage länger als 8 Stunden',
  },
]

export const tableColumns = [
  { key: 'name', label: 'Gruppe' },
  { key: 'avg', label: 'Ø h / Woche', align: 'right' },
  { key: 'maxWeek', label: 'Max. Woche', align: 'right' },
  { key: 'longDays', label: 'Lange Tage', align: 'right' },
  { key: 'evenings', label: 'Abends ab 18 Uhr', align: 'right' },
  { key: 'total', label: 'Gesamt h', align: 'right' },
]

export interface GroupTableRow {
  id: string
  name: string
  avg: string
  maxWeek: string
  longDays: string
  evenings: string
  total: string
  me: boolean
}

export const tableRows: GroupTableRow[] = groups.map((group) => ({
  id: group.name,
  name: group.name,
  avg: formatHours(group.avg),
  maxWeek: formatHours(group.maxWeek),
  longDays: `${group.longDays} von ${group.days}`,
  evenings: String(group.evenings),
  total: String(group.total),
  me: group.me,
}))

export const methodology = [
  {
    question: 'Was zählt als Stunde?',
    answer:
      'Eine Stunde sind 60 Minuten Veranstaltungszeit. Ein Block von 90 Minuten zählt 1,5 Stunden. Parallele Einträge zur gleichen Zeit (Untergruppen) zählen nur einmal.',
  },
  {
    question: 'Wie wird der Wochendurchschnitt berechnet?',
    answer:
      'Als Durchschnitt über alle Wochen, in denen die Gruppe Veranstaltungen hat. Praxiswochen ohne Veranstaltungen zählen nicht mit.',
  },
  {
    question: 'Was sind lange Tage und Abende?',
    answer:
      'Lange Tage: zwischen erster und letzter Veranstaltung liegen mehr als 8 Stunden. Abende: die Veranstaltung endet um 18:00 Uhr oder später.',
  },
  {
    question: 'Warum sind die Gesamtstunden nur bedingt vergleichbar?',
    answer:
      'Die Pläne sind unterschiedlich weit veröffentlicht, einige Gruppen starten erst im November. Der Wochendurchschnitt ist deshalb belastbarer als die Gesamtsumme.',
  },
  {
    question: 'Was fehlt in diesen Zahlen?',
    answer:
      'Nur Präsenzzeit. Selbststudium und Praxisphasen sind nicht enthalten, die Credits sind je Semester aber für alle Studiengänge gleich.',
  },
]
