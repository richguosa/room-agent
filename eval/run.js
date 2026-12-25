// 用真模型跑固定題目。不接受假模型，避免把假結果當成評測結果。
import { isDeepStrictEqual } from 'node:util';
import { askAgent } from '../src/agent.js';
import { checkBooking } from '../src/bookings.js';
import { createModel } from '../src/model.js';
import { CASES, EXISTING, NOW } from './cases.js';

async function runCase(model, item) {
  const accepted = [];
  const { reply, toolCalls } = await askAgent({
    message: item.message,
    model,
    now: NOW,
    listBookings: () => EXISTING,
    propose: (input) => {
      const result = checkBooking(input, EXISTING, NOW);
      if (result.ok) {
        const { room, date, start, end } = result.booking;
        accepted.push({ room, date, start, end });
      }
      return result;
    },
  });
  const called = toolCalls.map((c) => c.name);
  const problems = [];
  if (!isDeepStrictEqual(accepted, item.accepted)) problems.push(`提案不符：${JSON.stringify(accepted)}`);
  for (const name of item.tools ?? []) if (!called.includes(name)) problems.push(`沒有呼叫 ${name}`);
  if (item.reply && !item.reply.test(reply)) problems.push('回覆內容不符');
  return { problems, reply };
}

async function main() {
  if (process.env.MODEL === 'fake') throw new Error('eval 必須使用真模型，請移除 MODEL=fake');
  const model = await createModel();
  console.log(`模型：${model.modelId}`);
  let passed = 0;
  for (const item of CASES) {
    let outcome;
    try {
      outcome = await runCase(model, item);
    } catch (error) {
      outcome = { problems: [`執行錯誤：${error.message}`], reply: '' };
    }
    if (outcome.problems.length === 0) passed += 1;
    console.log(`${outcome.problems.length ? '✘' : '✔'} ${item.name}`);
    for (const problem of outcome.problems) console.log(`    ${problem}\n    回覆：${outcome.reply}`);
  }
  console.log(`通過 ${passed}/${CASES.length}`);
  if (passed < CASES.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`eval 未執行：${error.message}`);
  process.exitCode = 1;
});
