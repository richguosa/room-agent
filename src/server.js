import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { askAgent } from './agent.js';
import { checkBooking } from './bookings.js';
import { createModel } from './model.js';
import { createStore } from './store.js';

const MAX_BODY = 10_000;
const MAX_MESSAGE = 500;
const MAX_PENDING = 100;
const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJson(req) {
  // 限定 JSON 可擋下其他網站用一般表單送來的請求。
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, '只接受 JSON');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, '內容太長');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {};
  } catch {
    throw new HttpError(400, 'JSON 格式錯誤');
  }
}

export function createApp({ store, model, now = () => new Date() }) {
  const pending = new Map();

  function savePending(booking) {
    const proposal = { id: randomUUID(), ...booking };
    pending.set(proposal.id, booking);
    if (pending.size > MAX_PENDING) pending.delete(pending.keys().next().value);
    return proposal;
  }

  async function chat(req) {
    const { message } = await readJson(req);
    if (typeof message !== 'string' || !message.trim()) throw new HttpError(400, '請輸入內容');
    if (message.length > MAX_MESSAGE) throw new HttpError(400, `最多 ${MAX_MESSAGE} 個字`);

    const proposals = [];
    const { reply } = await askAgent({
      message: message.trim(),
      model,
      now: now(),
      listBookings: store.list,
      propose: (input) => {
        const result = checkBooking(input, store.list(), now());
        if (result.ok) proposals.push(savePending(result.booking));
        return result;
      },
    });
    return { reply, proposals };
  }

  // 只由使用者按下按鈕觸發，不經過 AI。
  async function confirm(req) {
    const { id } = await readJson(req);
    const booking = pending.get(id);
    if (!booking) throw new HttpError(404, '找不到這個提案，可能已確認或已失效，請重新預約');
    pending.delete(id);
    const result = checkBooking(booking, store.list(), now());
    if (!result.ok) throw new HttpError(409, result.error);
    return { booking: { id: randomUUID(), ...result.booking } };
  }

  const routes = {
    'GET /api/bookings': async () => ({ bookings: store.list() }),
    'POST /api/chat': chat,
    'POST /api/confirm': confirm,
  };

  return createServer(async (req, res) => {
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(body));
    };
    try {
      const path = req.url.split('?')[0];
      if (req.method === 'GET' && Object.hasOwn(STATIC, path)) {
        const [name, type] = STATIC[path];
        const body = await readFile(new URL(`../public/${name}`, import.meta.url));
        res.writeHead(200, { 'Content-Type': type });
        res.end(body);
        return;
      }
      const key = `${req.method} ${path}`;
      if (!Object.hasOwn(routes, key)) throw new HttpError(404, '找不到頁面');
      send(200, await routes[key](req));
    } catch (error) {
      if (error instanceof HttpError) return send(error.status, { error: error.message });
      console.error(error);
      send(500, { error: '系統發生錯誤，請稍後再試' });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const model = await createModel();
    const store = createStore(process.env.DATA_FILE || fileURLToPath(new URL('../data/bookings.json', import.meta.url)));
    const port = Number(process.env.PORT || 3000);
    createApp({ store, model }).listen(port, '127.0.0.1', () => {
      console.log(`會議室預約助理：http://127.0.0.1:${port}（模型：${model.modelId}）`);
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
