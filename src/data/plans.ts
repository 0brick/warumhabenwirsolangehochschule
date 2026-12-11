import plans from './plans.json'

export interface Share {
  label: string
  hours: number
  share: number
}

export interface Excluded {
  /** Calendar entries, except for exams: there it is one per module and semester. */
  events: number
  days: number
  hours: number
}

export interface PracticeBlock {
  from: string
  to: string
  days: number
}

export interface Group {
  code: string
  programme: string
  programmeName: string
  matrikel: number
  /** Mean teaching hours per week that has teaching. */
  avg: number
  minWeek: number
  maxWeek: number
  weeks: number
  days: number
  longDays: number
  evenings: number
  total: number
  first: string | null
  last: string | null
  planStand: string | null
  events: number
  lessons: number
  rooms: Share[]
  lecturers: Share[]
  subjects: Share[]
  weekdays: Share[]
  excluded: Record<'practice' | 'exam' | 'selfStudy' | 'organisation', Excluded>
  practiceBlocks: PracticeBlock[]
}

export const groups: Group[] = plans.groups

/** Build time of the numbers, taken from the webcal feeds. */
export const fetchedAt: string = plans.fetchedAt

/** Newest first. */
export const matrikels: number[] = [...new Set(groups.map((group) => group.matrikel))].sort(
  (a, b) => b - a,
)

/** 30,4 statt 30.4 – deutsche Schreibweise. */
export const formatHours = (value: number) => value.toFixed(1).replace('.', ',')

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

/** "2026-12-21" -> "21.12.2026" */
export const formatDay = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

export const formatBlock = (block: PracticeBlock) =>
  block.from === block.to ? formatDay(block.from) : `${formatDay(block.from)}–${formatDay(block.to)}`

export const groupsOf = (matrikel: number) =>
  groups.filter((group) => group.matrikel === matrikel).sort((a, b) => b.avg - a.avg)

export function overviewOf(matrikel: number) {
  const list = groupsOf(matrikel)
  const values = list.map((group) => group.avg)
  return {
    count: list.length,
    avg: values.reduce((sum, value) => sum + value, 0) / values.length,
    min: Math.min(...values),
    max: Math.max(...values),
  }
}

/** Same scale for every Matrikel so the bars stay comparable between tabs. */
export const chartCeiling = Math.ceil(Math.max(...groups.map((group) => group.avg)) / 5) * 5

export interface ChartRow {
  label: string
  value: number
  display: string
}

export const chartOf = (matrikel: number): ChartRow[] =>
  groupsOf(matrikel).map((group) => ({
    label: group.code,
    value: group.avg,
    display: formatHours(group.avg),
  }))

export const columns = [
  { key: 'code', label: 'Gruppe' },
  { key: 'programmeName', label: 'Studiengang' },
  { key: 'avg', label: 'Ø h/Woche', align: 'right' },
  { key: 'maxWeek', label: 'Max. Woche', align: 'right' },
  { key: 'weeks', label: 'Theoriewochen', align: 'right' },
  { key: 'days', label: 'Tage', align: 'right' },
  { key: 'longDays', label: 'Lange Tage', align: 'right' },
  { key: 'evenings', label: 'Abende ab 18 Uhr', align: 'right' },
  { key: 'total', label: 'Gesamt h', align: 'right' },
]

export interface TableRow {
  id: string
  code: string
  programmeName: string
  avg: string
  maxWeek: string
  weeks: string
  days: string
  longDays: string
  evenings: string
  total: string
}

export const tableOf = (matrikel: number): TableRow[] =>
  groupsOf(matrikel).map((group) => ({
    id: group.code,
    code: group.code,
    programmeName: group.programmeName,
    avg: formatHours(group.avg),
    maxWeek: formatHours(group.maxWeek),
    weeks: String(group.weeks),
    days: String(group.days),
    longDays: `${group.longDays}\u00a0(${Math.round((group.longDays / group.days) * 100)}\u00a0%)`,
    evenings: String(group.evenings),
    total: String(Math.round(group.total)),
  }))

export interface ShareRow {
  label: string
  hours: number
  /** Whole percent; all rows of one list add up to exactly 100. */
  percent: number
}

/**
 * Keeps the largest entries and folds the rest into one row, then rounds to whole
 * percentages with the largest-remainder method so the list sums up to 100 %.
 */
export function topShares(items: Share[], limit = 8): ShareRow[] {
  const head = items.slice(0, limit)
  const rest = items.slice(limit)
  const rows = rest.length
    ? [
        ...head,
        {
          label: `Übrige (${rest.length})`,
          hours: rest.reduce((sum, item) => sum + item.hours, 0),
          share: rest.reduce((sum, item) => sum + item.share, 0),
        },
      ]
    : head

  const total = rows.reduce((sum, row) => sum + row.hours, 0)
  if (!total) return []

  const exact = rows.map((row) => (row.hours / total) * 100)
  const whole = exact.map((value) => Math.floor(value))
  let remainder = 100 - whole.reduce((sum, value) => sum + value, 0)
  const byFraction = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction)

  for (const { index } of byFraction) {
    if (remainder <= 0) break
    whole[index] = (whole[index] ?? 0) + 1
    remainder -= 1
  }

  return rows.map((row, index) => ({
    label: row.label,
    hours: row.hours,
    percent: whole[index] ?? 0,
  }))
}

