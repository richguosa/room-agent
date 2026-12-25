// issue #3：單次預約最多 2 小時。每個測試自己開伺服器，才能先放入舊資料。
import { once } from 'node:events';
import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { createApp } from '../src/server.js';
import { createStore } from '../src/store.js';
import { FakeModel } from '../tests/fake-model.js';

const DATE = '2099-01-05';
const OLD = { id: 'old', room: 'A101', date: DATE, start: '09:00', end: '18:00', title: '舊的整天預約' };

let server;

async function open(page, testInfo, bookings) {
  const file = testInfo.outputPath('bookings.json');
  writeFileSync(file, JSON.stringify(bookings));
  server = createApp({ store: createStore(file), model: new FakeModel() });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  await page.goto(`http://127.0.0.1:${server.address().port}`);
}

test.afterEach(() => {
  server?.closeAllConnections();
  server?.close();
  server = undefined;
});

async function send(page, message) {
  await page.getByLabel('你要預約什麼？').fill(message);
  await page.getByRole('button', { name: '送出' }).click();
}

const confirmButton = (page) => page.getByRole('button', { name: '確認預約' });

test('超過 2 小時會說明原因，沒有確認按鈕；剛好 2 小時可以預約', async ({ page }, testInfo) => {
  await open(page, testInfo, []);
  await send(page, `${DATE} 13:00 到 18:00 預約 A101`);
  await expect(page.getByRole('status')).toContainText('單次最多 2 小時');
  await expect(confirmButton(page)).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('over-two-hours.png') });

  await send(page, `${DATE} 13:00 到 15:00 預約 A101`);
  await confirmButton(page).click();
  await expect(page.getByRole('status')).toContainText('預約成功');
});

test('已存在的長時段預約照常顯示', async ({ page }, testInfo) => {
  await open(page, testInfo, [OLD]);
  await expect(page.getByRole('listitem')).toHaveText([`A101 · ${DATE} · 09:00-18:00 · 舊的整天預約`]);
  await page.screenshot({ path: testInfo.outputPath('old-long-booking.png') });
});
