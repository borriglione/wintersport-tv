const berlin = 'Europe/Berlin';

const berlinDateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: berlin, year: 'numeric', month: '2-digit', day: '2-digit' });

const berlinDate = date => berlinDateFormat.format(new Date(date));

function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function timeZoneOffsetMinutes(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' }).formatToParts(date);
  const offset = parts.find(part => part.type === 'timeZoneName').value;
  const match = offset.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '-' ? -minutes : minutes;
}

function zonedToUtcIso(isoDate, hhmm, timeZone = berlin) {
  const naive = new Date(`${isoDate}T${hhmm}:00Z`);
  const offset = timeZoneOffsetMinutes(naive, timeZone);
  return new Date(naive.getTime() - offset * 60000).toISOString();
}

const toIso = date => new Date(date).toISOString();

const minutesBetween = (a, b) => Math.abs(new Date(a) - new Date(b)) / 60000;

export { berlin, berlinDate, addDays, zonedToUtcIso, toIso, minutesBetween };
