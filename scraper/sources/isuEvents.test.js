import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSchedule } from './isuEvents.js';

const scheduleHtml = `
<tr class="caption3"><td>Time Schedule</td></tr>
<tr class="caption5"><td>(Local Time, UTC &#x2B;08:00)</td></tr>
<tr class="TabHeadWhite"><th>Date</th><th>Time</th><th>Category</th><th>Segment</th></tr>
<tr class="TabHeadWhite"><td>10.12.2026</td><td> </td><td> </td><td> </td></tr>
<tr class=Line1Green><td></td><td class="CellLeft">13:45:00</td><td class="CellLeft">Junior Pairs</td><td class="CellLeft"><a href=SEG013.htm>Short Program</a></td></tr>
<tr class=Line1Blue><td></td><td class="CellLeft">18:05:00</td><td class="CellLeft">Men</td><td class="CellLeft"><a href=SEG001.htm>Short Program</a></td></tr>
<tr class="TabHeadWhite"><td>11.12.2026</td><td> </td><td> </td><td> </td></tr>
<tr class=Line1Red><td></td><td class="CellLeft">21:10:00</td><td class="CellLeft">Ice Dance</td><td class="CellLeft"><a href=SEG008.htm>Free Dance</a></td></tr>
`;

test('reads date, local time, category and segment from an ISU time schedule', () => {
  assert.deepEqual(parseSchedule(scheduleHtml), [
    { date: '2026-12-10', time: '13:45', category: 'Junior Pairs', segment: 'Short Program' },
    { date: '2026-12-10', time: '18:05', category: 'Men', segment: 'Short Program' },
    { date: '2026-12-11', time: '21:10', category: 'Ice Dance', segment: 'Free Dance' },
  ]);
});

test('finds nothing on a page without a time schedule', () => {
  assert.deepEqual(parseSchedule('<html><body>Event page</body></html>'), []);
});
