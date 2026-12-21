import { sportLabel } from './lib/sports.js';

const escapeText = text => String(text ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

const icsDateTime = iso => iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');

const icsDate = isoDate => isoDate.replace(/-/g, '');

function nextDay(isoDate) {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function foldLine(line) {
  const chunks = [];
  let rest = line;
  while (rest.length > 74) {
    chunks.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  chunks.push(rest);
  return chunks.join('\r\n');
}

const berlinTime = iso => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

function describe(competition) {
  const lines = [];
  for (const broadcast of competition.broadcasts ?? []) {
    lines.push(`${broadcast.approx ? 'ca. ' : ''}${berlinTime(broadcast.start)} ${broadcast.channel}${broadcast.geoBlocked ? ' (nur Schweiz)' : ''}${broadcast.streamUrl ? ` – ${broadcast.streamUrl}` : ''}`);
  }
  if (competition.note) lines.push(competition.note);
  if (competition.url) lines.push(competition.url);
  return lines.join('\n');
}

function summaryOf(competition) {
  const parts = [sportLabel(competition.sport), [competition.discipline, competition.gender].filter(Boolean).join(' '), competition.venue].filter(Boolean);
  const prefix = competition.cancelled ? 'ABGESAGT: ' : '';
  return `${prefix}${parts.join(' – ')}`;
}

function buildCalendar(competitions) {
  const stamp = icsDateTime(new Date().toISOString().slice(0, 19) + 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//wintersport-tv//DE', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Wintersport im TV', 'X-WR-TIMEZONE:Europe/Berlin'];
  for (const competition of competitions) {
    if (competition.minor) continue;
    lines.push('BEGIN:VEVENT', `UID:${competition.id}@wintersport-tv`, `DTSTAMP:${stamp}`);
    if (competition.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${icsDate(competition.start.slice(0, 10))}`, `DTEND;VALUE=DATE:${icsDate(nextDay(competition.endDate ?? competition.start.slice(0, 10)))}`);
    } else {
      const end = new Date(new Date(competition.start).getTime() + 2 * 3600000).toISOString();
      lines.push(`DTSTART:${icsDateTime(competition.start.slice(0, 19) + 'Z')}`, `DTEND:${icsDateTime(end.slice(0, 19) + 'Z')}`);
    }
    lines.push(`SUMMARY:${escapeText(summaryOf(competition))}`);
    if (competition.venue) lines.push(`LOCATION:${escapeText([competition.venue, competition.country].filter(Boolean).join(', '))}`);
    const description = describe(competition);
    if (description) lines.push(`DESCRIPTION:${escapeText(description)}`);
    if (competition.cancelled) lines.push('STATUS:CANCELLED');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}

export { buildCalendar };
