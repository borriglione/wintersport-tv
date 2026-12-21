import { fetchJson, fetchText } from '../lib/http.js';
import { detectSports } from '../lib/sports.js';
import { wintersportLivePage } from './zdf.js';

const ardWintersportPage = 'https://api.ardmediathek.de/page-gateway/pages/ard/editorial/sport-wintersport?embedded=true';

const ardWidgetPage = (widgetId, pageNumber) =>
  `https://api.ardmediathek.de/page-gateway/widgets/ard/editorials/${encodeURIComponent(widgetId)}?pageNumber=${pageNumber}&pageSize=15&embedded=true`;

const ardVideoUrl = teaser => `https://www.ardmediathek.de/video/${teaser.id}`;

function sportsOf(title) {
  const sports = detectSports(title);
  return { sport: sports[0] ?? null, sports };
}

function ardStreamFromTeaser(teaser) {
  const title = teaser.longTitle ?? teaser.mediumTitle ?? teaser.shortTitle ?? '';
  return {
    id: `ard-stream-${teaser.id}`,
    provider: 'ARD',
    channel: teaser.publicationService?.name ?? 'ARD',
    title,
    ...sportsOf(title),
    umbrella: /^wintersport\b/i.test(title),
    start: new Date(teaser.broadcastedOn).toISOString(),
    url: ardVideoUrl(teaser),
  };
}

async function fetchArdStreams() {
  const page = await fetchJson(ardWintersportPage);
  const liveWidgets = (page?.widgets ?? []).filter(widget => (widget.teasers ?? []).some(teaser => teaser.coreAssetType === 'EVENT_LIVESTREAM'));
  if (!liveWidgets.length) throw new Error('ARD: no live stream widget found');
  const streams = new Map();
  for (const widget of liveWidgets) {
    const total = widget.pagination?.totalElements ?? widget.teasers.length;
    const pageSize = widget.pagination?.pageSize ?? 15;
    const pages = Math.min(Math.ceil(total / pageSize), 10);
    const teasers = [...widget.teasers];
    for (let pageNumber = 1; pageNumber < pages; pageNumber++) {
      const next = await fetchJson(ardWidgetPage(widget.id, pageNumber));
      teasers.push(...(next?.teasers ?? []));
    }
    for (const teaser of teasers) {
      if (teaser.coreAssetType !== 'EVENT_LIVESTREAM' || !teaser.broadcastedOn) continue;
      const stream = ardStreamFromTeaser(teaser);
      streams.set(stream.id, stream);
    }
  }
  return [...streams.values()];
}

const zdfEntryPattern = /"title":"([^"]+)","newContentStatus":[^,]*,"sharingUrl":"(https:\/\/www\.zdf\.de\/video\/livestreams\/[^"]+)","editorialDate":"([^"]+)"/g;

async function fetchZdfStreams() {
  const html = await fetchText(wintersportLivePage);
  const unescaped = (html ?? '').replace(/\\"/g, '"');
  const streams = new Map();
  for (const [, title, url, editorialDate] of unescaped.matchAll(zdfEntryPattern)) {
    if (streams.has(url)) continue;
    streams.set(url, {
      id: `zdf-stream-${url.split('/').pop()}`,
      provider: 'ZDF',
      channel: 'ZDF',
      title,
      ...sportsOf(title),
      umbrella: /^wintersport\b/i.test(title),
      start: new Date(editorialDate).toISOString(),
      url,
    });
  }
  if (!streams.size) throw new Error('ZDF: no live streams found');
  return [...streams.values()];
}

export { fetchArdStreams, fetchZdfStreams };
