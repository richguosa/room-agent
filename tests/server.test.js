import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createApp } from '../src/server.js';
import { createStore } from '../src/store.js';
import { FakeModel } from './fake-model.js';

const SENTENCE = '2026-12-28 14:00 到 15:00 預約 A101 開週會';

async function start(t) {
  const dir = mkdtempSync(join(tmpdir(), 'room-agent-'));
  const store = createStore(join(dir, 'bookings.json'));
  const server = createApp({ store, model: new FakeModel(), now: () => new Date('2026-12-25T10:00:00+08:00') });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true });
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = async (path, body) => {
    const response = await fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: response.status, ...(await response.json()) };
  };
  return { base, post, store };
}

test('提案不寫入，確認後才寫入', async (t) => {
  const { post, store } = await start(t);
  const { proposals } = await post('/api/chat', { message: SENTENCE });
  assert.equal(proposals.length, 1);
  assert.deepEqual(store.list(), []);

  const confirmed = await post('/api/confirm', { id: proposals[0].id });
  assert.equal(confirmed.status, 200);
  assert.equal(store.list().length, 1);
});

test('同一提案不能確認兩次，亂填 ID 也不行', async (t) => {
  const { post, store } = await start(t);
  const { proposals } = await post('/api/chat', { message: SENTENCE });
  const results = await Promise.all([1, 2].map(() => post('/api/confirm', { id: proposals[0].id })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 404]);
  assert.equal((await post('/api/confirm', { id: 'x' })).status, 404);
  assert.equal(store.list().length, 1);
});

test('兩個重疊提案同時確認，只有一個成功', async (t) => {
  const { post, store } = await start(t);
  const a = await post('/api/chat', { message: SENTENCE });
  const b = await post('/api/chat', { message: SENTENCE });
  const results = await Promise.all([a, b].map((r) => post('/api/confirm', { id: r.proposals[0].id })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(store.list().length, 1);
});

test('已有預約時不產生提案', async (t) => {
  const { post } = await start(t);
  const { proposals } = await post('/api/chat', { message: SENTENCE });
  await post('/api/confirm', { id: proposals[0].id });
  const again = await post('/api/chat', { message: SENTENCE });
  assert.deepEqual(again.proposals, []);
  assert.match(again.reply, /時間重疊/);
});

test('確認時不能夾帶其他內容來改掉提案', async (t) => {
  const { post, store } = await start(t);
  const { proposals } = await post('/api/chat', { message: SENTENCE });
  await post('/api/confirm', { id: proposals[0].id, room: 'A103' });
  assert.equal(store.list()[0].room, 'A101');
});

test('拒絕錯誤的請求', async (t) => {
  const { base, post } = await start(t);
  assert.equal((await post('/api/chat', { message: ' ' })).status, 400);
  assert.equal((await post('/api/chat', { message: 'x'.repeat(501) })).status, 400);
  assert.equal((await post('/api/chat', { message: 'x'.repeat(20_000) })).status, 413);
  assert.equal((await fetch(`${base}/api/confirm`, { method: 'POST', body: '{}' })).status, 415);
  assert.equal((await fetch(`${base}/.env`)).status, 404);
  assert.equal((await fetch(`${base}/..%2f.env`)).status, 404);
});
