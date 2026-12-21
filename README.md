# Wintersport im TV

Alle Wintersport-Weltcups und Weltmeisterschaften der Saison auf einer Seite: Startzeit, Ort, TV-Sender und der offizielle Livestream – ohne Werbung, ohne Tracking.

**Seite:** https://borriglione.github.io/wintersport-tv/
**Kalender zum Abonnieren:** `webcal://borriglione.github.io/wintersport-tv/wintersport.ics`

Sportarten: Biathlon, Ski alpin, Skispringen, Nordische Kombination, Langlauf, Snowboard, Ski Freestyle, Rodeln, Bob, Skeleton, Eisschnelllauf, Shorttrack und Eiskunstlauf.

## So funktioniert es

Ein GitHub-Actions-Lauf ruft alle zwei Stunden die Quellen ab, führt sie zusammen und schreibt `public/data/program.json` und `public/wintersport.ics`. GitHub Pages liefert den Ordner `public/` als statische Seite aus.

| Was | Quelle |
| --- | --- |
| Biathlon | IBU-Ergebnisdienst (biathlonresults.com, JSON) |
| Ski alpin, Skispringen, Nordische Kombination, Langlauf, Snowboard, Freestyle | FIS-Kalender (iCal), Weltcup und WM |
| Bob, Skeleton | IBSF-Ergebnisliste (HTML) |
| Rodeln | FIL-Ergebnisliste (HTML, nur Daten ohne Uhrzeit) |
| Eisschnelllauf | ISU-Ergebnisdienst (api.isuresults.eu, JSON) |
| Eiskunstlauf, Shorttrack | Veranstaltungsliste von isu-skating.com (front-api.isu.org, JSON); Eiskunstlauf-Uhrzeiten aus dem Zeitplan auf results.isu.org, sobald die ISU ihn anlegt |
| TV Das Erste, ONE | ARD-Programm (etwa 8 Tage voraus) |
| TV ZDF, ZDFinfo, ZDFneo, 3sat | ZDF-Programm (etwa 3 Wochen voraus) |
| TV SRF | SRF-Programm (etwa 7 Tage voraus) |
| Livestreams | Wintersport-Seiten der ARD Mediathek und von ZDFsportstudio |

Die Sendungen werden den Wettkämpfen über Sportart, Tag, Ort, Geschlecht und Uhrzeit zugeordnet. Sendungen ohne passenden Wettkampf erscheinen als eigener Eintrag. Kennt ein Verband die Startzeit noch nicht, übernimmt die Seite die Zeit aus dem TV-Programm („laut TV“).

Fällt eine Quelle aus, bleibt ihr letzter Stand aus `data/cache/` stehen, und der Lauf meldet eine Warnung.

Eurosport ist nicht dabei: eurosport.de lässt keine automatischen Abrufe zu.

`data/manual.json` enthält nur Kennzeichen für Serien wie die Vierschanzentournee, die die Verbände in ihren Daten nicht markieren. Wettkämpfe kommen ausschließlich aus automatisch abrufbaren Quellen.

## Lokal

Node 22 genügt, es gibt keine Abhängigkeiten.

```bash
npm run update   # Quellen abrufen, nur einzelne: node scraper/index.js --only=zdf,ard
npm run serve    # http://localhost:8080/
npm test
```

## Sprache und Einstellungen

Die Seite gibt es auf Deutsch und Englisch. Ohne eigene Wahl entscheidet die Browsersprache: Deutsch bei `de`, sonst Englisch. Die Wahl über den Sprachknopf, die Sportarten-Filter und die Schalter werden im `localStorage` des Browsers gespeichert.

SRF-Sendungen sind standardmäßig ausgeblendet, weil sie in Deutschland meist nicht zu sehen sind: Die Streams sind auf die Schweiz beschränkt, der Satellitenempfang ist verschlüsselt.

## Piktogramme

Die Sportarten-Piktogramme unter `public/icons/` stammen von Parutakupiu (Entwurf) und Thadius856 (SVG) und sind gemeinfrei (Public Domain), siehe [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Olympic_sport_pictograms), z. B. [Biathlon pictogram.svg](https://commons.wikimedia.org/wiki/File:Biathlon_pictogram.svg).

## Hinweise

Die Programmdaten stammen aus den Schnittstellen, die die Webseiten der Sender selbst verwenden. Es gibt dafür keine offizielle Lizenz. Die Seite verlinkt nur auf die offiziellen Angebote der Sender und zeigt keine fremden Streams. Alle Angaben ohne Gewähr.
