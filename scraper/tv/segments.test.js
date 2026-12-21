import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSportBlock } from './segments.js';

const ardSynopsis = [
  '* Snowboard-Weltcup\nParallelslalom Frauen und Männer\nReporter: Jan Wiecken\nZusammenfassung aus Davos',
  '* ca. 09.20\nSki-Weltcup\nRiesenslalom Frauen\n1. Lauf\nReporter: Tobias Barnerssoi\nÜbertragung aus St. Moritz',
  '* ca. 15.50\nWeltcup Skispringen\n1. & 2. Durchgang Männer\nReporter: Tom Bartels\nÜbertragung aus Engelberg',
  'dazwischen 12:10 Uhr Tagesschau',
].join('\n\n');

test('splits an ARD Sportschau block into timed competitions', () => {
  const { segments } = parseSportBlock({ text: ardSynopsis, title: 'Sportschau', subtitle: '', blockStart: '2026-12-20T07:55:00.000Z', blockEnd: '2026-12-20T16:45:00.000Z' });
  const live = segments.filter(segment => !segment.summary);
  assert.deepEqual(
    live.map(segment => [segment.sport, segment.start, segment.venue, segment.approx]),
    [
      ['ski-alpin', '2026-12-20T08:20:00.000Z', 'St. Moritz', true],
      ['skispringen', '2026-12-20T14:50:00.000Z', 'Engelberg', true],
    ],
  );
  assert.equal(segments.find(segment => segment.sport === 'snowboard').summary, true);
});

const zdfText = [
  'Alpiner Ski-Weltcup\nAbfahrt Männer\nÜbertragung aus\nBormio/Italien\nKommentator: Fabian Meseberg',
  'ca. 12:50 Uhr\nAlpiner Ski-Weltcup\nRiesenslalom Frauen, 2. Lauf\nÜbertragung aus\nGosau/Österreich',
  'Alpiner Ski-Weltcup bei ZDFsportstudio.de: Slalom Frauen aus Flachau/Österreich mit Kommentator Julius Hilfenhaus im Livestream\n1. Lauf ab 18.00 Uhr, 2. Lauf ab 21.00 Uhr',
].join('\n\n');

test('takes the untimed first ZDF item at block start and reads online-only notices', () => {
  const { segments, notices } = parseSportBlock({ text: zdfText, title: 'ZDFsportstudio live', subtitle: '', blockStart: '2026-12-28T10:15:00.000Z', blockEnd: '2026-12-28T13:10:00.000Z' });
  assert.deepEqual(
    segments.map(segment => [segment.start, segment.venue]),
    [
      ['2026-12-28T10:15:00.000Z', 'Bormio'],
      ['2026-12-28T11:50:00.000Z', 'Gosau'],
    ],
  );
  assert.deepEqual(
    notices.map(notice => [notice.start, notice.title, notice.venue]),
    [
      ['2026-12-28T17:00:00.000Z', 'Slalom Frauen, 1. Lauf', 'Flachau'],
      ['2026-12-28T20:00:00.000Z', 'Slalom Frauen, 2. Lauf', 'Flachau'],
    ],
  );
});

test('drops the untimed first item of a block that continues an earlier one', () => {
  const { segments, notices } = parseSportBlock({ text: zdfText, title: 'ZDFsportstudio live', subtitle: '', blockStart: '2026-12-28T13:57:00.000Z', blockEnd: '2026-12-28T15:55:00.000Z' });
  assert.deepEqual(segments, []);
  assert.deepEqual(notices, []);
});
