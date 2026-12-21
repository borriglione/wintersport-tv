import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { fetchText } from '../lib/http.js';
import { addDays, berlinDate, zonedToUtcIso } from '../lib/time.js';

const lookAheadDays = 21;
const maxGapDaysWithinEvent = 3;

const countryTimeZones = {
  AND: 'Europe/Andorra',
  AUT: 'Europe/Vienna',
  AZE: 'Asia/Baku',
  BIH: 'Europe/Sarajevo',
  BUL: 'Europe/Sofia',
  CHN: 'Asia/Shanghai',
  CZE: 'Europe/Prague',
  EST: 'Europe/Tallinn',
  FIN: 'Europe/Helsinki',
  FRA: 'Europe/Paris',
  GER: 'Europe/Berlin',
  ITA: 'Europe/Rome',
  JPN: 'Asia/Tokyo',
  KOR: 'Asia/Seoul',
  NOR: 'Europe/Oslo',
  POL: 'Europe/Warsaw',
  SLO: 'Europe/Ljubljana',
  SRB: 'Europe/Belgrade',
  SUI: 'Europe/Zurich',
  SVK: 'Europe/Bratislava',
  SWE: 'Europe/Stockholm',
  TUR: 'Europe/Istanbul',
};

const months = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
const genders = { Women: 'Frauen', Men: 'Männer', Mixed: 'Mixed' };

const dayHeader = /^\s*(\d{2})\.(\d{2})\.(\d{4})\s+Event\b/;
const timedRow = /^\s*(\d{1,2}:\d{2})(?:\s*[–-]\s*\d{1,2}:\d{2})?\s+(\S.*?)(?:\s{2,}|$)/;
const raceReference = /(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) - (\S+) (Women|Men|Mixed)'s (\S+)\s*$/;
const startLabel = /start|1st run|first run/i;
const notAStart = /training|trial|meeting|prize|ceremony|draw|course|inspection|pcr/i;

function parseProgramText(text) {
  const starts = [];
  let date = null;
  let row = null;
  for (const line of text.split('\n')) {
    const header = line.match(dayHeader);
    if (header) {
      date = `${header[3]}-${header[2]}-${header[1]}`;
      row = null;
      continue;
    }
    const timed = line.match(timedRow);
    if (timed) row = { time: timed[1].padStart(5, '0'), label: timed[2].trim() };
    else if (!line.trim()) row = null;
    const reference = line.match(raceReference);
    if (!date || !row || !reference) continue;
    if (!startLabel.test(row.label) || notAStart.test(row.label)) continue;
    const [, , , category, gender, code] = reference;
    starts.push({ date, time: row.time, label: row.label, category, gender: genders[gender], code, qualification: category === 'QUA' || /Q$/.test(category) || code === 'SPQ' });
  }
  return starts;
}

const raceDay = competition => (competition.timeKnown ? berlinDate(competition.start) : competition.start.slice(0, 10));

function groupByEvent(competitions) {
  const byVenue = new Map();
  for (const competition of competitions) {
    const key = `${competition.url?.match(/sectorcode=(\w+)/)?.[1]}|${competition.venue}`;
    if (!byVenue.has(key)) byVenue.set(key, []);
    byVenue.get(key).push(competition);
  }
  const events = [];
  for (const races of byVenue.values()) {
    races.sort((a, b) => raceDay(a).localeCompare(raceDay(b)));
    let current = [];
    for (const race of races) {
      const previous = current.at(-1);
      if (previous && raceDay(race) > addDays(raceDay(previous), maxGapDaysWithinEvent)) {
        events.push(current);
        current = [];
      }
      current.push(race);
    }
    if (current.length) events.push(current);
  }
  return events;
}

function feedOffsetMinutes(races) {
  const timed = races.find(race => race.timeKnown && race.localTimes?.length);
  if (!timed) return null;
  const [hours, minutes] = timed.localTimes[0].time.split(':').map(Number);
  const utc = new Date(timed.start);
  const localMinutes = hours * 60 + minutes;
  const utcMinutes = utc.getUTCHours() * 60 + utc.getUTCMinutes();
  return ((localMinutes - utcMinutes + 36 * 60) % (24 * 60)) - 12 * 60;
}

function toUtc(date, time, races) {
  const offset = feedOffsetMinutes(races);
  if (offset !== null) return new Date(new Date(`${date}T${time}:00Z`).getTime() - offset * 60000).toISOString();
  const timeZone = countryTimeZones[races[0].country];
  return timeZone ? zonedToUtcIso(date, time, timeZone) : null;
}

function matchStarts(starts, races) {
  const earliestByRace = new Map();
  for (const start of starts) {
    const candidates = races.filter(race => raceDay(race) === start.date && race.gender === start.gender && /qualifikation/i.test(race.discipline) === start.qualification);
    if (candidates.length !== 1) continue;
    const [race] = candidates;
    const known = earliestByRace.get(race);
    if (!known || start.time < known.time) earliestByRace.set(race, start);
  }
  return [...earliestByRace].flatMap(([race, start]) => {
    const utc = toUtc(start.date, start.time, races);
    return utc ? [{ id: race.id, start: utc, localTime: start.time }] : [];
  });
}

const programLink = /data-link="(https:\/\/assets\.fis-ski\.com\/DB\/v2\/download\/competition-attachment\/[0-9a-f-]+\.pdf)"[^>]*?data-ga-download="Event Program"/;

async function pdfToText(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  const folder = await mkdtemp(join(tmpdir(), 'fis-program-'));
  try {
    const pdfPath = join(folder, 'program.pdf');
    await writeFile(pdfPath, Buffer.from(await response.arrayBuffer()));
    const { stdout } = await promisify(execFile)('pdftotext', ['-layout', pdfPath, '-']);
    return stdout;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

async function fetchFisPrograms(season, { competitionsOf, previousItems }) {
  const today = berlinDate(new Date());
  const upcoming = competitionsOf('fis').filter(race => !race.cancelled && race.url && raceDay(race) >= today && raceDay(race) <= addDays(today, lookAheadDays));
  const previousByPdf = new Map(previousItems.filter(item => item.pdfUrl).map(item => [item.pdfUrl, item.starts]));
  const items = [];
  for (const races of groupByEvent(upcoming)) {
    const page = await fetchText(races[0].url);
    const pdfUrl = page?.match(programLink)?.[1];
    if (!pdfUrl) continue;
    const starts = previousByPdf.get(pdfUrl) ?? parseProgramText(await pdfToText(pdfUrl));
    previousByPdf.set(pdfUrl, starts);
    items.push({ pdfUrl, starts, corrections: matchStarts(starts, races) });
  }
  return items;
}

function applyProgramTimes(competitions, items) {
  const corrections = new Map(items.flatMap(item => item.corrections).map(correction => [correction.id, correction]));
  return competitions.map(competition => {
    const correction = corrections.get(competition.id);
    if (!correction || (competition.timeKnown && new Date(competition.start).getTime() === new Date(correction.start).getTime())) return competition;
    const [firstRun, ...laterRuns] = competition.localTimes ?? [];
    return {
      ...competition,
      start: correction.start,
      timeKnown: true,
      localTimes: [{ label: firstRun?.label ?? 'Run 1', time: correction.localTime }, ...laterRuns],
    };
  });
}

export { fetchFisPrograms, parseProgramText, matchStarts, applyProgramTimes };
