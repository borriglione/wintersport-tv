import { fetchText } from '../lib/http.js';

const resultsUrl = 'https://www.fil-luge.org/en/results';

function seriesOf(title) {
  if (/junior|youth|asian|america|pacific|european cup|nations cup/i.test(title)) return null;
  if (/world championships/i.test(title)) return 'WM';
  if (/european championships/i.test(title)) return 'EM';
  if (/world cup/i.test(title)) return 'Weltcup';
  return null;
}

const isoFromGerman = date => {
  const [day, month, year] = date.split('.');
  return `${year}-${month}-${day}`;
};

function parseEvents(html) {
  const events = [];
  const rowPattern = /<div class="col-xs-12 event-row"><a href="([^"]+)" class="event-link"><div[^>]*>([\d.]+)\s*-\s*([\d.]+)<\/div><div[^>]*event-title">([^<]+)<\/div>[\s\S]*?<div class="col-xs-12 col-sm-2">([^<]*)<\/div>/g;
  for (const match of html.matchAll(rowPattern)) {
    const [, href, from, to, titleText, trackType] = match;
    const [title, place = ''] = titleText.split('|').map(part => part.trim());
    const series = seriesOf(title);
    if (!series) continue;
    const venueMatch = place.match(/^(.*?)\s*\(([A-Z]{3})\)$/);
    const isNatural = /natural/i.test(trackType) || /natural track/i.test(title);
    events.push({
      id: `fil-${href.split('/').pop()}`,
      source: 'fil',
      sport: 'rodeln',
      series,
      discipline: [/relay|team/i.test(title) ? 'Teamstaffel' : 'Weltcup-Wochenende', isNatural ? 'Naturbahn' : ''].filter(Boolean).join(', '),
      disciplineEn: [/relay|team/i.test(title) ? 'Team relay' : 'World Cup weekend', isNatural ? 'natural track' : ''].filter(Boolean).join(', '),
      gender: '',
      venue: venueMatch?.[1] ?? place,
      country: venueMatch?.[2] ?? '',
      start: `${isoFromGerman(from)}T00:00:00Z`,
      endDate: isoFromGerman(to),
      timeKnown: false,
      cancelled: false,
      note: '',
      minor: isNatural,
      url: `https://www.fil-luge.org${href}`,
      tags: [],
    });
  }
  return events;
}

async function fetchFil() {
  const html = await fetchText(resultsUrl);
  const events = html ? parseEvents(html) : [];
  if (!events.length) throw new Error('FIL: no events found');
  return events;
}

export { fetchFil, parseEvents };
