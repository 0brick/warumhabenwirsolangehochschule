import assert from 'node:assert/strict'
import { test } from 'node:test'
import { kindOf, moduleOf, parseCalendar, roomLabel, summarize } from '../src/lib/schedule.js'

/** Builds a minimal ICS feed around the given events. */
function feed(events) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:test',
    ...events.map((event) => [
      'BEGIN:VEVENT',
      `UID:${event.uid ?? event.start}-${event.summary}`,
      `DTSTAMP:${event.stamp ?? '20261211T092245Z'}`,
      `DTSTART;TZID=Europe/Berlin:${event.start}`,
      `DTEND;TZID=Europe/Berlin:${event.end}`,
      `SUMMARY:${event.summary}`,
      `LOCATION:${event.location ?? '2.234 Mehrzweckraum (96)'}`,
      `DESCRIPTION:${event.description ?? 'Prof. Dr. Test\\nRaum: 2.234 Mehrzweckraum (96)'}`,
      'END:VEVENT',
    ].join('\r\n')),
    'END:VCALENDAR',
  ].join('\r\n')
}

const lesson = (start, end, summary = 'Algebra/Analysis', extra = {}) => ({
  start,
  end,
  summary,
  ...extra,
})

/** Exam entry; `module` lands in the third description line like in the real feeds. */
const exam = (start, end, module, extra = {}) => ({
  start,
  end,
  summary: 'schriftliche Prüfungen',
  description: `Raum: 2.234 Mehrzweckraum (96)\\n8-10 ${module}`,
  ...extra,
})

test('practice phases in the calendar are not teaching time', () => {
  const stats = summarize(
    parseCalendar(
      feed([
        // A practice day is blocked with five placeholder slots from 07:45 to 17:00.
        ...[
          ['074500', '091500'],
          ['094500', '111500'],
          ['114500', '131500'],
          ['134500', '151500'],
          ['153000', '170000'],
        ].map(([start, end], index) => ({
          uid: `practice-${index}`,
          start: `20261221T${start}`,
          end: `20261221T${end}`,
          summary: 'Praxisphase',
          location: '--- kein Raum',
          description: 'Raum: --- kein Raum',
        })),
        lesson('20261201T074500', '20261201T091500'),
        lesson('20261208T074500', '20261208T091500'),
      ]),
    ),
  )

  assert.equal(stats.lessons, 2, 'only the two lectures count')
  assert.equal(stats.days, 2)
  assert.equal(stats.total, 3)
  assert.equal(stats.weeks, 2)
  assert.equal(stats.avg, 1.5)
  assert.equal(stats.excluded.practice.days, 1)
  assert.equal(stats.excluded.practice.events, 5)
  assert.deepEqual(stats.practiceBlocks, [{ from: '2026-12-21', to: '2026-12-21', days: 1 }])
})

test('exams, self-study and organisational dates are reported separately', () => {
  const stats = summarize(
    parseCalendar(
      feed([
        lesson('20261201T074500', '20261201T091500'),
        lesson('20261201T094500', '20261201T111500', 'KLAUSUR: Klausur'),
        lesson('20261201T114500', '20261201T131500', 'Selbst-Studium'),
        lesson('20261202T074500', '20261202T091500', 'Immatrikulation'),
        lesson('20261202T094500', '20261202T111500', 'Wiederholungsklausur'),
      ]),
    ),
  )

  assert.equal(stats.lessons, 1)
  assert.equal(stats.total, 1.5)
  assert.equal(stats.excluded.exam.events, 2)
  assert.equal(stats.excluded.exam.hours, 3)
  assert.equal(stats.excluded.selfStudy.hours, 1.5)
  assert.equal(stats.excluded.organisation.hours, 1.5)
})

test('module codes are read from the exam description', () => {
  assert.equal(moduleOf('Prof. Dr. X\\nRaum: 2.234 (96)\\n8-10 NATGL'), 'NATGL')
  assert.equal(moduleOf('Raum: 2.234 (96)\\n10:30-12:30 CGUCA'), 'CGUCA')
  assert.equal(moduleOf('Raum: 2.234 (96)\\n08-10MGUPR 2.234mitAM'), 'MGUPR')
  assert.equal(moduleOf('Raum: 2.234 (96)\\n8-10 Uhr'), null)
  assert.equal(moduleOf('Raum: 2.234 (96)\\nlt. Plan 08-10:00 Uh'), null)
})

