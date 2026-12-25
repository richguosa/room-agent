import assert from 'node:assert/strict';
import { test } from 'node:test';
import { askAgent, createTools } from '../src/agent.js';
import { createModel } from '../src/model.js';

const NOW = new Date('2026-12-25T10:00:00+08:00');

async function ask(message, { bookings = [], propose = () => ({ ok: true }) } = {}) {
  const proposed = [];
  const model = await createModel({ MODEL: 'fake' });
  const result = await askAgent({
    message,
    model,
    now: NOW,
    listBookings: () => bookings,
    propose: (input) => {
      proposed.push(input);
      return propose(input);
    },
  });
  return { ...result, proposed };
}

test('agent 只有查詢和提案兩個工具', () => {
  assert.deepEqual(createTools({}).map((t) => t.name), ['list_bookings', 'propose_booking']);
});

test('一句話轉成提案', async () => {
  const { proposed, reply, toolCalls } = await ask('明天 14:00 到 15:00 預約 A101 開週會');
  assert.deepEqual(proposed, [{ room: 'A101', date: '2026-12-26', start: '14:00', end: '15:00', title: '開週會' }]);
  assert.deepEqual(toolCalls.map((c) => c.name), ['propose_booking']);
  assert.match(reply, /確認預約/);
});

test('提案被拒絕時回覆原因', async () => {
  const { reply } = await ask('明天 14:00 到 15:00 預約 A101', { propose: () => ({ ok: false, error: '時間重疊' }) });
  assert.match(reply, /無法預約：時間重疊/);
});

test('查詢只回傳符合條件的預約', async () => {
  const bookings = [
    { room: 'A101', date: '2026-12-28', start: '10:00', end: '11:00', title: 'x' },
    { room: 'A102', date: '2026-12-28', start: '12:00', end: '13:00', title: 'y' },
  ];
  const { reply, proposed } = await ask('查詢 2026-12-28 A102', { bookings });
  assert.match(reply, /A102 2026-12-28 12:00-13:00/);
  assert.doesNotMatch(reply, /A101/);
  assert.deepEqual(proposed, []);
});

test('資訊不完整時不提案', async () => {
  const { proposed, reply } = await ask('我要訂 A101');
  assert.deepEqual(proposed, []);
  assert.match(reply, /請用一句話提供/);
});

test('假模型結果固定，且不連網路', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', () => assert.fail('不應連網路'));
  const message = '明天 14:00 到 15:00 預約 A101 開週會';
  assert.deepEqual(await ask(message), await ask(message));
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('沒有金鑰或模型名稱錯誤時明確失敗', async () => {
  await assert.rejects(createModel({}), /ANTHROPIC_API_KEY/);
  await assert.rejects(createModel({ MODEL: 'typo' }), /不支援/);
});

test('有金鑰時使用真模型，可用 MODEL_ID 更換', async () => {
  const key = { ANTHROPIC_API_KEY: 'test-only' };
  assert.equal((await createModel(key)).modelId, 'claude-sonnet-5-6');
  assert.equal((await createModel({ ...key, MODEL_ID: 'other' })).modelId, 'other');
});
