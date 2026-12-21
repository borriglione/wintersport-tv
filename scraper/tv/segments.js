import { detectSports } from '../lib/sports.js';
import { berlinDate, zonedToUtcIso } from '../lib/time.js';

const personLine = /^(reporter|reporterin|kommentator|kommentatorin|moderation|moderator|moderatorin|experte|expertin|co-kommentator|co-kommentatorin|live-reporter|mit\b)/i;
const venueLine = /^(übertragung|zusammenfassung|bericht)( aus| von)?\b/i;
const timeLine = /^ca\.\s*(\d{1,2})[.:](\d{2})(\s*uhr)?:?\s*(.*)$/i;
const headerLine = /weltcup|vierschanzentournee|tour de ski|weltmeisterschaft|\bwm\b|\bem\b|europameisterschaft|grand prix|world tour/i;
const onlineNotice = /^(.*?)\s+bei\s+(zdfsportstudio\.de|sportschau\.de|ardmediathek\.de)\s*:\s*(.*)$/i;
const noticeTime = /(?:(\d\.\s*lauf|\d\.\s*durchgang)\s+)?ab\s+(\d{1,2})[.:](\d{2})\s*uhr/gi;

const berlinTimeOnDay = (dayIso, hours, minutes) => zonedToUtcIso(berlinDate(dayIso), `${String(hours).padStart(2, '0')}:${minutes}`);

function venueFrom(lines) {
  for (let index = 0; index < lines.length; index++) {
    const match = lines[index].match(/^(?:übertragung|zusammenfassung|bericht) (?:aus|von)\s*(.*)$/i);
    if (!match) continue;
    const venue = match[1] || lines[index + 1] || '';
    return venue.split('/')[0].trim();
  }
  return '';
}

function describeLines(lines) {
  const venue = venueFrom(lines);
  const informative = lines.filter(line => !personLine.test(line) && !venueLine.test(line) && line.split('/')[0].trim() !== venue);
  const header = informative[0] && headerLine.test(informative[0]) && informative.length > 1 ? informative.shift() : '';
  return { header, title: informative.slice(0, 2).join(', '), venue };
}

function parseOnlineNotices(line, blockStart) {
  const match = line.match(onlineNotice);
  if (!match) return [];
  const [, header, site, description] = match;
  const sports = detectSports(`${header} ${description}`);
  if (!sports.length) return [];
  const venue = description.match(/\saus\s+([^/,]+?)(?:\/|,|\s+mit\s|$)/i)?.[1]?.trim() ?? '';
  const title = description.replace(/\s+aus\s+.*$/i, '').replace(/\s+mit\s+.*$/i, '').replace(/\s+ab\s+\d.*$/i, '').trim();
  return [...description.matchAll(noticeTime)].map(([, run, hours, minutes]) => ({
    sport: sports[0],
    sports,
    start: berlinTimeOnDay(blockStart, hours, minutes),
    approx: false,
    header,
    title: run ? `${title}, ${run.replace(/\s+/, ' ')}` : title,
    venue,
    summary: false,
    online: site.toLowerCase(),
  }));
}

function parseSegmentLines(lines, blockStart) {
  const notices = parseOnlineNotices(lines.join(' '), blockStart);
  if (notices.length) return notices;
  if (onlineNotice.test(lines.join(' '))) return null;
  let start = null;
  const rest = [...lines];
  const timeMatch = rest[0]?.match(timeLine);
  if (timeMatch) {
    start = berlinTimeOnDay(blockStart, timeMatch[1], timeMatch[2]);
    rest.shift();
    if (timeMatch[4]) rest.unshift(timeMatch[4]);
  }
  const text = rest.join('\n');
  const sports = detectSports(text);
  if (!sports.length) return null;
  const isSummary = /zusammenfassung|highlights|rückblick/i.test(text) && !/übertragung aus/i.test(text);
  return { sport: sports[0], sports, start, approx: Boolean(start), ...describeLines(rest), summary: isSummary };
}

function splitBlocks(text) {
  return text
    .split(/\n\s*\n/)
    .map(block =>
      block
        .split('\n')
        .map(line => line.replace(/^\*\s*/, '').trim())
        .filter(Boolean),
    )
    .filter(lines => lines.length);
}

function parseSportBlock({ text, title, subtitle, blockStart, blockEnd }) {
  const parsed = splitBlocks(text ?? '')
    .flatMap(lines => parseSegmentLines(lines, blockStart))
    .filter(Boolean);
  const notices = parsed.filter(segment => segment.online);
  const onAir = parsed.filter(segment => !segment.online);
  const isContinuation = onAir.some(segment => segment.start && segment.start < blockStart);
  const segments = onAir
    .filter(segment => (segment.start ? segment.start >= blockStart && segment.start < blockEnd : !isContinuation))
    .map(segment => ({ ...segment, start: segment.start ?? blockStart }));
  const sportsFromTitle = detectSports(`${title} ${subtitle ?? ''}`);
  if (!segments.length && !onAir.length && sportsFromTitle.length) {
    segments.push({ sport: sportsFromTitle[0], sports: sportsFromTitle, start: blockStart, approx: false, header: '', title: subtitle || title, venue: '', summary: /zusammenfassung|highlights/i.test(`${title} ${subtitle}`) });
  }
  return { segments, notices: isContinuation ? [] : notices };
}

const looksLikeSportBroadcast = ({ title = '', subtitle = '', text = '' }) =>
  /sportschau|sportstudio|wintersport|weltcup|weltmeisterschaft|\bwm\b|live/i.test(`${title} ${subtitle}`) || /übertragung aus/i.test(text);

export { parseSportBlock, looksLikeSportBroadcast };
