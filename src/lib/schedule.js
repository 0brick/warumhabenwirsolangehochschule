// Shared timetable engine: parses the published ICS feeds and derives every number
// shown on the page. Used by scripts/fetch-plans.mjs at build time and imported by
// the app for its types, so the page and the snapshot always agree.

/**
 * @typedef {{ day: string, minutes: number }} Point  day = "YYYY-MM-DD", minutes = wall-clock minutes since midnight (Europe/Berlin)
 * @typedef {object} CalendarEvent
 * @property {string} uid
 * @property {string} summary
 * @property {string} room      short room label, "ohne Raum" when the feed has none
 * @property {string} lecturer  empty when the feed names none
 * @property {string | null} module  exam module code ("IMPR"), null when the feed has none
 * @property {string} kind      one of KINDS
 * @property {Point} start
 * @property {Point} end
 * @property {string | null} stamp  last modification (DTSTAMP) as "YYYY-MM-DD"
 *
 * @typedef {{ label: string, hours: number }} Share
 * @typedef {{ events: number, days: number, hours: number }} Excluded
 * @typedef {{ from: string, to: string, days: number }} PracticeBlock
 * @typedef {object} GroupStats
 * @property {number} avg        mean teaching hours per week with teaching
 * @property {number} minWeek
 * @property {number} maxWeek
 * @property {number} weeks      weeks with at least one lesson
 * @property {number} days       days with at least one lesson
 * @property {number} longDays   days spanning more than 8 hours
 * @property {number} evenings   days ending at 18:00 or later
 * @property {number} total      teaching hours in the whole published plan
 * @property {string | null} first
 * @property {string | null} last
 * @property {string | null} planStand  newest DTSTAMP in the feed
 * @property {number} events     all events in the feed
 * @property {number} lessons    events counted as teaching
 * @property {Share[]} rooms
 * @property {Share[]} lecturers
 * @property {Share[]} subjects
 * @property {Share[]} weekdays
 * @property {{ practice: Excluded, exam: Excluded, selfStudy: Excluded, organisation: Excluded }} excluded
 * @property {PracticeBlock[]} practiceBlocks
 */

export const KINDS = /** @type {const} */ ({
  lesson: 'lesson',
  practice: 'practice',
  exam: 'exam',
  selfStudy: 'selfStudy',
  organisation: 'organisation',
})

/**
 * Events that are not teaching. Order matters: the first matching rule wins.
 * Practice phases are placeholder blocks that block the whole day in some feeds;
 * counting them would add ~9 hours of "Praxisphase" per day.
 * @type {[string, RegExp][]}
 */
const RULES = [
  [KINDS.practice, /^praxisphase\b/i],
  // Exam appointments, not modules about exams ("Wirtschaftsprüfung" is a course).
  [
    KINDS.exam,
    /(?:^|[\s:])(?:klausur|klausuren|prüfung|prüfungen|pruefung|pruefungen|testat|testate)(?=$|[\s:])|^wiederholungs?(?:klausur|prüfung)$/i,
  ],
  [KINDS.selfStudy, /^selbst[\s-]?studium$/i],
  [
    KINDS.organisation,
    /^(?:immatrikulation|semestereinführung|semestereinführungsgespräch|semesterabschlussgespräch)$/i,
  ],
]

export const weekdayLabels = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

const DAY_MS = 86_400_000

function round(value, digits = 1) {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function unescapeText(value) {
  return value.replace(/\\([\\nN,;])/g, (_, character) =>
    character === 'n' || character === 'N' ? '\n' : character,
  )
}

/** "20261001T074500" -> { day, minutes }. Returns null for all-day values. */
function parseTimestamp(raw, isUtc) {
  if (!raw) return null
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(?:(\d{2}))?(Z)?$/.exec(raw.trim())
  if (!match) return null
  const [, year, month, day, hour, minute, , zulu] = match
  if (zulu || isUtc) {
    const instant = Date.UTC(+year, +month - 1, +day, +hour, +minute)
    return berlinWallClock(instant)
  }
  return { day: `${year}-${month}-${day}`, minutes: Number(hour) * 60 + Number(minute) }
}

const berlinFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Wall-clock time in Berlin for a UTC instant. */
function berlinWallClock(instant) {
  const parts = Object.fromEntries(
    berlinFormat
      .formatToParts(new Date(instant))
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  )
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: (Number(parts.hour) % 24) * 60 + Number(parts.minute),
  }
}

