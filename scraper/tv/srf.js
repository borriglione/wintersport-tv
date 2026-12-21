import { fetchJson } from '../lib/http.js';
import { addDays, berlinDate } from '../lib/time.js';
import { detectSport } from '../lib/sports.js';

const guideUrl = day => `https://www.srf.ch/play/v3/api/srf/production/tv-program-guide?date=${day}&businessUnits=srf&reduced=false`;

async function fetchSrfBroadcasts({ daysBack = 1, daysAhead = 7 } = {}) {
  const today = berlinDate(new Date());
  const segments = [];
  let successfulDays = 0;
  for (let offset = -daysBack; offset <= daysAhead; offset++) {
    const data = await fetchJson(guideUrl(addDays(today, offset))).catch(() => null);
    if (!data?.data) continue;
    successfulDays++;
    for (const channel of data.data) {
      const livestreamId = channel.channel?.livestream?.id;
      const channelName = channel.channel?.livestream?.title ?? 'SRF';
      for (const program of channel.programList ?? []) {
        if (program.genre !== 'Sport' || !program.isLive) continue;
        const sport = detectSport(program.title);
        if (!sport) continue;
        const [, discipline = program.title] = program.title.split(/\s+–\s+/);
        segments.push({
          id: `srf-${program.mediaUrn ?? program.startTime}-${channelName}`,
          provider: 'SRF',
          channel: channelName,
          program: program.title,
          sport,
          start: new Date(program.startTime).toISOString(),
          approx: false,
          title: discipline,
          details: '',
          venue: (program.lead ?? program.description ?? '').match(/aus ([^,.]+)/)?.[1]?.trim() ?? '',
          summary: false,
          blockStart: new Date(program.startTime).toISOString(),
          blockEnd: new Date(program.endTime).toISOString(),
          streamUrl: livestreamId ? `https://www.srf.ch/play/tv/live?tvLiveId=${livestreamId}` : 'https://www.srf.ch/play/tv/live',
          geoBlocked: true,
        });
      }
    }
  }
  if (!successfulDays) throw new Error('SRF: no program data');
  return segments;
}

export { fetchSrfBroadcasts };
