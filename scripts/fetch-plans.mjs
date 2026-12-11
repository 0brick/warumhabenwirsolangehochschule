// Fetches the published DHSN webcal timetables and precomputes every number shown
// on the page. The feeds send no CORS headers, so this runs in Node (build/CI)
// instead of the browser; the page itself never talks to planlos.dd.dhsn.de.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { summarize, parseCalendar } from '../src/lib/schedule.js'

const BASE = 'https://planlos.dd.dhsn.de/webcal/gruppe/'
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/plans.json')

const CODES = [
  '3AM24-1', '3AM25-1', '3AM26-1',
  '3BK24-1', '3BK25-1', '3FB26-1', '3FV26-1', '3HA26-1',
  '3HD24-1', '3HD25-1', '3HT24-1', '3HT25-1',
  '3HT26-1', '3ID24-1', '3ID25-1', '3IN26-1',
  '3IT24-1', '3IT24-2', '3IT25-1', '3IT26-1',
  '3LE26-1', '3LM24-1', '3LM25-1', '3MI23-1',
  '3MI24-1', '3MI25-1', '3MI26-1', '3SP24-1',
  '3SP24-2', '3SP25-1', '3SP25-2', '3SP26-1',
  '3SP26-2', '3VM24-1', '3VM25-1', '3WI24-1',
  '3WI24-2', '3WI25-1', '3WI25-2', '3WI26-1',
  '3WI26-2',
]

// Short programme names as published in the subtitle of the corresponding /plan/ page.
const PROGRAMS = {
  AM: 'Agrarmanagement',
  BK: 'FW-Bank',
  FB: 'Bank',
  FV: 'Versicherungsmanagement',
  HA: 'BW-Handel',
  HD: 'BW-Handel',
  HT: 'Holz- und Holzwerkstoffe',
  ID: 'BW-Industrie',
  IN: 'BW-Industrie',
  IT: 'Informationstechnik',
  LE: 'Lebensmittelmanagement',
  LM: 'Lebensmittelmanagement',
  MI: 'Medieninformatik',
  SP: 'SPC',
  VM: 'Versicherungsmanagement',
  WI: 'Wirtschaftsinformatik',
}

async function fetchCalendar(code) {
  let lastError
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(BASE + code, { signal: AbortSignal.timeout(25_000) })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return await response.text()
    } catch (error) {
      lastError = error
      await new Promise((done) => setTimeout(done, attempt * 1000))
    }
  }
  throw lastError
}

/** Keep the last known numbers for a group whose fetch failed. */
async function previousGroups() {
  try {
    return JSON.parse(await readFile(OUT, 'utf8')).groups ?? []
  } catch {
    return []
  }
}

const previous = await previousGroups()
const groups = []
const failed = []

for (const code of CODES) {
  try {
    const stats = summarize(parseCalendar(await fetchCalendar(code)))
    // A calendar without teaching events is useless as a comparison base.
    if (!stats.lessons) throw new Error('no teaching events in calendar')
    const programme = code.slice(1, 3)
    groups.push({
      code,
      programme,
      programmeName: PROGRAMS[programme] ?? programme,
      matrikel: 2000 + Number(code.slice(3, 5)),
      ...stats,
    })
  } catch (error) {
    failed.push(`${code}: ${error.message}`)
    const old = previous.find((group) => group.code === code)
    if (old) groups.push(old)
  }
}

if (!groups.length) {
  console.error('No timetable could be fetched — keeping the existing plans.json.')
  process.exit(0)
}

groups.sort((a, b) => b.matrikel - a.matrikel || b.avg - a.avg)

await mkdir(dirname(OUT), { recursive: true })
await writeFile(OUT, `${JSON.stringify({ fetchedAt: new Date().toISOString(), groups }, null, 2)}\n`)

const taught = groups.map((group) => group.avg)
console.log(
  `plans.json: ${groups.length} Gruppen, Ø ${Math.min(...taught)}–${Math.max(...taught)} h/Woche`,
)
const practice = groups.filter((group) => group.practiceBlocks?.length)
if (practice.length) {
  console.log(
    `Praxisphasen im Kalender ausgeschlossen: ${practice.map((group) => group.code).join(', ')}`,
  )
}
if (failed.length) console.warn(`kept previous data for:\n  ${failed.join('\n  ')}`)
