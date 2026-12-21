import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { currentSeason } from './lib/season.js';
import { sports } from './lib/sports.js';
import { addDays, berlinDate } from './lib/time.js';
import { fetchFis } from './sources/fis.js';
import { fetchIbu } from './sources/ibu.js';
import { fetchIbsf } from './sources/ibsf.js';
import { fetchFil } from './sources/fil.js';
import { fetchIsu } from './sources/isu.js';
import { fetchIsuEvents } from './sources/isuEvents.js';
import { applyProgramTimes, fetchFisPrograms } from './sources/fisPrograms.js';
import { fetchArdBroadcasts } from './tv/ard.js';
import { fetchZdfBroadcasts } from './tv/zdf.js';
import { fetchSrfBroadcasts } from './tv/srf.js';
import { fetchArdStreams, fetchZdfStreams } from './tv/streams.js';
import { mergeProgram } from './merge.js';
import { buildCalendar } from './ics.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = join(root, 'data', 'cache');
const publicDir = join(root, 'public');

const sources = [
  { name: 'fis', label: 'FIS (Ski alpin, Skispringen, Nordische Kombination, Langlauf, Snowboard, Freestyle)', kind: 'competitions', run: fetchFis },
  { name: 'fis-programs', label: 'FIS-Eventprogramme (Startzeiten aus den PDFs)', kind: 'programs', run: fetchFisPrograms },
  { name: 'ibu', label: 'IBU (Biathlon)', kind: 'competitions', run: fetchIbu },
  { name: 'ibsf', label: 'IBSF (Bob, Skeleton)', kind: 'competitions', run: fetchIbsf },
  { name: 'fil', label: 'FIL (Rodeln)', kind: 'competitions', run: fetchFil },
  { name: 'isu', label: 'ISU (Eisschnelllauf)', kind: 'competitions', run: fetchIsu },
  { name: 'isu-events', label: 'ISU (Eiskunstlauf, Shorttrack)', kind: 'competitions', run: fetchIsuEvents },
  { name: 'ard', label: 'ARD-Programm (Das Erste, ONE)', kind: 'segments', run: fetchArdBroadcasts },
  { name: 'zdf', label: 'ZDF-Programm (ZDF, ZDFinfo, ZDFneo, 3sat)', kind: 'segments', run: fetchZdfBroadcasts },
  { name: 'srf', label: 'SRF-Programm', kind: 'segments', run: fetchSrfBroadcasts },
  { name: 'ard-streams', label: 'ARD-Livestreams', kind: 'streams', run: fetchArdStreams },
  { name: 'zdf-streams', label: 'ZDF-Livestreams', kind: 'streams', run: fetchZdfStreams },
];

const readJson = async path => JSON.parse(await readFile(path, 'utf8'));

async function runSource(source, season, only, results) {
  const cachePath = join(cacheDir, `${source.name}.json`);
  if (only && !only.includes(source.name)) {
    const cached = await readJson(cachePath).catch(() => null);
    return { items: cached?.items ?? [], status: { ok: Boolean(cached), fetchedAt: cached?.fetchedAt ?? null, count: cached?.items?.length ?? 0, skipped: true } };
  }
  const startedAt = Date.now();
  try {
    const previous = await readJson(cachePath).catch(() => null);
    const items = await source.run(season, { competitionsOf: name => results[name]?.items ?? [], previousItems: previous?.items ?? [] });
    const fetchedAt = new Date().toISOString();
    await writeFile(cachePath, `${JSON.stringify({ fetchedAt, items }, null, 1)}\n`);
    console.log(`✓ ${source.name}: ${items.length} in ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
    return { items, status: { ok: true, fetchedAt, count: items.length } };
  } catch (error) {
    const cached = await readJson(cachePath).catch(() => null);
    console.log(`✗ ${source.name}: ${error.message}${cached ? ` – nutze Stand vom ${cached.fetchedAt}` : ''}`);
    return { items: cached?.items ?? [], status: { ok: false, error: error.message, fetchedAt: cached?.fetchedAt ?? null, count: cached?.items?.length ?? 0 } };
  }
}

function keepForOutput(competition, today) {
  if (!competition.minor) return true;
  if (competition.broadcasts.length) return true;
  const day = competition.start.slice(0, 10);
  return day >= addDays(today, -1) && day <= addDays(today, 14);
}

function compact(competition) {
  const { source, minor, localTimes, endDate, ...rest } = competition;
  const result = { ...rest, source };
  if (minor) result.minor = true;
  if (endDate) result.endDate = endDate;
  if (localTimes?.length > 1) result.localTimes = localTimes;
  if (!result.disciplineEn || result.disciplineEn === result.discipline) delete result.disciplineEn;
  for (const key of ['note', 'url', 'country', 'series', 'gender']) if (!result[key]) delete result[key];
  if (!result.tags.length) delete result.tags;
  if (!result.cancelled) delete result.cancelled;
  if (result.timeKnown) delete result.timeKnown;
  else result.allDay = true;
  delete result.timeKnown;
  result.broadcasts = result.broadcasts.map(({ streamExact, geoBlocked, streamOnly, approx, summary, blockStart, ...broadcast }) => ({
    ...broadcast,
    ...(approx ? { approx: true } : {}),
    ...(streamExact ? { streamExact: true } : {}),
    ...(geoBlocked ? { geoBlocked: true } : {}),
    ...(streamOnly ? { streamOnly: true } : {}),
  }));
  if (!result.broadcasts.length) delete result.broadcasts;
  return result;
}

async function main() {
  const only = process.argv.find(arg => arg.startsWith('--only='))?.slice(7).split(',');
  const season = currentSeason();
  await mkdir(cacheDir, { recursive: true });
  await mkdir(join(publicDir, 'data'), { recursive: true });

  const results = {};
  for (const source of sources) results[source.name] = await runSource(source, season, only, results);

  const itemsOf = kind => sources.filter(source => source.kind === kind).flatMap(source => results[source.name].items);
  const manual = await readJson(join(root, 'data', 'manual.json'));
  const competitions = applyProgramTimes([...itemsOf('competitions'), ...(manual.competitions ?? [])], itemsOf('programs'));
  const merged = mergeProgram({ competitions, segments: itemsOf('segments'), streams: itemsOf('streams'), tagRules: manual.tags });

  const today = berlinDate(new Date());
  const output = merged.filter(competition => keepForOutput(competition, today)).map(compact);
  const program = {
    generatedAt: new Date().toISOString(),
    season: season.label,
    sports,
    sources: Object.fromEntries(sources.map(source => [source.name, { label: source.label, ...results[source.name].status }])),
    competitions: output,
  };
  await writeFile(join(publicDir, 'data', 'program.json'), `${JSON.stringify(program)}\n`);
  await writeFile(join(publicDir, 'wintersport.ics'), buildCalendar(output));

  const withTv = output.filter(competition => competition.broadcasts?.length).length;
  console.log(`${output.length} Einträge, davon ${withTv} mit TV/Stream`);
  const failed = sources.filter(source => !results[source.name].status.ok);
  if (failed.length && process.env.GITHUB_OUTPUT) await writeFile(process.env.GITHUB_OUTPUT, `failed=${failed.map(source => source.name).join(',')}\n`, { flag: 'a' });
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
