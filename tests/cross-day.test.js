// 跨日預約要明確拒絕，不能悄悄變成同一天的預約。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { askAgent, createTools } from '../src/agent.js';
import { FakeModel } from './fake-model.js';

const NOW = new Date('2026-12-25T10:00:00+08:00');
const input = { room: 'A101', date: '2026-12-28', start: '10:00', end: '11:00' };

function proposeTool() {
  const proposed = [];
  const propose = (booking) => {
    proposed.push(booking);
    return { ok: true };
  };
  return { proposed, tool: createTools({ propose }).find((t) => t.name === 'propose_booking') };
}

async function ask(message) {
  const proposed = [];
  const { reply } = await askAgent({
    message,
    model: new FakeModel(),
    now: NOW,
    listBookings: () => [],
    propose: (booking) => {
      proposed.push(booking);
      return { ok: true };
    },
  });
  return { reply, proposed };
}

test('結束日期不同天時拒絕，同一天則可提案', async () => {
  const { tool, proposed } = proposeTool();
  assert.match((await tool.invoke({ ...input, endDate: '2026-12-29' })).error, /不能跨日/);
  assert.deepEqual(proposed, []);
  assert.equal((await tool.invoke({ ...input, endDate: input.date })).ok, true);
  assert.deepEqual(proposed, [input]);
});

test('模型漏填結束日期時不產生提案', async () => {
  const { tool, proposed } = proposeTool();
  await assert.rejects(tool.invoke(input), /endDate/);
  assert.deepEqual(proposed, []);
});

test('一句話要求跨日時不產生提案', async () => {
  for (const message of [
    '2026-12-28 10:00 到 2026-12-29 11:00 預約 A101',
    '今天 23:00 到明天 01:00 預約 A101',
  ]) {
    const { reply, proposed } = await ask(message);
    assert.deepEqual(proposed, [], message);
    assert.match(reply, /不能跨日/, message);
  }
});

test('用途提到其他日期時，仍可預約同一天', async () => {
  for (const title of ['討論明天的發表', '準備 2026-12-31 的報告']) {
    const { proposed } = await ask(`2026-12-28 10:00 到 11:00 預約 A101 ${title}`);
    assert.deepEqual(proposed, [{ ...input, title }]);
  }
});
