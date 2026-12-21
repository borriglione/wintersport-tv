import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyProgramTimes, matchStarts, parseProgramText } from './fisPrograms.js';

const oberstdorfProgram = `Event schedule (LOC times)
    27.12.2026    Event                                 Location                                 Races
          18:00   Team Captains’ Meeting                Oberstdorf Haus, Room Freibergsee        28 Dec - QUA Women's IND
                                                                                                 28 Dec - QUA Men's IND
                                                                                                 28 Dec - WC Women's IND
    28.12.2026    Event                                 Location                                 Races
          09:00   Training                                                                       28 Dec - QUA Men's IND
          13:30   Start Qualification                                                            28 Dec - QUA Women's IND
          15:15   Competition start                                                              28 Dec - WC Women's IND
          17:45   Start Qualification                                                            28 Dec - QUA Men's IND
    29.12.2026    Event                                 Location                                 Races
          15:00   Start Trial Round                                                              29 Dec - WC Men's IND
          16:30   Competition start                                                              29 Dec - WC Men's IND
`;

const jump = overrides => ({
  source: 'fis',
  sport: 'skispringen',
  venue: 'Oberstdorf',
  country: 'GER',
  timeKnown: false,
  localTimes: [],
  cancelled: false,
  tags: [],
  ...overrides,
});

const races = [
  jump({ id: 'fis-JP1', discipline: 'Qualifikation Großschanze', gender: 'Frauen', start: '2026-12-28T00:00:00Z' }),
  jump({ id: 'fis-JP2', discipline: 'Großschanze', gender: 'Frauen', start: '2026-12-28T00:00:00Z' }),
  jump({ id: 'fis-JP3', discipline: 'Qualifikation Großschanze', gender: 'Männer', start: '2026-12-28T00:00:00Z' }),
  jump({ id: 'fis-JP4', discipline: 'Großschanze', gender: 'Männer', start: '2026-12-29T00:00:00Z' }),
];

test('reads the competition starts and skips meetings, training and trial rounds', () => {
  const starts = parseProgramText(oberstdorfProgram);
  assert.deepEqual(
    starts.map(({ date, time, gender, qualification }) => `${date} ${time} ${gender} ${qualification ? 'Quali' : 'Wettkampf'}`),
    ['2026-12-28 13:30 Frauen Quali', '2026-12-28 15:15 Frauen Wettkampf', '2026-12-28 17:45 Männer Quali', '2026-12-29 16:30 Männer Wettkampf'],
  );
});

test('gives each race of the event its start time in UTC', () => {
  const corrections = matchStarts(parseProgramText(oberstdorfProgram), races);
  assert.deepEqual(
    Object.fromEntries(corrections.map(({ id, start }) => [id, start])),
    { 'fis-JP1': '2026-12-28T12:30:00.000Z', 'fis-JP2': '2026-12-28T14:15:00.000Z', 'fis-JP3': '2026-12-28T16:45:00.000Z', 'fis-JP4': '2026-12-29T15:30:00.000Z' },
  );
});

test('replaces a missing feed time with the program time', () => {
  const [corrected] = applyProgramTimes([races[1]], [{ corrections: [{ id: 'fis-JP2', start: '2026-12-28T14:15:00.000Z', localTime: '15:15' }] }]);
  assert.equal(corrected.start, '2026-12-28T14:15:00.000Z');
  assert.equal(corrected.timeKnown, true);
  assert.deepEqual(corrected.localTimes, [{ label: 'Run 1', time: '15:15' }]);
});
