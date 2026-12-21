import { fetchJson } from '../lib/http.js';

const api = 'https://biathlonresults.com/modules/sportapi/api';

const disciplineNames = {
  SP: 'Sprint',
  PU: 'Verfolgung',
  MS: 'Massenstart',
  IN: 'Einzel',
  SI: 'Kurzeinzel',
  RL: 'Staffel',
  SR: 'Single-Mixed-Staffel',
};

const disciplineNamesEn = {
  SP: 'Sprint',
  PU: 'Pursuit',
  MS: 'Mass Start',
  IN: 'Individual',
  SI: 'Short Individual',
  RL: 'Relay',
  SR: 'Single Mixed Relay',
};

const genderNames = { SW: 'Frauen', SM: 'Männer', MX: 'Mixed' };

function disciplineOf(race) {
  if (race.catId === 'MX' && race.DisciplineId === 'RL') return 'Mixed-Staffel';
  return disciplineNames[race.DisciplineId] ?? race.Description;
}

function disciplineEnOf(race) {
  if (race.catId === 'MX' && race.DisciplineId === 'RL') return 'Mixed Relay';
  return disciplineNamesEn[race.DisciplineId] ?? race.Description;
}

function seriesOf(event) {
  if (/CH__$/.test(event.EventId) || /championship/i.test(event.Description ?? '')) return 'WM';
  return 'Weltcup';
}

async function fetchIbu(season) {
  const events = await fetchJson(`${api}/Events?SeasonId=${season.ibuSeasonId}&Level=1`);
  if (!Array.isArray(events) || !events.length) throw new Error('IBU: no events found');
  const competitions = [];
  for (const event of events) {
    const races = await fetchJson(`${api}/Competitions?EventId=${event.EventId}`);
    for (const race of races ?? []) {
      if (!race.StartTime) continue;
      competitions.push({
        id: `ibu-${race.RaceId}`,
        source: 'ibu',
        sport: 'biathlon',
        series: seriesOf(event),
        discipline: disciplineOf(race),
        disciplineEn: disciplineEnOf(race),
        gender: genderNames[race.catId] ?? '',
        venue: event.ShortDescription ?? event.Organizer ?? '',
        country: event.Nat ?? '',
        start: new Date(race.StartTime).toISOString(),
        timeKnown: true,
        cancelled: /cancel/i.test(race.ScheduleStatus ?? '') || /cancel/i.test(race.StatusText ?? ''),
        note: '',
        minor: false,
        url: 'https://biathlonresults.com/',
        tags: [],
      });
    }
  }
  return competitions;
}

export { fetchIbu };
