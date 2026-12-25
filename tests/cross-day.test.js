// 跨日預約要明確拒絕，不能悄悄變成同一天的預約。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { askAgent } from '../src/agent.js';
import { checkBooking } from '../src/bookings.js';
import { FakeModel } from './fake-model.js';

const NOW = new Date('2026-12-25T10:00:00+08:00');
const base = { room: 'A101', date: '2026-12-28', start: '10:00', end: '11:00' };

test('結束日期不同天時拒絕，同一天則可預約', () => {
  assert.match(checkBooking({ ...base, endDate: '2026-12-29' }, [], NOW).error, /不能跨日/);
  assert.equal(checkBooking({ ...base, endDate: base.date }, [], NOW).ok, true);
});

test('agent 會把結束日期交給檢查規則，跨日不產生提案', async () => {
  const results = [];
  const { reply } = await askAgent({
    message: '2026-12-28 10:00 到 2026-12-29 11:00 預約 A101',
    model: new FakeModel(),
    now: NOW,
    listBookings: () => [],
    propose: (input) => {
      const result = checkBooking(input, [], NOW);
      results.push(result.ok);
      return result;
    },
  });
  assert.deepEqual(results, [false]);
  assert.match(reply, /不能跨日/);
});
