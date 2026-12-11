# Stundenplanvergleich

Wochenstunden, lange Tage, Abendtermine sowie Raum-, Lehrkräfte- und Fächerverteilung der
DHSN-Stundenpläne, je Matrikel. Statische Vue-3-Seite mit civic-ui, gebaut aus den
veröffentlichten Webcal-Plänen unter `planlos.dd.dhsn.de`.

## Rechnung

`src/lib/schedule.js` ist der gemeinsame Rechenkern (Node und Browser):

- ICS-Parsing nach RFC 5545 (gefaltete Zeilen, TZID, `DTSTAMP`, Text-Escapes)
- Klassifikation der Termine: Lehrveranstaltung, Praxisphase, Prüfung, Selbststudium,
  Organisatorisches. Nur Lehrveranstaltungen zählen als Unterrichtszeit.
- `Praxisphase`-Blöcke einiger Studiengänge sind Platzhalter über den ganzen Tag und werden
  vollständig ausgeschlossen, statt als neun Stunden Unterricht gezählt zu werden.
- Tage werden zu Blöcken zusammengefasst: parallele Einträge zählen einmal, Pausen nicht.
- Der Wochendurchschnitt ist Unterrichtszeit geteilt durch die Zahl der Kalenderwochen mit
  Lehrveranstaltungen (Praxis-, Ferien- und Prüfungswochen verzerren ihn nicht).
- Raum-, Lehrkräfte-, Fach- und Wochentagsanteile werden zeitanteilig berechnet; bei
  Überschneidungen wird die gemeinsame Zeit im Verhältnis aufgeteilt.

Tests: `npm test` (node:test, deckt Klassifikation, Wochenlogik, Verschneidung und
Zeitanteile ab).

## Daten

Die Endpunkte senden keine CORS-Header, der Browser kann sie also nicht direkt lesen.
`scripts/fetch-plans.mjs` holt die 41 Feeds, rechnet sie mit dem gemeinsamen Kern und schreibt
`src/data/plans.json` samt Datenstand.

Abgerufen wird beim Build in GitHub Actions: `.github/workflows/deploy.yml` läuft zweimal am Tag
und bei jedem Push, ruft `npm run data` auf und schiebt das Ergebnis nach GitHub Pages. Die Seite
bleibt statisch, es läuft kein Server, und es kostet nichts. Fällt ein Abruf aus, bleiben die
alten Werte stehen.

Wer ohne neuen Deploy aktualisieren will, kann die JSON in einen eigenen Branch committen und
im Browser von `raw.githubusercontent.com` laden (CORS ist dort erlaubt). Für Aktualität im
Sekundentakt bräuchte es einen Proxy wie einen Cloudflare Worker (kostenloses Kontingent); für
Stundenpläne reicht der Build.

## Befehle

```sh
npm install
npm run dev       # Daten aktualisieren, Dev-Server starten
npm run data      # nur die Kalender abrufen und plans.json neu schreiben
npm test          # Rechenkern testen
npm run build     # Daten aktualisieren, Type-Check und Produktionsbuild
```
