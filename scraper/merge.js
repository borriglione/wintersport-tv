import { berlinDate, minutesBetween } from './lib/time.js';

const normalize = text =>
  (text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ö/g, 'o')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const venueAliases = {
  'garmisch partenkirchen': ['garmisch'],
  'cortina d ampezzo': ['cortina'],
  'st moritz': ['st moritz', 'sankt moritz'],
  'val d isere': ['val d isere'],
  'alta badia': ['alta badia', 'badia'],
  'val gardena groeden': ['groden', 'grodnertal', 'val gardena'],
  soelden: ['solden'],
  oberstdorf: ['oberstdorf'],
};

const genericVenueWords = new Set(['west', 'east', 'nord', 'north', 'sud', 'south', 'mountain', 'valley', 'resort', 'arena', 'park', 'olympic', 'olympia', 'stadium', 'center', 'centre', 'saint', 'sankt']);

function venueMatches(competitionVenue, text) {
  const venue = normalize(competitionVenue);
  const haystack = normalize(text);
  if (!venue || !haystack) return false;
  const words = venue.split(' ').filter(word => word.length >= 4 && !genericVenueWords.has(word));
  const candidates = [venue, ...words, ...(venueAliases[venue] ?? [])];
  return candidates.some(candidate => haystack.includes(candidate));
}

function genderOf(text) {
  const value = text ?? '';
  const women = /frauen|damen|women|\bfr\./i.test(value);
  const men = /männer|herren|\bmen\b|\bmä\./i.test(value);
  if (/mixed/i.test(value) || (women && men)) return 'Mixed';
  if (women) return 'Frauen';
  if (men) return 'Männer';
  return null;
}

function runStarts(competition) {
  if (!competition.timeKnown) return [];
  const start = new Date(competition.start).getTime();
  const times = competition.localTimes ?? [];
  if (times.length < 2) return [competition.start];
  const toMinutes = time => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };
  const first = toMinutes(times[0].time);
  return times.map(({ time }) => new Date(start + (toMinutes(time) - first) * 60000).toISOString());
}

const multiRunSports = new Set(['bob', 'skeleton', 'rodeln']);

const freestyleDisciplines = [/big ?air/i, /slopestyle/i, /halfpipe/i, /parallel/i, /cross/i, /buckelpiste|moguls/i, /aerials/i];

const namesOtherDiscipline = (competition, text) => freestyleDisciplines.some(pattern => pattern.test(text) && !pattern.test(competition.discipline));

function scoreCandidate(competition, item) {
  const itemSports = item.sports ?? [item.sport];
  if (!itemSports.includes(competition.sport) || competition.cancelled) return null;
  const sameDay = competition.timeKnown
    ? berlinDate(competition.start) === berlinDate(item.start)
    : berlinDate(item.start) >= competition.start.slice(0, 10) && berlinDate(item.start) <= (competition.endDate ?? competition.start.slice(0, 10));
  if (!sameDay) return null;
  const text = `${item.header ?? ''} ${item.title} ${item.venue ?? ''}`;
  const itemGender = genderOf(text);
  if (itemGender && competition.gender && itemGender !== competition.gender && competition.gender !== 'Mixed') return null;
  if (namesOtherDiscipline(competition, text)) return null;
  const isQualification = /quali/i.test(text);
  if (isQualification !== /qualifikation/i.test(competition.discipline)) return null;
  const hasVenue = venueMatches(competition.venue, `${item.venue ?? ''} ${item.title}`) || (item.venue && venueMatches(item.venue, competition.venue));
  if ((item.venue || itemSports.length > 1) && !hasVenue) return null;
  const starts = runStarts(competition);
  if (starts.length && multiRunSports.has(competition.sport)) {
    const sinceStart = (new Date(item.start) - new Date(competition.start)) / 60000;
    if (sinceStart > 0 && sinceStart <= 180) starts.push(item.start);
  }
  const diff = starts.length ? Math.min(...starts.map(start => minutesBetween(start, item.start))) : 0;
  const tolerance = item.approx === false && item.blockEnd ? Math.max(45, minutesBetween(item.blockStart, item.blockEnd)) : 60;
  if (starts.length && diff > tolerance) return null;
  return diff - (hasVenue ? 30 : 0) - (itemGender && itemGender === competition.gender ? 15 : 0);
}

