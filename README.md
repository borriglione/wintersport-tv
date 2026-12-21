# Winter sports on TV

Every winter sports World Cup and World Championship of the season on one page: start time, venue, TV channel and the official live stream. No ads, no tracking.

**Page:** https://borriglione.github.io/wintersport-tv/
**Calendar subscription:** `webcal://borriglione.github.io/wintersport-tv/wintersport.ics`

Sports: biathlon, alpine skiing, ski jumping, Nordic combined, cross-country skiing, snowboard, freestyle skiing, luge, bobsleigh, skeleton, speed skating, short track and figure skating.

The TV listings cover German free-to-air channels, so the page is aimed at viewers in Germany. Times are shown in German time (CET/CEST).

## How it works

A GitHub Actions workflow ([`update.yml`](.github/workflows/update.yml)) runs every two hours, on every push to `main`, and on demand. It runs the tests, fetches all sources, merges them and writes `public/data/program.json` and `public/wintersport.ics`. It then commits changed data and publishes the `public/` folder to GitHub Pages as a static site.

| What | Source |
| --- | --- |
| Biathlon | IBU results service (biathlonresults.com, JSON) |
| Alpine skiing, ski jumping, Nordic combined, cross-country, snowboard, freestyle | FIS calendars (iCal), World Cup and World Championships; start times for the next three weeks from the FIS event programs (PDF), which also fill in times the calendar lacks |
| Bobsleigh, skeleton | IBSF results list (HTML) |
| Luge | FIL results list (HTML, dates only, no start times) |
| Speed skating | ISU results service (api.isuresults.eu, JSON) |
| Figure skating, short track | Event list of isu-skating.com (front-api.isu.org, JSON); figure skating start times from the time schedule on results.isu.org once the ISU publishes it |
| TV Das Erste, ONE | ARD programme guide (about 8 days ahead) |
| TV ZDF, ZDFinfo, ZDFneo, 3sat | ZDF programme guide (about 3 weeks ahead) |
| TV SRF | SRF programme guide (about 7 days ahead) |
| Live streams | Winter sports and sport pages of the ARD Mediathek (including streams of the regional broadcasters such as BR) and ZDFsportstudio |

Broadcasts are matched to competitions by sport, day, venue, gender and time. A broadcast without a matching competition becomes an entry of its own. When a federation has not published a start time yet, the page takes it from the TV listing (marked “per TV”).

If a source fails, its last data from `data/cache/` stays in place and the workflow run shows a warning.

Eurosport is not included: eurosport.de blocks automated requests.

`data/manual.json` only holds labels for series that the federations do not mark in their data, such as the Four Hills Tournament. Competitions come exclusively from sources that can be fetched automatically.

## Running it locally

Node 26 and `pdftotext` (package `poppler-utils`) are all you need; there are no npm dependencies.

```bash
npm run update   # fetch all sources; only some: node scraper/index.js --only=zdf,ard
npm run serve    # http://localhost:8080/
npm test
```

## Language and settings

The page is available in German and English. Unless the visitor picks a language, the browser language decides: German for `de`, English otherwise. The chosen language, the sport filters and the toggles are stored in the browser's `localStorage`.

SRF broadcasts are hidden by default because they usually cannot be watched in Germany: the streams are restricted to Switzerland and the satellite signal is encrypted.

## Pictograms

The sport pictograms in `public/icons/` were designed by Parutakupiu and converted to SVG by Thadius856. They are in the public domain, see [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Olympic_sport_pictograms), for example [Biathlon pictogram.svg](https://commons.wikimedia.org/wiki/File:Biathlon_pictogram.svg).

## Notes

The TV listings come from the interfaces that the broadcasters' own websites use. There is no official licence for them. The page only links to the broadcasters' official offers and never shows third-party streams. No guarantee for any information.
