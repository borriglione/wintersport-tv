import { fetchJson } from '../lib/http.js';

const api = 'https://api.isuresults.eu';

const genderNames = { F: 'Frauen', M: 'Männer', X: 'Mixed', W: 'Frauen' };

function seriesOf(event) {
  const tags = event.tags ?? [];
  if (!tags.includes('senior') && !/world championships|european championships/i.test(event.name)) return null;
  if (/world championships/i.test(event.name)) return 'WM';
  if (/european championships/i.test(event.name)) return 'EM';
  if (tags.includes('world-cup') || /world cup/i.test(event.name)) return 'Weltcup';
  return null;
}

const translateTitle = title =>
  title
    .replace(/\bWomen\b/i, '')
    .replace(/\bMen\b/i, '')
    .replace(/\bMixed\b/i, '')
    .replace(/Mass Start/i, 'Massenstart')
    .replace(/Team Pursuit/i, 'Teamverfolgung')
    .replace(/Team Sprint/i, 'Teamsprint')
    .replace(/\s+/g, ' ')
    .trim();

function hasPlaceholderTimes(competitions) {
  const starts = new Set(competitions.map(competition => competition.start));
  return competitions.length > 2 && starts.size === 1;
}

async function fetchIsu(season) {
  const response = await fetchJson(`${api}/events/?season=${season.endYear}`);
  const events = response?.results ?? response ?? [];
  if (!events.length) throw new Error('ISU: no events found');
  const competitions = [];
  for (const event of events) {
    const series = seriesOf(event);
    if (!series || event.isCancelled) continue;
    const venue = event.track?.city ?? '';
    const country = event.track?.country ?? '';
    const races = (await fetchJson(`${api}/events/${event.isuId}/competitions/`))?.results ?? [];
    const placeholder = hasPlaceholderTimes(races);
    if (!races.length || placeholder) {
      competitions.push({
        id: `isu-${event.isuId}`,
        source: 'isu',
        sport: 'eisschnelllauf',
        series,
        discipline: series === 'Weltcup' ? 'Weltcup-Wochenende' : event.name,
        disciplineEn: series === 'Weltcup' ? 'World Cup weekend' : event.name,
        gender: '',
        venue,
        country,
        start: `${event.start}T00:00:00Z`,
        endDate: event.end,
        timeKnown: false,
        cancelled: false,
        note: '',
        minor: false,
        url: `https://live.isuresults.eu/events/${event.isuId}/schedule`,
        tags: [],
      });
      continue;
    }
    for (const race of races) {
      competitions.push({
        id: `isu-${event.isuId}-${race.id ?? race.title}`,
        source: 'isu',
        sport: 'eisschnelllauf',
        series,
        discipline: translateTitle(race.title ?? ''),
        disciplineEn: (race.title ?? '').replace(/\b(Women|Men|Mixed)\b/i, '').replace(/\s+/g, ' ').trim(),
        gender: genderNames[race.category] ?? '',
        venue,
        country,
        start: new Date(race.start).toISOString(),
        timeKnown: true,
        cancelled: false,
        note: race.division && race.division !== 'A' ? `Division ${race.division}` : '',
        minor: Boolean(race.division && race.division !== 'A'),
        url: `https://live.isuresults.eu/events/${event.isuId}/schedule`,
        tags: [],
      });
    }
  }
  return competitions;
}

export { fetchIsu };
