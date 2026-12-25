// 假模型：用固定規則解析句子，不連網路。只懂明確格式，例如
// 「2099-01-05 14:00 到 15:00 預約 A101 開週會」，日期也可用今天、明天。
import { Model } from '@strands-agents/sdk';

function nextDay(date) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

function decide(text, today) {
  const room = text.match(/[A-Z]\d{3}/)?.[0];
  const dateText = text.match(/\d{4}-\d{2}-\d{2}|今天|明天/)?.[0];
  const date = { 今天: today, 明天: today && nextDay(today) }[dateText] ?? dateText;
  const [start, end] = text.match(/\d{2}:\d{2}/g) ?? [];

  if (text.includes('查詢')) return { tool: 'list_bookings', input: { ...(date && { date }), ...(room && { room }) } };
  if (room && date && start && end) {
    const title = text.split(room)[1].trim();
    return { tool: 'propose_booking', input: { room, date, start, end, ...(title && { title }) } };
  }
  return { text: '請用一句話提供會議室、日期、開始和結束時間。' };
}

/** 只看兩個時間之間的日期，用途裡提到的日期不算。 */
function endDateOf(text, date, today) {
  const found = text.match(/^[^:]*\d{2}:\d{2}[^:]*?(\d{4}-\d{2}-\d{2}|今天|明天)\s*\d{2}:\d{2}/)?.[1];
  return { 今天: today, 明天: today && nextDay(today) }[found] ?? found ?? date;
}

function summarize(block) {
  const [content] = block.content;
  const result = content?.json ?? {};
  if (result.bookings) {
    if (!result.bookings.length) return '沒有預約。';
    return `已有預約：${result.bookings.map((b) => `${b.room} ${b.date} ${b.start}-${b.end}`).join('；')}`;
  }
  if (result.ok) return '已提出提案，請按「確認預約」。';
  return `無法預約：${result.error ?? content?.text ?? '未知錯誤'}`;
}

export class FakeModel extends Model {
  #config = { modelId: 'fake' };

  getConfig() {
    return this.#config;
  }

  updateConfig(config) {
    this.#config = { ...this.#config, ...config };
  }

  async *stream(messages, options = {}) {
    const { content } = messages.at(-1);
    const toolResult = content.find((block) => block.type === 'toolResultBlock');
    const userText = content.find((block) => block.type === 'textBlock')?.text ?? '';
    const today = JSON.stringify(options.systemPrompt ?? '').match(/\d{4}-\d{2}-\d{2}/)?.[0];
    const action = toolResult ? { text: summarize(toolResult) } : decide(userText, today);
    if (action.tool === 'propose_booking') action.input.endDate = endDateOf(userText, action.input.date, today);

    yield { type: 'modelMessageStartEvent', role: 'assistant' };
    if (action.tool) {
      yield {
        type: 'modelContentBlockStartEvent',
        start: { type: 'toolUseStart', name: action.tool, toolUseId: `fake-${messages.length}` },
      };
      yield {
        type: 'modelContentBlockDeltaEvent',
        delta: { type: 'toolUseInputDelta', input: JSON.stringify(action.input) },
      };
    } else {
      yield { type: 'modelContentBlockStartEvent' };
      yield { type: 'modelContentBlockDeltaEvent', delta: { type: 'textDelta', text: action.text } };
    }
    yield { type: 'modelContentBlockStopEvent' };
    yield { type: 'modelMessageStopEvent', stopReason: action.tool ? 'toolUse' : 'endTurn' };
  }
}
