import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createStore } from '../src/store.js';

const NOW = new Date('2026-12-25T10:00:00+08:00');
const booking = { room: 'A101', date: '2026-12-28', start: '10:00', end: '11:00', title: '週會' };

function tempFile(t) {
  const dir = mkdtempSync(join(tmpdir(), 'room-agent-'));
  t.after(() => rmSync(dir, { recursive: true }));
  return join(dir, 'data', 'bookings.json');
}

test('寫入後重新開啟仍讀得到', (t) => {
  const file = tempFile(t);
  assert.deepEqual(createStore(file).list(), []);
  assert.equal(createStore(file).addBooking(booking, NOW).ok, true);
  assert.equal(createStore(file).list()[0].title, '週會');
});

test('寫入時會再檢查一次重疊', (t) => {
  const store = createStore(tempFile(t));
  store.addBooking(booking, NOW);
  assert.match(store.addBooking(booking, NOW).error, /時間重疊/);
  assert.equal(store.list().length, 1);
});

test('檔案損壞時拋錯，不覆蓋原檔', (t) => {
  const file = tempFile(t);
  const store = createStore(file);
  store.addBooking(booking, NOW);
  writeFileSync(file, '{broken');
  assert.throws(() => store.addBooking({ ...booking, room: 'A102' }, NOW), SyntaxError);
  assert.equal(readFileSync(file, 'utf8'), '{broken');
});
