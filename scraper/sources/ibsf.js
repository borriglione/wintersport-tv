import { fetchText } from '../lib/http.js';

const sessionTypes = [
  { id: 2, series: 'Weltcup' },
  { id: 5, series: 'WM' },
];

const listUrl = (sessionTypeId, page, seasonId) => {
  const params = new URLSearchParams({ 'tx_fmresults_list[session_type_ids]': String(sessionTypeId), 'tx_fmresults_list[page]': String(page) });
  if (seasonId) params.set('tx_fmresults_list[season_id]', seasonId);
  return `https://www.ibsf.org/en/races-and-results?${params}`;
};

const decodeEntities = text =>
  text
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/´/g, "'");

function translateIbsfDiscipline(description) {
  const text = decodeEntities(description).trim();
  const gender = /women|ladies/i.test(text) ? 'Frauen' : /mixed/i.test(text) ? 'Mixed' : 'Männer';
  let discipline = text;
  if (/monobob/i.test(text)) discipline = 'Monobob';
  else if (/2-?man|2-?woman|two/i.test(text)) discipline = 'Zweierbob';
  else if (/4-?man|4-?woman|four/i.test(text)) discipline = 'Viererbob';
  else if (/skeleton/i.test(text) && /team/i.test(text)) discipline = 'Skeleton Team';
  else if (/skeleton/i.test(text)) discipline = 'Skeleton';
  else if (/bobsleigh/i.test(text) && /team/i.test(text)) discipline = 'Team-Wettbewerb';
  return { discipline, gender };
}

function parseRows(html, series) {
  const rows = [];
  const rowPattern = /<tr data-competition-id="(\d+)"[\s\S]*?<\/tr>/g;
  for (const match of html.matchAll(rowPattern)) {
    const row = match[0];
    const description = row.match(/description:\s*([^\n]+)/)?.[1] ?? '';
    const sportCode = row.match(/sport:\s*(\w+)/)?.[1];
    const cancelled = /cancelled:\s*1/.test(row);
    const isTraining = /is_training:\s*1/.test(row);
    const utc = row.match(/data-dateutc="([^"]+)"/)?.[1];
    const country = row.match(/Flags\/42x28\/([A-Z]{3})\.png/)?.[1] ?? '';
    const venueBlock = row.match(/Flags\/42x28\/[A-Z]{3}\.png[\s\S]*?<div class="text-small text-nowrap">\s*([^<]+?)\s*</);
    if (!utc || isTraining) continue;
    const { discipline, gender } = translateIbsfDiscipline(description);
    rows.push({
      id: `ibsf-${match[1]}`,
      source: 'ibsf',
      sport: sportCode === 'SN' ? 'skeleton' : 'bob',
      series,
      discipline,
      gender,
      venue: decodeEntities(venueBlock?.[1] ?? ''),
      country,
      start: `${utc}Z`,
      timeKnown: true,
      cancelled,
      note: '',
      minor: false,
      url: `https://www.ibsf.org/en/result/${match[1]}/`,
      tags: [],
    });
  }
  return rows;
}

const lastPageOf = html => Math.max(1, ...[...html.matchAll(/tx_fmresults_list%5Bpage%5D=(\d+)/g)].map(match => Number(match[1])));

const selectedSeasonOf = html => html.match(/<option value="(\d+)" selected="selected">/)?.[1];

async function fetchIbsf() {
  const competitions = new Map();
  for (const sessionType of sessionTypes) {
    const firstPage = await fetchText(listUrl(sessionType.id, 1));
    if (!firstPage) continue;
    const seasonId = selectedSeasonOf(firstPage);
    const lastPage = Math.min(lastPageOf(firstPage), 15);
    for (const row of parseRows(firstPage, sessionType.series)) competitions.set(row.id, row);
    for (let page = 2; page <= lastPage; page++) {
      const html = await fetchText(listUrl(sessionType.id, page, seasonId));
      if (!html) break;
      for (const row of parseRows(html, sessionType.series)) competitions.set(row.id, row);
    }
  }
  if (!competitions.size) throw new Error('IBSF: no competitions found');
  return [...competitions.values()];
}

export { fetchIbsf, parseRows };
