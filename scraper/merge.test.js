import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeProgram } from './merge.js';

const giantSlalomGosau = {
  id: 'fis-AL1',
  source: 'fis',
  sport: 'ski-alpin',
  series: 'Weltcup',
  discipline: 'Riesenslalom',
  gender: 'Frauen',
  venue: 'Dachstein West / Gosau',
  country: 'AUT',
  start: '2026-12-28T09:00:00Z',
  timeKnown: true,
  localTimes: [
    { label: 'Run 1', time: '10:00' },
    { label: 'Run 2', time: '13:00' },
  ],
  cancelled: false,
  tags: [],
};

const largeHillQualification = {
  id: 'fis-JP1',
  source: 'fis',
  sport: 'skispringen',
  series: 'Weltcup',
  discipline: 'Qualifikation Großschanze',
  gender: 'Männer',
  venue: 'Oberstdorf',
  start: '2026-12-28T00:00:00Z',
  timeKnown: false,
  cancelled: false,
  tags: [],
};

const largeHill = { ...largeHillQualification, id: 'fis-JP2', discipline: 'Großschanze', start: '2026-12-29T00:00:00Z' };

const segment = overrides => ({
  id: 'zdf-x',
  provider: 'ZDF',
  channel: 'ZDF',
  program: 'ZDFsportstudio live',
  approx: true,
  header: '',
  summary: false,
  blockStart: '2026-12-28T10:15:00.000Z',
  blockEnd: '2026-12-28T13:10:00.000Z',
  streamUrl: 'https://www.zdf.de/livestreams/wintersport',
  ...overrides,
});

test('matches the second run of a race to the race by venue and run time', () => {
  const [merged] = mergeProgram({
    competitions: [giantSlalomGosau],
    segments: [segment({ sport: 'ski-alpin', start: '2026-12-28T11:50:00.000Z', title: 'Riesenslalom Frauen, 2. Lauf', venue: 'Gosau' })],
    streams: [],
  });
  assert.equal(merged.broadcasts.length, 1);
  assert.equal(merged.broadcasts[0].start, '2026-12-28T11:50:00.000Z');
});

test('keeps a qualification broadcast away from the competition and gives the qualification its TV time', () => {
  const merged = mergeProgram({
    competitions: [largeHillQualification, largeHill],
    segments: [segment({ sport: 'skispringen', start: '2026-12-28T16:30:00.000Z', title: 'Weltcup Skispringen, Mä. Quali', venue: 'Oberstdorf' })],
    streams: [],
  });
  const qualification = merged.find(entry => entry.id === 'fis-JP1');
  assert.equal(qualification.broadcasts.length, 1);
  assert.equal(qualification.timeFromTv, true);
  assert.equal(qualification.start, '2026-12-28T16:30:00.000Z');
  assert.equal(merged.find(entry => entry.id === 'fis-JP2').broadcasts.length, 0);
});

test('links an umbrella live stream to the TV broadcast that starts with it', () => {
  const [merged] = mergeProgram({
    competitions: [giantSlalomGosau],
    segments: [segment({ sport: 'ski-alpin', start: '2026-12-28T11:50:00.000Z', title: 'Riesenslalom Frauen, 2. Lauf', venue: 'Gosau' })],
    streams: [{ id: 's1', provider: 'ZDF', channel: 'ZDF', title: 'Wintersport am 28. Dezember', sport: null, umbrella: true, start: '2026-12-28T10:15:00.000Z', url: 'https://www.zdf.de/video/livestreams/x/wintersport-28-dezember' }],
  });
  assert.equal(merged.broadcasts[0].streamUrl, 'https://www.zdf.de/video/livestreams/x/wintersport-28-dezember');
  assert.equal(merged.broadcasts[0].streamExact, true);
});

test('turns an unmatched broadcast into its own entry', () => {
  const merged = mergeProgram({
    competitions: [],
    segments: [segment({ sport: 'eiskunstlauf', start: '2027-01-28T12:00:00.000Z', title: 'Kurzprogramm Männer', venue: 'Tallinn' })],
    streams: [],
  });
  assert.equal(merged.length, 1);
  assert.equal(merged[0].source, 'tv');
  assert.equal(merged[0].sport, 'eiskunstlauf');
});

const bigAir = overrides => ({
  id: 'fis-SB1',
  source: 'fis',
  sport: 'snowboard',
  series: 'Weltcup',
  discipline: 'Big Air',
  gender: 'Männer',
  venue: 'Kreischberg',
  start: '2027-01-08T00:00:00Z',
  timeKnown: false,
  cancelled: false,
  tags: [],
  ...overrides,
});

const bigAirStream = { id: 's2', provider: 'ARD', channel: 'ARD', title: 'Big Air in Kreischberg', sport: 'snowboard', sports: ['snowboard', 'ski-freestyle'], umbrella: false, start: '2027-01-08T16:45:00.000Z', url: 'https://www.ardmediathek.de/video/big-air' };

test('links a Big Air stream to the Big Air competition at the venue in its title, whichever sport it is', () => {
  const merged = mergeProgram({
    competitions: [bigAir({ id: 'fis-FS1', sport: 'ski-freestyle' }), bigAir({ id: 'fis-SB2', venue: 'Klagenfurt' })],
    segments: [],
    streams: [bigAirStream],
  });
  assert.equal(merged.find(entry => entry.id === 'fis-FS1').broadcasts.length, 1);
  assert.equal(merged.find(entry => entry.id === 'fis-SB2').broadcasts.length, 0);
});

test('shows a stream without a gender at the women and the men of the same competition', () => {
  const merged = mergeProgram({
    competitions: [bigAir({ id: 'fis-SB3' }), bigAir({ id: 'fis-SB4', gender: 'Frauen' })],
    segments: [],
    streams: [bigAirStream],
  });
  assert.deepEqual(
    merged.map(entry => entry.broadcasts.length),
    [1, 1],
  );
});

test('shows a stream that names a gender only at that gender', () => {
  const merged = mergeProgram({
    competitions: [bigAir({ id: 'fis-SB3' }), bigAir({ id: 'fis-SB4', gender: 'Frauen' })],
    segments: [],
    streams: [{ ...bigAirStream, title: 'Big Air der Frauen in Kreischberg' }],
  });
  assert.equal(merged.find(entry => entry.id === 'fis-SB4').broadcasts.length, 1);
  assert.equal(merged.find(entry => entry.id === 'fis-SB3').broadcasts.length, 0);
});

test('keeps a stream that names another discipline away from the competition', () => {
  const merged = mergeProgram({
    competitions: [bigAir({ id: 'fis-SB5', venue: 'Beijing', start: '2026-12-05T10:30:00Z', timeKnown: true })],
    segments: [],
    streams: [{ ...bigAirStream, title: 'Snowboard: Rang drei im Parallel-Riesenslalom', sport: 'snowboard', sports: ['snowboard'], start: '2026-12-05T10:40:00.000Z' }],
  });
  assert.equal(merged[0].broadcasts.length, 0);
});
