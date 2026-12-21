import { fetchText } from '../lib/http.js';
import { translateDiscipline, translateGender } from '../lib/disciplines.js';

const sectors = [
  { code: 'AL', sport: 'ski-alpin' },
  { code: 'JP', sport: 'skispringen' },
  { code: 'NK', sport: 'nordische-kombination' },
  { code: 'CC', sport: 'langlauf' },
  { code: 'SB', sport: 'snowboard' },
  { code: 'FS', sport: 'ski-freestyle' },
];

const categories = [
  { code: 'WC', series: 'Weltcup' },
  { code: 'WSC', series: 'WM' },
];

const feedUrl = (seasonCode, sectorCode, categoryCode) =>
  `https://www.fis-ski.com/DB/services/public/icalendar-feed-fis-events.html?seasoncode=${seasonCode}&sectorcode=${sectorCode}&categorycode=${categoryCode}`;

function unfoldLines(ics) {
  return ics.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
}

function parseIcsEvents(ics) {
  const events = [];
  let current = null;
  for (const line of unfoldLines(ics)) {
    if (line === 'BEGIN:VEVENT') current = {};
    else if (line === 'END:VEVENT') {
      if (current) events.push(current);
      current = null;
    } else if (current) {
      const separator = line.indexOf(':');
      if (separator < 0) continue;
      const key = line.slice(0, separator).split(';')[0];
      current[key] = line.slice(separator + 1);
    }
  }
  return events;
}

function parseIcsDate(value) {
  const match = value?.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match;
  if (!hour) return { date: `${year}-${month}-${day}`, timeKnown: false };
  return { iso: `${year}-${month}-${day}T${hour}:${minute}:00Z`, timeKnown: true };
}

function parseDescription(description = '') {
  const text = description.replace(/\\n/g, '\n').replace(/\\E/g, '\nE').replace(/\\,/g, ',').replace(/\\;/g, ';');
  const field = name => text.match(new RegExp(`^\\s*${name}:\\s*(.*)$`, 'mi'))?.[1].trim();
  const localTimes = [...text.matchAll(/^(Run|Round|Heat)\s*(\d+)\s*loc:\s*(\d{1,2}:\d{2})/gim)].map(match => ({ label: `${match[1]} ${match[2]}`, time: match[3] }));
  return {
    cancelled: /^\s*cancelled/i.test(text),
    rescheduled: text.match(/^\s*cancelled:\s*rescheduled to (.*)$/im)?.[1]?.trim(),
    gender: field('Gender'),
    event: field('Event'),
    category: field('Category'),
    resultsUrl: text.match(/https:\/\/www\.fis-ski\.com\/DB\/general\/results\.html\S*/)?.[0],
    localTimes,
  };
}

function parseSummary(summary = '') {
  const match = summary.match(/^(.*?)\s*\(([A-Z]{3})\)\s*-\s*(.*)$/);
  if (!match) return { venue: summary, country: '', title: summary };
  return { venue: match[1].trim(), country: match[2], title: match[3].trim() };
}

const earliestPlausibleLocalHour = 6;

const startsAtNight = localTimes => localTimes.length > 0 && Number(localTimes[0].time.split(':')[0]) < earliestPlausibleLocalHour;

function toCompetition(event, sector, category) {
  const description = parseDescription(event.DESCRIPTION);
  const summary = parseSummary(event.SUMMARY?.replace(/\\,/g, ','));
  const parsedStart = parseIcsDate(event.DTSTART);
  if (!parsedStart) return null;
  const start = parsedStart.timeKnown && startsAtNight(description.localTimes) ? { date: parsedStart.iso.slice(0, 10), timeKnown: false } : parsedStart;
  if (!start.timeKnown) description.localTimes = [];
  const isTraining = /training/i.test(description.event ?? '');
  const isQualification = /qualification/i.test(description.event ?? '');
  return {
    id: `fis-${event.UID}`,
    source: 'fis',
    sport: sector.sport,
    series: category.series,
    discipline: translateDiscipline(description.event ?? summary.title),
    disciplineEn: (description.event ?? summary.title).replace(/\s+/g, ' ').trim(),
    gender: translateGender(description.gender),
    venue: summary.venue,
    country: summary.country,
    start: start.iso ?? `${start.date}T00:00:00Z`,
    timeKnown: start.timeKnown,
    localTimes: description.localTimes,
    cancelled: description.cancelled,
    note: description.rescheduled ? `verlegt: ${description.rescheduled}` : '',
    minor: isTraining || isQualification,
    url: description.resultsUrl ?? null,
    tags: /four hills/i.test(event.SUMMARY ?? '') ? ['Vierschanzentournee'] : [],
  };
}

async function fetchFis(season) {
  const competitions = [];
  for (const sector of sectors) {
    for (const category of categories) {
      const ics = await fetchText(feedUrl(season.endYear, sector.code, category.code));
      if (!ics) continue;
      for (const event of parseIcsEvents(ics)) {
        if (/^FIS Four Hills Tournament/i.test(event.SUMMARY ?? '') || /standings/i.test(event.SUMMARY ?? '')) continue;
        const competition = toCompetition(event, sector, category);
        if (competition) competitions.push(competition);
      }
    }
  }
  if (!competitions.length) throw new Error('FIS: no events found');
  return competitions;
}

export { fetchFis, parseIcsEvents, parseDescription, parseSummary, toCompetition };