test('one exam per module and semester, not one per slot', () => {
  const stats = summarize(
    parseCalendar(
      feed([
        lesson('20261201T074500', '20261201T091500'),
        // Same exam published twice for two rooms on the same day.
        exam('20270212T074500', '20270212T091500', 'IMPR'),
        exam('20270212T094500', '20270212T111500', 'IMPR'),
        // Same exam split over a second day.
        exam('20270213T074500', '20270213T091500', 'IMPR'),
        // Retake in the following semester is a separate exam.
        exam('20270510T074500', '20270510T091500', 'IMPR'),
      ]),
    ),
  )

  assert.equal(stats.excluded.exam.events, 2, 'IMPR in the winter term and in the summer term')
  assert.equal(stats.excluded.exam.days, 3)
  assert.equal(stats.excluded.exam.hours, 6)
})

test('exams without a module code count once per exam day', () => {
  const slot = (day, start, end) => ({
    start: `${day}T${start}`,
    end: `${day}T${end}`,
    summary: 'Wiederholungsklausur',
    description: 'Raum: 2.234 Mehrzweckraum (96)\\n8-10 Uhr',
  })

  const stats = summarize(
    parseCalendar(
      feed([
        lesson('20261201T074500', '20261201T091500'),
        slot('20270212', '074500', '091500'),
        slot('20270212', '094500', '111500'),
        slot('20270216', '074500', '091500'),
      ]),
    ),
  )

  assert.equal(stats.excluded.exam.events, 2)
  assert.equal(stats.excluded.exam.days, 2)
  assert.equal(stats.excluded.exam.hours, 4.5)
})

test('a distinctive exam title counts once even across several days', () => {
  const oral = (day) => ({
    start: `${day}T074500`,
    end: `${day}T091500`,
    summary: 'mündliche Prüfung Englisch',
    description: 'Raum: 2.K18 AB UG (31)',
  })

  const stats = summarize(
    parseCalendar(
      feed([
        lesson('20261201T074500', '20261201T091500'),
        oral('20270602'),
        oral('20270603'),
      ]),
    ),
  )

  assert.equal(stats.excluded.exam.events, 1)
  assert.equal(stats.excluded.exam.days, 2)
})

test('parallel entries count once and split the attributed time', () => {
  const stats = summarize(
    parseCalendar(
      feed([
        lesson('20261201T074500', '20261201T091500', 'Algebra/Analysis', {
          uid: 'a',
          location: '2.234 Mehrzweckraum (96)',
          description: 'Prof. Dr. A\\nRaum: 2.234',
        }),
        lesson('20261201T074500', '20261201T091500', 'Algebra/Analysis', {
          uid: 'b',
          location: '3.104 ANB 1. OG Hörs. (72)',
          description: 'Prof. Dr. B\\nRaum: 3.104',
        }),
      ]),
    ),
  )

  assert.equal(stats.total, 1.5, 'one person cannot attend both at once')
  assert.equal(stats.days, 1)
  assert.equal(stats.rooms.length, 2)
  assert.equal(stats.rooms[0].hours, 0.75)
  assert.equal(stats.rooms[1].hours, 0.75)
  assert.equal(stats.rooms.reduce((sum, room) => sum + room.share, 0), 100)
})

test('touching entries form one block without a break', () => {
  const stats = summarize(
    parseCalendar(
      feed([
        lesson('20261201T074500', '20261201T091500'),
        lesson('20261201T091500', '20261201T104500'),
      ]),
    ),
  )

  assert.equal(stats.total, 3)
  assert.equal(stats.longDays, 0)
})

test('the weekly mean uses ISO weeks with teaching, not calendar weeks', () => {
  const stats = summarize(
    parseCalendar(
      feed([
        // Monday and Sunday of the same ISO week.
        lesson('20261102T074500', '20261102T091500'),
        lesson('20261108T074500', '20261108T091500'),
        // Two weeks later.
        lesson('20261116T074500', '20261116T091500'),
      ]),
    ),
  )

  assert.equal(stats.weeks, 2)
  assert.equal(stats.total, 4.5)
  assert.equal(stats.avg, 2.3, '4.5 h over 2 teaching weeks')
  assert.equal(stats.maxWeek, 3)
})