/** Short, stable room label: "2.234 Mehrzweckraum (96)" -> "2.234". */
export function roomLabel(raw) {
  const value = unescapeText(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!value || /^(?:-*\s*kein raum|_?\s*leer|ohne\d*)$/i.test(value)) return 'ohne Raum'
  if (/^onlin/i.test(value)) return 'Online'
  const withoutCapacity = value.replace(/\s*\(\d+\)\s*$/, '')
  // Numbered rooms are unique by code; named rooms keep their full label.
  const code = /^\d\.[A-Za-z]?\d{2,3}/.exec(withoutCapacity)
  return code ? code[0] : withoutCapacity
}

function lecturerOf(description) {
  const first = unescapeText(description ?? '')
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean)
  if (!first || /^raum:/i.test(first)) return ''
  return first
}

const MODULE_CODE = /^[A-ZÄÖÜ][A-ZÄÖÜ0-9]{1,}(?:-[A-Z0-9]+)?$/
const LEADING_TIME = /^\d{1,2}(?:[:.]\d{2})?[-–]\d{1,2}(?:[:.]\d{2})?/

/**
 * Module code of an exam entry ("IMPR 9-11", "8-10 NATGL", "RALI 10:00-12:00").
 * The feeds repeat one exam once per room and student group; the code is what makes
 * it possible to count the exam itself instead of its slots. Entries that only
 * carry a time ("8-10 Uhr") return null.
 * @param {string} description
 * @param {string} lecturer
 * @returns {string | null}
 */
export function moduleOf(description, lecturer = lecturerOf(description)) {
  const lines = unescapeText(description ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  for (const line of lines) {
    // A lecturer line is a name ("Prof. Dr. X"); a module code line is not.
    if ((line === lecturer && /[a-zäöü]/.test(line)) || /^raum:/i.test(line)) continue
    for (const raw of line.split(/[\s,+;/]+/)) {
      const token = raw.replace(LEADING_TIME, '').replace(/[^A-Za-zÄÖÜäöü0-9-]/g, '')
      if (MODULE_CODE.test(token)) return token.toUpperCase()
    }
  }
  return null
}

export function kindOf(summary) {
  const value = summary.trim()
  for (const [kind, pattern] of RULES) {
    if (pattern.test(value)) return kind
  }
  return KINDS.lesson
}

/**
 * Parses an ICS feed into lesson and non-lesson events.
 * All-day entries (no time part) carry no teaching time and are ignored.
 * @param {string} text
 * @returns {CalendarEvent[]}
 */
export function parseCalendar(text) {
  const unfolded = String(text)
    .replace(/\r\n?/g, '\n')
    .replace(/\n[ \t]/g, '')
  const lines = unfolded.split('\n')
  /** @type {CalendarEvent[]} */
  const events = []
  /** @type {Record<string, { value: string, utc: boolean }> | null} */
  let fields = null

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      fields = {}
      continue
    }
    if (line === 'END:VEVENT') {
      if (fields) {
        const event = toEvent(fields)
        if (event) events.push(event)
      }
      fields = null
      continue
    }
    if (!fields) continue
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const head = line.slice(0, colon)
    const key = head.split(';')[0]
    // Only the properties the statistics need.
    if (!['UID', 'DTSTART', 'DTEND', 'SUMMARY', 'LOCATION', 'DESCRIPTION', 'DTSTAMP'].includes(key)) continue
    fields[key] = { value: line.slice(colon + 1), utc: /;VALUE=DATE(?:;|$)/.test(head) }
  }

  return events
}

function toEvent(fields) {
  const start = parseTimestamp(fields.DTSTART?.value, fields.DTSTART?.utc)
  const end = parseTimestamp(fields.DTEND?.value, fields.DTEND?.utc)
  if (!start || !end) return null
  // Half-open interval; drop zero/negative durations and cross-day entries
  // (the published feeds contain neither, and a lesson crossing midnight
  // cannot be attributed to a single teaching day).
  if (end.day !== start.day || end.minutes <= start.minutes) return null
  if (end.minutes - start.minutes > 16 * 60) return null

  const summary = unescapeText(fields.SUMMARY?.value ?? '').trim()
  if (!summary) return null

  const stamp = parseTimestamp(fields.DTSTAMP?.value, true)
  const description = fields.DESCRIPTION?.value ?? ''
  const lecturer = lecturerOf(description)

  return {
    uid: fields.UID?.value ?? '',
    summary,
    room: roomLabel(fields.LOCATION?.value ?? ''),
    lecturer,
    module: moduleOf(description, lecturer),
    kind: kindOf(summary),
    start,
    end,
    stamp: stamp?.day ?? null,
  }
}

