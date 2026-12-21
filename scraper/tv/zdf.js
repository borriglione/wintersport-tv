import { fetchJson, fetchText } from '../lib/http.js';
import { addDays, berlinDate } from '../lib/time.js';
import { parseSportBlock, looksLikeSportBroadcast } from './segments.js';

const tvServices = ['ZDF', 'ZDFinfo', 'ZDFneo', '3sat'];

const liveTvPage = 'https://www.zdf.de/live-tv';
const wintersportLivePage = 'https://www.zdf.de/livestreams/wintersport-biathlon-ski-alpin-skispringen-liveticker-ergebnisse-zeitplan-livestream-100';

async function fetchApiToken() {
  const html = await fetchText(liveTvPage);
  const unescaped = (html ?? '').replace(/\\"/g, '"');
  const token = unescaped.match(/"appToken":\{"apiToken":"([^"]+)"/)?.[1] ?? unescaped.match(/"apiToken":"([^"]+)"/)?.[1];
  if (!token) throw new Error('ZDF: api token not found');
  return token;
}

const epgUrl = (from, to) =>
  `https://api.zdf.de/cmdm/epg/broadcasts?${new URLSearchParams({ from, to, limit: '1000', profile: 'minimal', tvServices: tvServices.join(',') })}`;

const htmlToText = html =>
  (html ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\(AD\)/g, '')
    .trim();

async function fetchZdfBroadcasts({ daysBack = 1, daysAhead = 21, windowDays = 2 } = {}) {
  const token = await fetchApiToken();
  const headers = { 'Api-Auth': `Bearer ${token}`, Accept: '*/*' };
  const today = berlinDate(new Date());
  const seen = new Set();
  const segments = [];
  for (let offset = -daysBack; offset <= daysAhead; offset += windowDays) {
    const from = `${addDays(today, offset)}T00:00:00+01:00`;
    const to = `${addDays(today, offset + windowDays)}T00:00:00+01:00`;
    const data = await fetchJson(epgUrl(from, to), { headers });
    for (const item of data?.['http://zdf.de/rels/cmdm/broadcasts'] ?? []) {
      if (seen.has(item.posId)) continue;
      seen.add(item.posId);
      const broadcast = {
        title: item.title,
        subtitle: item.subtitle ?? '',
        text: htmlToText(item.text),
        blockStart: new Date(item.airtimeBegin).toISOString(),
        blockEnd: new Date(item.airtimeEnd).toISOString(),
      };
      if (!looksLikeSportBroadcast(broadcast)) continue;
      const { segments: onAir, notices } = parseSportBlock(broadcast);
      for (const segment of [...onAir, ...notices]) {
        segments.push({
          ...segment,
          id: `zdf-${item.posId}-${segment.start}-${segment.sport}`,
          provider: 'ZDF',
          channel: segment.online ? 'zdfsportstudio.de' : item.tvService,
          program: item.title,
          blockStart: segment.online ? segment.start : broadcast.blockStart,
          blockEnd: segment.online ? null : broadcast.blockEnd,
          streamUrl: wintersportLivePage,
        });
      }
    }
  }
  return segments;
}

export { fetchZdfBroadcasts, wintersportLivePage };