test('long days and evenings use the span of the day', () => {
  const stats = summarize(
    parseCalendar(
      feed([
        lesson('20261201T080000', '20261201T110000'),
        lesson('20261201T170000', '20261201T190000'),
      ]),
    ),
  )

  assert.equal(stats.longDays, 1, '11 hours between first and last')
  assert.equal(stats.evenings, 1, 'ends at 19:00')
  assert.equal(stats.total, 5)
})

test('practice days around a weekend form one phase', () => {
  const stats = summarize(
    parseCalendar(
      feed([
        lesson('20261218T074500', '20261218T170000', 'Praxisphase', { location: '_ leer' }),
        lesson('20261221T074500', '20261221T170000', 'Praxisphase', { location: '_ leer' }),
        lesson('20261222T074500', '20261222T170000', 'Praxisphase', { location: '_ leer' }),
      ]),
    ),
  )

  assert.deepEqual(stats.practiceBlocks, [{ from: '2026-12-18', to: '2026-12-22', days: 3 }])
})

test('practice phases with teaching in between stay separate', () => {
  const stats = summarize(
    parseCalendar(
      feed([
        lesson('20261218T074500', '20261218T170000', 'Praxisphase', { location: '_ leer' }),
        lesson('20261221T074500', '20261221T091500'),
        lesson('20261222T074500', '20261222T170000', 'Praxisphase', { location: '_ leer' }),
      ]),
    ),
  )

  assert.deepEqual(stats.practiceBlocks, [
    { from: '2026-12-18', to: '2026-12-18', days: 1 },
    { from: '2026-12-22', to: '2026-12-22', days: 1 },
  ])
})

test('exam modules are teaching, exam appointments are not', () => {
  assert.equal(kindOf('Wirtschaftsprüfung'), 'lesson')
  assert.equal(kindOf('Bilanzanalyse und Prüfungswesen'), 'lesson')
  assert.equal(kindOf('Sonderprüfung und Kozernabschlussprüfung'), 'lesson')
  assert.equal(kindOf('schriftliche Prüfungen'), 'exam')
  assert.equal(kindOf('Wiederholungsklausur'), 'exam')
  assert.equal(kindOf('KLAUSUR: Klausur'), 'exam')
})

test('room codes with a letter are shortened', () => {
  assert.equal(roomLabel('2.K18 AB UG (32)'), '2.K18')
  assert.equal(roomLabel('2.107 AB 1. OG (36)'), '2.107')
  assert.equal(roomLabel('_ leer'), 'ohne Raum')
  assert.equal(roomLabel('onlin Online-Veranstaltung'), 'Online')
})

test('DTSTAMP is converted from UTC to the Berlin date', () => {
  const stats = summarize(
    parseCalendar(
      feed([lesson('20261201T074500', '20261201T091500', 'Algebra/Analysis', {
        stamp: '20260101T233000Z',
      })]),
    ),
  )

  assert.equal(stats.planStand, '2026-01-02')
})

test('all-day entries are ignored', () => {
  const stats = summarize(
    parseCalendar(
      [
        'BEGIN:VCALENDAR',
        'BEGIN:VEVENT',
        'DTSTART;VALUE=DATE:20261201',
        'DTEND;VALUE=DATE:20261202',
        'SUMMARY:Praxisphase',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n'),
    ),
  )

  assert.equal(stats.events, 0)
  assert.equal(stats.avg, 0)
})

test('folded lines and escaped text are decoded', () => {
  const [event] = parseCalendar(
    [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'UID:x',
      'DTSTAMP:20261211T092245Z',
      'DTSTART;TZID=Europe/Berlin:20261201T074500',
      'DTEND;TZID=Europe/Berlin:20261201T091500',
      'SUMMARY:Kommunikation\\, Präsentation\\, wissensch. Arbeiten',
      'LOCATION:2.107 AB 1.OG (36)',
      'DESCRIPTION:Prof. Dr. Test\\nRaum: 2.107 AB 1.OG (36)\\nFeier IMMA 15:00',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n'),
  )

  assert.equal(event.summary, 'Kommunikation, Präsentation, wissensch. Arbeiten')
  assert.equal(event.room, '2.107')
  assert.equal(event.lecturer, 'Prof. Dr. Test')
})
