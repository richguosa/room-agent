// agent 只能查詢和提案。寫入預約的程式不在這裡，ESLint 也會擋下。
import { Agent, tool } from '@strands-agents/sdk';
import { z } from 'zod';
import { MAX_HOURS, ROOMS, TIME_ZONE, toLocal } from './bookings.js';

const MAX_TURNS = 6;
const TIMEOUT_MS = 60_000;

function systemPrompt(now) {
  const { date, time } = toLocal(now);
  const weekday = new Intl.DateTimeFormat('zh-TW', { timeZone: TIME_ZONE, weekday: 'long' }).format(now);
  return `你是會議室預約助理，用繁體中文簡短回答。
現在是 ${date} ${time}（${weekday}，${TIME_ZONE}）。
會議室只有 ${ROOMS.join('、')}。

- 查詢預約時使用 list_bookings。
- 使用者要預約，且會議室、日期、開始和結束時間都明確時，使用 propose_booking。相對日期請先換算。
- 缺少任何一項時不要猜，請使用者用一句話重新提供完整資訊；你不會記得上一句話。
- 單次最多 ${MAX_HOURS} 小時。使用者要求更長的時段時，回覆「單次最多 ${MAX_HOURS} 小時」，不要自行縮短或拆成多筆。
- 提案被拒絕時說明原因，不要自行改成其他時段或會議室。
- propose_booking 只是提案，使用者按下「確認預約」才會成立。絕對不要說已經預約完成。`;
}

export function createTools({ listBookings, propose }) {
  return [
    tool({
      name: 'list_bookings',
      description: '查詢已成立的預約，可用日期或會議室篩選。',
      inputSchema: z.object({
        date: z.string().optional().describe('YYYY-MM-DD'),
        room: z.string().optional().describe(ROOMS.join('、')),
      }),
      callback: ({ date, room }) => ({
        bookings: listBookings()
          .filter((b) => (!date || b.date === date) && (!room || b.room === room))
          .map(({ room, date, start, end, title }) => ({ room, date, start, end, title })),
      }),
    }),
    tool({
      name: 'propose_booking',
      description: '提出預約提案，等待使用者按下確認。這個工具不會寫入預約。',
      inputSchema: z.object({
        room: z.string().describe(ROOMS.join('、')),
        date: z.string().describe('YYYY-MM-DD'),
        start: z.string().describe('開始時間，24 小時制 HH:MM'),
        end: z.string().describe('結束時間，24 小時制 HH:MM'),
        endDate: z.string().describe('結束日期 YYYY-MM-DD，沒有跨日就和 date 相同'),
        title: z.string().optional().describe('會議用途'),
      }),
      // endDate 必填，模型才不會悄悄把跨日改成同一天。
      callback: ({ endDate, ...input }) =>
        endDate === input.date ? propose(input) : { ok: false, error: '不能跨日，開始和結束必須在同一天' },
    }),
  ];
}

/** 處理一句話。每次都用新的 agent，不同請求之間不共用對話。 */
export async function askAgent({ message, model, listBookings, propose, now }) {
  const agent = new Agent({
    model,
    tools: createTools({ listBookings, propose }),
    systemPrompt: systemPrompt(now),
    printer: false,
  });
  const result = await agent.invoke(message, {
    limits: { turns: MAX_TURNS },
    cancelSignal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const toolCalls = agent.messages
    .flatMap((m) => m.content)
    .filter((block) => block.type === 'toolUseBlock')
    .map(({ name, input }) => ({ name, input }));
  return { reply: result.toString().trim(), toolCalls };
}