/** Monday of the ISO week that contains `day`. */
export function weekKey(day) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return date.toISOString().slice(0, 10)
}

function dayIndex(day) {
  return Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS)
}

function weekdayIndex(day) {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7
}

/** Merges touching or overlapping intervals of one day. */
function mergeIntervals(entries) {
  const sorted = [...entries].sort((a, b) => a.start - b.start || a.end - b.end)
  /** @type {{ start: number, end: number }[]} */
  const merged = []
  for (const entry of sorted) {
    const last = merged.at(-1)
    if (last && entry.start <= last.end) last.end = Math.max(last.end, entry.end)
    else merged.push({ start: entry.start, end: entry.end })
  }
  return merged
}

/**
 * Attributes the merged teaching time of a day to rooms, lecturers and subjects.
 * When parallel entries overlap, each gets the share of the overlap it covers,
 * so the shares add up to the actual attendance time instead of double counting.
 */
function attribute(blocks, entries, buckets) {
  for (const block of blocks) {
    const duration = block.end - block.start
    const overlapping = entries
      .map((entry) => ({
        entry,
        overlap:
          Math.min(entry.end.minutes, block.end) - Math.max(entry.start.minutes, block.start),
      }))
      .filter((item) => item.overlap > 0)
    const weightSum = overlapping.reduce((sum, item) => sum + item.overlap, 0)
    if (!weightSum) continue

    for (const { entry, overlap } of overlapping) {
      const share = (overlap / weightSum) * duration
      for (const [key, value] of buckets) {
        const label = value(entry)
        if (!label) continue
        key.set(label, (key.get(label) ?? 0) + share)
      }
    }
  }
}

function toShares(minutes, totalMinutes) {
  return [...minutes.entries()]
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({
      label,
      hours: round(value / 60, 2),
      share: totalMinutes ? round((value / totalMinutes) * 100, 1) : 0,
    }))
}

function emptyExcluded() {
  return { events: 0, days: 0, hours: 0 }
}

/** Academic semester of a day: winter term Oct–Mar, summer term Apr–Sep. */
function semesterKey(day) {
  const [year, month] = day.split('-').map(Number)
  if (month >= 10) return `WS${year}`
  if (month <= 3) return `WS${year - 1}`
  return `SS${year}`
}

/** Titles that name no exam of their own, only the format. */
const GENERIC_EXAM_TITLE =
  /^(?:klausur|klausuren|prüfung|prüfungen|schriftliche prüfungen|mündliche prüfung|wiederholungsklausur|wiederholungsprüfung|testat|testate)$/i

/**
 * Identity of an exam: its module within one semester. The feeds repeat the same
 * exam once per room and student group, so counting entries would inflate the
 * number. Without a module code, a distinctive title identifies the exam; a
 * generic title leaves the exam day as the only usable identity.
 */
function examKey(event) {
  const identity =
    event.module ??
    (GENERIC_EXAM_TITLE.test(event.summary) ? `day:${event.start.day}` : `title:${event.summary}`)
  return `${identity}@${semesterKey(event.start.day)}`
}

/** Merged busy time of one non-teaching category. */
function excludedOf(list) {
  /** @type {Map<string, { start: number, end: number }[]>} */
  const byDay = new Map()
  for (const event of list) {
    const entries = byDay.get(event.start.day) ?? []
    entries.push({ start: event.start.minutes, end: event.end.minutes })
    byDay.set(event.start.day, entries)
  }
  let minutes = 0
  for (const entries of byDay.values()) {
    minutes += mergeIntervals(entries).reduce((sum, block) => sum + block.end - block.start, 0)
  }
  return { events: list.length, days: byDay.size, hours: round(minutes / 60, 1) }
}

/**
 * Computes all group statistics from parsed events.
 * @param {CalendarEvent[]} events
 * @returns {GroupStats}
 */
