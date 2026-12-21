import { fetchJson } from '../lib/http.js';
import { addDays, berlinDate } from '../lib/time.js';
import { parseSportBlock, looksLikeSportBroadcast } from './segments.js';

const channels = [
  { id: 'daserste', name: 'Das Erste' },
  { id: 'one', name: 'ONE' },
];

const programUrl = (day, channelId) => `https://programm-api.ard.de/program/api/program?day=${day}&channelIds=${channelId}&mode=channel`;

const wintersportPage = 'https://www.ardmediathek.de/sport-wintersport';

async function fetchArdBroadcasts({ daysBack = 1, daysAhead = 8 } = {}) {
  const today = berlinDate(new Date());
  const segments = [];
  let successfulDays = 0;
  for (const channel of channels) {
    for (let offset = -daysBack; offset <= daysAhead; offset++) {
      const day = addDays(today, offset);
      const data = await fetchJson(programUrl(day, channel.id)).catch(() => null);
      if (!data?.channels?.length) continue;
      successfulDays++;
      const items = data.channels[0].timeSlots.flat();
      for (const item of items) {
        const broadcast = { title: item.title, subtitle: item.subline, text: item.synopsis, blockStart: new Date(item.broadcastedOn).toISOString(), blockEnd: new Date(item.broadcastEnd).toISOString() };
        if (!looksLikeSportBroadcast(broadcast)) continue;
        const { segments: onAir, notices } = parseSportBlock(broadcast);
        for (const segment of [...onAir, ...notices]) {
          segments.push({
            ...segment,
            id: `ard-${item.id}-${segment.start}-${segment.sport}`,
            provider: 'ARD',
            channel: segment.online ? 'sportschau.de' : channel.name,
            program: item.title,
            blockStart: segment.online ? segment.start : broadcast.blockStart,
            blockEnd: segment.online ? null : broadcast.blockEnd,
            streamUrl: wintersportPage,
          });
        }
      }
    }
  }
  if (!successfulDays) throw new Error('ARD: no program data');
  return segments;
}

export { fetchArdBroadcasts, wintersportPage };
