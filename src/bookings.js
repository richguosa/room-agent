// 預約的檢查規則。純函式：不碰 AI、檔案或網路。

export const ROOMS = ['A101', 'A102', 'A103'];
export const TIME_ZONE = 'Asia/Taipei';
export const MAX_HOURS = 2;
const MAX_TITLE = 100;

const reject = (error) => ({ ok: false, error });

/** 把 Date 轉成台北時間的 { date: 'YYYY-MM-DD', time: 'HH:MM' }。 */
export function toLocal(now) {
  const [date, time] = new Intl.DateTimeFormat('sv-SE', {
    timeZone: TIME_ZONE,
    dateStyle: 'short',
    timeStyle: 'short',
  })
    .format(now)
    .split(' ');
  return { date, time };
}

export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  // 2026-02-30 會被 Date 進位成 3 月，所以要轉回來比對。
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function isValidTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** 時間採半開區間：10:00 結束與 10:00 開始不算重疊。 */
export function overlaps(a, b) {
  return a.room === b.room && a.date === b.date && a.start < b.end && b.start < a.end;
}

/**
 * 檢查一筆預約。
 * @returns {{ok: true, booking: object} | {ok: false, error: string}}
 */
export function checkBooking(input, existing, now) {
  const { room, date, start, end } = input ?? {};
  if (!ROOMS.includes(room)) return reject(`沒有這間會議室，可預約：${ROOMS.join('、')}`);
  if (!isValidDate(date)) return reject('日期無效，格式應為 YYYY-MM-DD');
  if (input.endDate && input.endDate !== date) return reject('不能跨日，開始和結束必須在同一天');
  if (!isValidTime(start) || !isValidTime(end)) return reject('時間無效，格式應為 HH:MM（00:00 到 23:59）');
  if (start >= end) return reject('結束時間必須晚於開始時間，且不能跨日');

  const local = toLocal(now);
  if (`${date} ${start}` < `${local.date} ${local.time}`) return reject('不能預約過去的時間');

  const title = typeof input.title === 'string' && input.title.trim() ? input.title.trim() : '會議';
  if (title.length > MAX_TITLE) return reject(`用途最多 ${MAX_TITLE} 個字`);

  const booking = { room, date, start, end, title };
  // 兩個原因可能同時成立，一次說完，使用者才不用改兩次。
  const errors = [];
  if (toMinutes(end) - toMinutes(start) > MAX_HOURS * 60) errors.push(`單次最多 ${MAX_HOURS} 小時`);
  const conflict = existing.find((other) => overlaps(booking, other));
  if (conflict) errors.push(`${room} 在 ${date} ${conflict.start}-${conflict.end} 已有預約，時間重疊`);
  if (errors.length) return reject(errors.join('；'));
  return { ok: true, booking };
}