export function summarize(events) {
  const lessons = events.filter((event) => event.kind === KINDS.lesson)

  /** @type {Map<string, CalendarEvent[]>} */
  const byDay = new Map()
  for (const event of lessons) {
    const list = byDay.get(event.start.day) ?? []
    list.push(event)
    byDay.set(event.start.day, list)
  }

  /** @type {Map<string, number>} */
  const weekMinutes = new Map()
  /** @type {Map<string, number>} */
  const weekdayMinutes = new Map()
  /** @type {Map<string, number>} */
  const roomMinutes = new Map()
  /** @type {Map<string, number>} */
  const lecturerMinutes = new Map()
  /** @type {Map<string, number>} */
  const subjectMinutes = new Map()

  let totalMinutes = 0
  let longDays = 0
  let evenings = 0
  const teachingDays = []

  for (const [day, entries] of byDay) {
    const blocks = mergeIntervals(
      entries.map((entry) => ({ start: entry.start.minutes, end: entry.end.minutes })),
    )
    const dayMinutes = blocks.reduce((sum, block) => sum + block.end - block.start, 0)
    const dayStart = blocks[0].start
    const dayEnd = blocks.at(-1).end

    totalMinutes += dayMinutes
    teachingDays.push(day)
    weekMinutes.set(weekKey(day), (weekMinutes.get(weekKey(day)) ?? 0) + dayMinutes)
    weekdayMinutes.set(
      weekdayIndex(day),
      (weekdayMinutes.get(weekdayIndex(day)) ?? 0) + dayMinutes,
    )

    if (dayEnd - dayStart > 8 * 60) longDays += 1
    if (dayEnd >= 18 * 60) evenings += 1

    attribute(
      blocks,
      entries,
      /** @type {Map<string, (event: CalendarEvent) => string>[]} */ ([
        [roomMinutes, (event) => event.room],
        [lecturerMinutes, (event) => event.lecturer || 'ohne Angabe'],
        [subjectMinutes, (event) => event.summary],
      ]),
    )
  }

  const weeks = [...weekMinutes.values()]
  const teachingWeekCount = weekMinutes.size
  const sortedDays = teachingDays.sort()

  /** @type {Record<string, Excluded>} */
  const excluded = {
    practice: emptyExcluded(),
    exam: emptyExcluded(),
    selfStudy: emptyExcluded(),
    organisation: emptyExcluded(),
  }

  for (const kind of Object.keys(excluded)) {
    const list = events.filter((event) => event.kind === kind)
    if (!list.length) continue
    excluded[kind] = excludedOf(list)
  }

  // One exam per module and semester, not one per slot, room or student group.
  const examEvents = events.filter((event) => event.kind === KINDS.exam)
  if (examEvents.length) {
    excluded.exam = {
      ...excludedOf(examEvents),
      events: new Set(examEvents.map((event) => examKey(event))).size,
    }
  }

  const practiceDays = [...new Set(events.filter((event) => event.kind === KINDS.practice).map((event) => event.start.day))].sort()
  const teachingDaySet = new Set(teachingDays)
  const hasTeachingBetween = (from, to) => {
    for (let index = dayIndex(from) + 1; index < dayIndex(to); index += 1) {
      if (teachingDaySet.has(new Date(index * DAY_MS).toISOString().slice(0, 10))) return true
    }
    return false
  }
  /** @type {PracticeBlock[]} */
  const practiceBlocks = []
  for (const day of practiceDays) {
    const last = practiceBlocks.at(-1)
    // Bridge weekends and holidays between two listed practice days, but never
    // join two phases that have teaching in between.
    if (last && dayIndex(day) - dayIndex(last.to) <= 7 && !hasTeachingBetween(last.to, day)) {
      last.to = day
      last.days += 1
    } else {
      practiceBlocks.push({ from: day, to: day, days: 1 })
    }
  }

  const stamps = events.map((event) => event.stamp).filter(Boolean).sort()

  return {
    avg: teachingWeekCount ? round(weeks.reduce((a, b) => a + b, 0) / teachingWeekCount / 60) : 0,
    minWeek: teachingWeekCount ? round(Math.min(...weeks) / 60) : 0,
    maxWeek: teachingWeekCount ? round(Math.max(...weeks) / 60) : 0,
    weeks: teachingWeekCount,
    days: byDay.size,
    longDays,
    evenings,
    total: round(totalMinutes / 60),
    first: sortedDays[0] ?? null,
    last: sortedDays.at(-1) ?? null,
    planStand: stamps.at(-1) ?? null,
    events: events.length,
    lessons: lessons.length,
    rooms: toShares(roomMinutes, totalMinutes),
    lecturers: toShares(lecturerMinutes, totalMinutes),
    subjects: toShares(subjectMinutes, totalMinutes),
    weekdays: weekdayLabels
      .map((label, index) => ({ label, minutes: weekdayMinutes.get(index) ?? 0 }))
      .filter((entry) => entry.minutes > 0)
      .map(({ label, minutes }) => ({
        label,
        hours: round(minutes / 60, 2),
        share: totalMinutes ? round((minutes / totalMinutes) * 100, 1) : 0,
      })),
    excluded,
    practiceBlocks,
  }
}

/** Convenience: parse and summarize in one step. */
export function analyze(text) {
  return summarize(parseCalendar(text))
}
