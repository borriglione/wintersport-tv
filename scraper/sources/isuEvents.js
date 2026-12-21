import { fetchText } from '../lib/http.js';
import { zonedToUtcIso } from '../lib/time.js';

const listUrl = page => `https://front-api.isu.org/events/list?language_code=en&page=${page}`;

const disciplines = [
  { id: '1', sport: 'eiskunstlauf' },
  { id: '3', sport: 'shorttrack' },
];

const seriesBySubType = [
  [/^world championships$/i, 'WM'],
  [/^european championships$/i, 'EM'],
  [/^four continents/i, 'Vier Kontinente'],
  [/^isu grand prix$/i, 'Grand Prix'],
  [/^isu world tour$/i, 'World Tour'],
];

const eventNamesDe = [
  [/team trophy/i, 'World Team Trophy'],
  [/grand prix final/i, 'Grand-Prix-Finale'],
  [/world championships/i, 'Weltmeisterschaft'],
  [/european championships/i, 'Europameisterschaft'],
  [/four continents/i, 'Vier-Kontinente-Meisterschaft'],
];

async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', site_type: 'fan', language_code: 'en', 'User-Agent': 'Mozilla/5.0 (compatible; wintersport-tv/1.0; +https://github.com/borriglione/wintersport-tv)' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

async function fetchEventList(disciplineId) {
  const events = [];
  for (let page = 1; page <= 10; page++) {
    const data = await postJson(listUrl(page), { discipline_id: disciplineId, season: '', state: '', slug: '', module: 'home', page });
    events.push(...(data.data ?? []));
    if (data.is_next_page !== 'Y') break;
  }
  return events;
}

const shortName = name => name.replace(/^ISU\s+(Figure Skating|Short Track)\s+/i, '').replace(/^Grand Prix\s+/i, 'Grand Prix ').trim();

function seriesOf(event) {
  if (/team trophy/i.test(event.name)) return 'Team Trophy';
  return seriesBySubType.find(([pattern]) => pattern.test(event.event_sub_type_name ?? ''))?.[1] ?? '';
}

function nameDeOf(event) {
  const english = shortName(event.name);
  const match = eventNamesDe.find(([pattern]) => pattern.test(event.name));
  return match ? match[1] : english.replace(/\s+\d{4}$/, '');
}

const categoryNames = {
  men: { discipline: 'Einzel', disciplineEn: 'Singles', gender: 'Männer' },
  women: { discipline: 'Einzel', disciplineEn: 'Singles', gender: 'Frauen' },
  pairs: { discipline: 'Paarlauf', disciplineEn: 'Pairs', gender: '' },
  'ice dance': { discipline: 'Eistanz', disciplineEn: 'Ice Dance', gender: '' },
};

const segmentNamesDe = {
  'short program': 'Kurzprogramm',
  'free skating': 'Kür',
  'rhythm dance': 'Rhythmustanz',
  'free dance': 'Kürtanz',
};

const cellTexts = row => [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(match => match[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim());

function parseSchedule(html) {
  const scheduleStart = html.search(/Time Schedule/i);
  if (scheduleStart < 0) return [];
  const entries = [];
  let date = null;
  for (const [row] of html.slice(scheduleStart).matchAll(/<tr[^>]*>[\s\S]*?<\/tr>/g)) {
    const [first, time, category, segment] = cellTexts(row);
    const dateMatch = first?.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (dateMatch) {
      date = `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`;
      continue;
    }
    const timeMatch = time?.match(/^(\d{1,2}):(\d{2})/);
    if (date && timeMatch && category && segment) entries.push({ date, time: `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`, category, segment });
  }
  return entries;
}

function segmentCompetitions(event, schedule, base) {
  return schedule
    .filter(entry => !/junior/i.test(entry.category))
    .map(entry => {
      const category = categoryNames[entry.category.toLowerCase()] ?? { discipline: entry.category, disciplineEn: entry.category, gender: '' };
      const segmentDe = segmentNamesDe[entry.segment.toLowerCase()] ?? entry.segment;
      return {
        ...base,
        id: `isu-${event.event_id}-${entry.date}-${entry.time}-${entry.category}-${entry.segment}`.replace(/\s+/g, '-'),
        discipline: `${category.discipline} ${segmentDe}`,
        disciplineEn: `${category.disciplineEn} ${entry.segment}`,
        gender: category.gender,
        start: zonedToUtcIso(entry.date, entry.time, event.time_zone || 'UTC'),
        timeKnown: true,
      };
    });
}

function cityName(city) {
  if (!city) return '';
  if (/[a-z]/.test(city)) return city;
  return city.toLowerCase().replace(/(^|[\s-])(\S)/g, (match, separator, letter) => `${separator}${letter.toUpperCase()}`);
}

const resultsUrl = (event, season) => (event.odf_code ? `https://results.isu.org/results/season${String(season.startYear).slice(2)}${String(season.endYear).slice(2)}/${event.odf_code}/` : null);

async function fetchIsuEvents(season) {
  const seasonLabel = `${season.startYear}/${season.endYear}`;
  const competitions = [];
  for (const discipline of disciplines) {
    const events = (await fetchEventList(discipline.id)).filter(event => event.season === seasonLabel && !/junior/i.test(`${event.name} ${event.event_sub_type_name}`));
    for (const event of events) {
      const series = seriesOf(event);
      const results = resultsUrl(event, season);
      const base = {
        source: 'isu-events',
        sport: discipline.sport,
        series,
        venue: cityName(event.city),
        country: event.country_code ?? '',
        cancelled: /cancel/i.test(event.state ?? ''),
        note: '',
        minor: false,
        url: results ?? `https://isu-skating.com/en/${discipline.sport === 'shorttrack' ? 'short-track' : 'figure-skating'}/events/eventdetail/${event.slug}/`,
        tags: [],
      };
      const schedule = discipline.sport === 'eiskunstlauf' && results && event.state !== 'Finished' ? parseSchedule((await fetchText(results).catch(() => null)) ?? '') : [];
      const segments = segmentCompetitions(event, schedule, base);
      if (segments.length) {
        competitions.push(...segments);
        continue;
      }
      competitions.push({
        ...base,
        series: '',
        id: `isu-${event.event_id}`,
        discipline: nameDeOf(event),
        disciplineEn: shortName(event.name),
        gender: '',
        start: `${event.from_date.slice(0, 10)}T00:00:00Z`,
        endDate: event.to_date.slice(0, 10),
        timeKnown: false,
      });
    }
  }
  if (!competitions.length) throw new Error('ISU events: no events found');
  return competitions;
}

export { fetchIsuEvents, parseSchedule };