function bestCompetitionFor(item, competitionsByDay) {
  const candidates = competitionsByDay.get(berlinDate(item.start)) ?? [];
  let best = null;
  let bestScore = Infinity;
  for (const competition of candidates) {
    const score = scoreCandidate(competition, item);
    if (score !== null && score < bestScore) {
      best = competition;
      bestScore = score;
    }
  }
  return best;
}

function competitionsFor(item, competitionsByDay) {
  const best = bestCompetitionFor(item, competitionsByDay);
  if (!best || genderOf(`${item.header ?? ''} ${item.title}`)) return best ? [best] : [];
  const score = scoreCandidate(best, item);
  const otherGenders = (competitionsByDay.get(berlinDate(item.start)) ?? []).filter(
    competition => competition !== best && competition.discipline === best.discipline && competition.venue === best.venue && competition.gender !== best.gender && scoreCandidate(competition, item) === score,
  );
  return [best, ...otherGenders];
}

function indexByDay(competitions) {
  const index = new Map();
  for (const competition of competitions) {
    const firstDay = competition.start.slice(0, 10);
    const days = [competition.timeKnown ? berlinDate(competition.start) : firstDay];
    if (!competition.timeKnown && competition.endDate) {
      for (let day = firstDay; day <= competition.endDate; day = new Date(new Date(`${day}T12:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10)) days.push(day);
    }
    for (const day of new Set(days)) {
      if (!index.has(day)) index.set(day, []);
      index.get(day).push(competition);
    }
  }
  return index;
}

const broadcastFromSegment = segment => ({
  provider: segment.provider,
  channel: segment.channel,
  program: segment.program,
  start: segment.start,
  end: segment.blockEnd,
  blockStart: segment.blockStart,
  approx: segment.approx,
  summary: segment.summary,
  streamUrl: segment.streamUrl,
  streamOnly: Boolean(segment.online),
  geoBlocked: Boolean(segment.geoBlocked),
});

function takeTimeFromTv(competition) {
  if (competition.timeKnown || (competition.endDate && competition.endDate !== competition.start.slice(0, 10))) return;
  const first = [...competition.broadcasts].sort((a, b) => a.start.localeCompare(b.start))[0];
  if (!first) return;
  competition.start = first.start;
  competition.timeKnown = true;
  competition.timeFromTv = true;
  delete competition.endDate;
}

function addBroadcast(competition, broadcast) {
  competition.broadcasts ??= [];
  const duplicate = competition.broadcasts.find(existing => existing.channel === broadcast.channel && minutesBetween(existing.start, broadcast.start) < 20);
  if (duplicate) {
    if (broadcast.streamUrl && !duplicate.streamExact && broadcast.streamExact) Object.assign(duplicate, { streamUrl: broadcast.streamUrl, streamExact: true });
    return;
  }
  competition.broadcasts.push(broadcast);
}

function streamOnlyChannel(stream) {
  if (stream.provider === 'ZDF') return 'zdfsportstudio.de';
  if (['ARD', 'Das Erste'].includes(stream.channel)) return 'sportschau.de';
  return `${stream.channel} (ARD Mediathek)`;
}

const streamOnlyBroadcast = stream => ({
  provider: stream.provider,
  channel: streamOnlyChannel(stream),
  program: stream.title,
  start: stream.start,
  end: null,
  approx: false,
  summary: false,
  streamUrl: stream.url,
  streamExact: true,
  streamOnly: true,
  geoBlocked: false,
});

function tvOnlyEntry(segment) {
  return {
    id: `tv-${segment.id}`,
    source: 'tv',
    sport: segment.sport,
    series: '',
    discipline: segment.title,
    gender: genderOf(segment.title) ?? '',
    venue: segment.venue,
    country: '',
    start: segment.start,
    timeKnown: true,
    cancelled: false,
    note: segment.header ?? '',
    minor: false,
    url: null,
    tags: [],
    broadcasts: [],
  };
}

function applyTags(competitions, tagRules) {
  for (const rule of tagRules ?? []) {
    for (const competition of competitions) {
      if (competition.sport !== rule.sport) continue;
      const day = competition.timeKnown ? berlinDate(competition.start) : competition.start.slice(0, 10);
      if (day < rule.from || day > rule.to) continue;
      if (rule.venues && !rule.venues.some(venue => venueMatches(competition.venue, venue) || venueMatches(venue, competition.venue))) continue;
      if (!competition.tags.includes(rule.tag)) competition.tags.push(rule.tag);
    }
  }
}

function mergeProgram({ competitions, segments, streams, tagRules }) {
  const all = competitions.map(competition => ({ ...competition, tags: [...(competition.tags ?? [])], broadcasts: [] }));
  applyTags(all, tagRules);
  const byDay = indexByDay(all);
  const tvOnly = [];

  const relevantSegments = segments.filter(segment => !segment.summary);
  for (const segment of relevantSegments) {
    const matches = competitionsFor(segment, byDay);
    if (matches.length) {
      for (const competition of matches) addBroadcast(competition, broadcastFromSegment(segment));
      continue;
    }
    const existing = tvOnly.find(entry => entry.sport === segment.sport && minutesBetween(entry.start, segment.start) < 20 && (!segment.venue || !entry.venue || venueMatches(entry.venue, segment.venue)));
    const entry = existing ?? tvOnlyEntry(segment);
    if (!existing) tvOnly.push(entry);
    addBroadcast(entry, broadcastFromSegment(segment));
  }

  const tvOnlyByDay = indexByDay(tvOnly);
  const everyBroadcast = [...all, ...tvOnly].flatMap(competition => competition.broadcasts);
  const linkSimulcast = stream => {
    const simulcasts = everyBroadcast.filter(broadcast => broadcast.provider === stream.provider && !broadcast.streamOnly && broadcast.blockStart && minutesBetween(broadcast.blockStart, stream.start) <= 20);
    for (const broadcast of simulcasts) Object.assign(broadcast, { streamUrl: stream.url, streamExact: true });
    return simulcasts.length > 0;
  };

  for (const stream of streams) {
    if (stream.umbrella || !stream.sport) {
      linkSimulcast(stream);
      continue;
    }
    const matches = competitionsFor(stream, byDay);
    if (!matches.length) matches.push(...competitionsFor(stream, tvOnlyByDay));
    if (!matches.length) {
      linkSimulcast(stream);
      continue;
    }
    const sameProvider = matches.flatMap(competition => competition.broadcasts.filter(broadcast => broadcast.provider === stream.provider && minutesBetween(broadcast.start, stream.start) <= 30));
    for (const broadcast of sameProvider) Object.assign(broadcast, { streamUrl: stream.url, streamExact: true });
    const withoutBroadcast = matches.filter(competition => !competition.broadcasts.some(broadcast => sameProvider.includes(broadcast)));
    if (!withoutBroadcast.length || (!sameProvider.length && linkSimulcast(stream))) continue;
    for (const competition of withoutBroadcast) addBroadcast(competition, streamOnlyBroadcast(stream));
  }

  for (const competition of all) takeTimeFromTv(competition);

  const providerRank = broadcast => (broadcast.provider === 'SRF' ? 1 : 0);
  return [...all, ...tvOnly]
    .map(competition => ({ ...competition, broadcasts: competition.broadcasts.sort((a, b) => providerRank(a) - providerRank(b) || a.start.localeCompare(b.start)) }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

export { mergeProgram, venueMatches, genderOf };
