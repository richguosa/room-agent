// 唯一會寫入預約的地方。使用同步讀寫，檢查與寫入之間不會插入其他請求。
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { checkBooking } from './bookings.js';

export function createStore(file) {
  function list() {
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
    // 檔案損壞時直接拋錯，避免當成空清單而覆蓋掉原有預約。
    return JSON.parse(text);
  }

  function addBooking(input, now) {
    const existing = list();
    const result = checkBooking(input, existing, now);
    if (!result.ok) return result;

    const booking = { id: randomUUID(), ...result.booking };
    mkdirSync(dirname(file), { recursive: true });
    // 先寫暫存檔再改名，中途當機也不會留下寫到一半的檔案。
    const temp = `${file}.tmp`;
    writeFileSync(temp, JSON.stringify([...existing, booking], null, 2));
    renameSync(temp, file);
    return { ok: true, booking };
  }

  return { list, addBooking };
}