export const excludedLabels = {
  practice: 'Praxisphase',
  exam: 'Prüfungen',
  selfStudy: 'Selbststudium',
  organisation: 'Organisatorisches',
} as const

export const methodology = [
  {
    question: 'Welche Termine werden berücksichtigt?',
    answer:
      'Grundlage sind ausschließlich Lehrveranstaltungen. Praxisphasen, Prüfungen, Selbststudium und organisatorische Termine wie die Immatrikulation sind im Kalender enthalten, werden jedoch nicht als Unterrichtszeit gewertet. Der Umfang der nicht berücksichtigten Termine ist im Detailfenster jeder Gruppe ausgewiesen.',
  },
  {
    question: 'Wie werden Praxisphasen erkannt?',
    answer:
      'Einige Studiengänge führen die Praxisphase als eigene Termine im Kalender, in der Regel mit dem Titel „Praxisphase“ und ohne Raumangabe. Diese Blöcke werden erkannt und vollständig ausgeschlossen; andernfalls würden je Praxistag rund neun Stunden Unterricht angerechnet. Bei den übrigen Studiengängen enthält der Kalender für diesen Zeitraum keine Veranstaltungen. Solche Wochen werden ebenfalls nicht als Theoriewoche gezählt.',
  },
  {
    question: 'Wie werden Prüfungen gezählt?',
    answer:
      'Die Prüfungspläne führen eine Prüfung mehrfach auf, unter anderem je Raum und Studierendengruppe. Gezählt wird deshalb jede Prüfung eines Moduls je Semester einmal. Nennt der Kalender kein Modulkürzel, zählt ein eigener Prüfungstitel wie „mündliche Prüfung Englisch“ einmal je Semester; bleibt nur eine allgemeine Bezeichnung, gilt jeder Prüfungstag als eine Prüfung. In die Wochenstunden fließen Prüfungen ohnehin nicht ein.',
  },
  {
    question: 'Welcher Zeitansatz gilt für eine Stunde?',
    answer:
      'Eine Unterrichtsstunde umfasst 60 Minuten. Ein Block von 90 Minuten entspricht demnach 1,5 Stunden. Pausen zwischen zwei Blöcken werden nicht angerechnet. Gleichzeitige Einträge, etwa für parallele Untergruppen, werden nur einmal gezählt.',
  },
  {
    question: 'Wie wird der Wochendurchschnitt berechnet?',
    answer:
      'Die gesamte Unterrichtszeit wird durch die Anzahl der Kalenderwochen geteilt, in denen Lehrveranstaltungen stattfinden. Wochen ohne Veranstaltungen – Ferien, Praxisphasen, Prüfungswochen – beeinflussen den Durchschnitt daher nicht. Grundlage ist der vollständige veröffentlichte Plan einschließlich aller bereits enthaltenen Semester.',
  },
  {
    question: 'Wie werden Raum-, Lehrkräfte- und Fächeranteile berechnet?',
    answer:
      'Jede Unterrichtsminute wird dem Raum, der Lehrkraft und dem Fach des jeweiligen Termins zugeordnet. Bei zeitlichen Überschneidungen wird die betroffene Zeit im Verhältnis aufgeteilt. Die Anteile beziehen sich auf die gesamte Unterrichtszeit der Gruppe und ergeben zusammen 100 Prozent.',
  },
  {
    question: 'Was kennzeichnet lange Tage und Abende?',
    answer:
      'Ein Tag gilt als lang, wenn zwischen der ersten und der letzten Veranstaltung mehr als acht Stunden liegen. Als Abendtermin zählt eine Veranstaltung, die um 18:00 Uhr oder später endet.',
  },
  {
    question: 'Warum sind die Gesamtstunden nur eingeschränkt vergleichbar?',
    answer:
      'Die Pläne sind unterschiedlich weit veröffentlicht. Wochenmittel und Anteilswerte sind daher aussagekräftiger als die Gesamtsumme.',
  },
  {
    question: 'Woher stammen die Daten?',
    answer:
      'Aus den Webcal-Stundenplänen unter planlos.dd.dhsn.de. Ein direkter Abruf im Browser ist nicht möglich, da die Endpunkte keine CORS-Header senden. Die Daten werden daher zweimal täglich durch GitHub Actions abgerufen und beim Veröffentlichen neu berechnet. Der aktuelle Datenstand ist oben und in der Fußzeile angegeben.',
  },
]
