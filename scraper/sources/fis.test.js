import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCompetition } from './fis.js';

const sector = { code: 'CC', sport: 'langlauf' };
const category = { code: 'WC', series: 'Weltcup' };

const sprintFinal = (utcStart, localTime) => ({
  UID: 'CC52113',
  DTSTART: utcStart,
  SUMMARY: 'Les Rousses (FRA) - Cross-Country Stage World Cup 1.3km Sprint Final Classic',
  DESCRIPTION: `Category: Stage World Cup\\nGender: Women\\Event: 1.3km Sprint Final Classic\\nRun 1 loc: ${localTime}\\n`,
});

test('keeps a daytime start time', () => {
  const competition = toCompetition(sprintFinal('20270101T131500Z', '14:15'), sector, category);
  assert.equal(competition.start, '2027-01-01T13:15:00Z');
  assert.equal(competition.timeKnown, true);
});

test('drops a start time in the middle of the night and keeps the date', () => {
  const competition = toCompetition(sprintFinal('20270101T011500Z', '02:15'), sector, category);
  assert.equal(competition.start, '2027-01-01T00:00:00Z');
  assert.equal(competition.timeKnown, false);
  assert.deepEqual(competition.localTimes, []);
});
