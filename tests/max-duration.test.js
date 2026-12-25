// issue #3：單次預約最多 2 小時。
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { askAgent } from '../src/agent.js';
import { checkBooking } from '../src/bookings.js';
import { createStore } from '../src/store.js';
import { FakeModel } from './fake-model.js';

const NOW = new Date('2026-12-25T10:00:00+08:00');
const base = { room: 'A101', date: '2026-12-28', start: '10:00', end: '11:00', title: '週會' };
const oldLong = { id: 'old', ...base, start: '09:00', end: '18:00', title: '舊的整天預約' };
const check = (changes, existing = []) => checkBooking({ ...base, ...changes }, existing, NOW);

function storeWith(t, bookings) {
  const dir = mkdtempSync(join(tmpdir(), 'room-agent-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const file = join(dir, 'bookings.json');
  writeFileSync(file, JSON.stringify(bookings));
  return createStore(file);
}

test('條件 1：超過 2 小時不能預約，多 1 分鐘也不行', () => {
  for (const [start, end] of [['10:00', '12:01'], ['09:59', '12:00'], ['13:00', '18:00'], ['00:00', '23:59']]) {
    const result = check({ start, end, date: '2026-12-29' });
    assert.equal(result.ok, false, `${start}-${end}`);
    assert.match(result.error, /單次最多 2 小時/, `${start}-${end}`);
  }
});

test('條件 1：agent 提案超過 2 小時會被拒絕，並回覆原因', async () => {
  const results = [];
  const { reply } = await askAgent({
    message: '2026-12-28 13:00 到 18:00 預約 A101',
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
  assert.match(reply, /單次最多 2 小時/);
});

test('條件 1：同時超過 2 小時又重疊時，兩個原因都說明', () => {
  const { error } = check({ start: '09:00', end: '12:00' }, [base]);
  assert.match(error, /時間重疊/);
  assert.match(error, /單次最多 2 小時/);
});

test('條件 2：剛好 2 小時可以預約', () => {
  for (const [start, end] of [['10:00', '12:00'], ['09:30', '11:30'], ['21:59', '23:59']]) {
    assert.equal(check({ start, end }).ok, true, `${start}-${end}`);
  }
});

test('條件 3：直接寫入超過 2 小時的預約會被擋下，剛好 2 小時可寫入', (t) => {
  const store = storeWith(t, []);
  const result = store.addBooking({ ...base, end: '12:01' }, NOW);
  assert.equal(result.ok, false);
  assert.match(result.error, /單次最多 2 小時/);
  assert.deepEqual(store.list(), []);
  assert.equal(store.addBooking({ ...base, end: '12:00' }, NOW).ok, true);
});

test('條件 4：舊的長時段預約仍保留、仍佔用時段，也不影響新預約', (t) => {
  const store = storeWith(t, [oldLong]);
  assert.deepEqual(store.list(), [oldLong]);
  assert.match(store.addBooking(base, NOW).error, /時間重疊/);
  assert.equal(store.addBooking({ ...base, room: 'A102' }, NOW).ok, true);
  assert.deepEqual(store.list()[0], oldLong);
});
