import { expect, test } from '@playwright/test';

// 所有瀏覽器共用一個伺服器，所以每個瀏覽器用不同月份、每個測試用不同日期。
const MONTHS = { chromium: '01', firefox: '02', webkit: '03' };
const dateFor = (testInfo, day) => `2099-${MONTHS[testInfo.project.name]}-${day}`;

async function send(page, message) {
  await page.getByLabel('你要預約什麼？').fill(message);
  await page.getByRole('button', { name: '送出' }).click();
}

const confirmButton = (page) => page.getByRole('button', { name: '確認預約' });
const booked = (page, date) => page.getByRole('listitem').filter({ hasText: date });

test('按下確認才寫入，重新整理後仍在', async ({ page }, testInfo) => {
  const date = dateFor(testInfo, '01');
  await page.goto('/');
  await expect(confirmButton(page)).toHaveCount(0);

  await send(page, `${date} 14:00 到 15:00 預約 A101 開週會`);
  await expect(confirmButton(page)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('listitem').first()).toBeVisible();
  await expect(booked(page, date)).toHaveCount(0);

  await send(page, `${date} 14:00 到 15:00 預約 A101 開週會`);
  await confirmButton(page).click();
  await expect(page.getByRole('status')).toContainText('預約成功');
  await expect(confirmButton(page)).toHaveCount(0);
  await page.reload();
  await expect(booked(page, date)).toContainText('A101');
});

test('時間重疊時沒有確認按鈕', async ({ page }, testInfo) => {
  const date = dateFor(testInfo, '02');
  await page.goto('/');
  await send(page, `${date} 10:00 到 11:00 預約 A102`);
  await confirmButton(page).click();
  await expect(booked(page, date)).toHaveCount(1);

  await send(page, `${date} 10:30 到 11:30 預約 A102`);
  await expect(page.getByRole('status')).toContainText('時間重疊');
  await expect(confirmButton(page)).toHaveCount(0);
});

test('兩人搶同一時段，後確認的人失敗', async ({ page, context }, testInfo) => {
  const date = dateFor(testInfo, '03');
  const other = await context.newPage();
  for (const p of [page, other]) {
    await p.goto('/');
    await send(p, `${date} 10:00 到 11:00 預約 A103`);
    await expect(confirmButton(p)).toBeVisible();
  }
  await confirmButton(page).click();
  await expect(page.getByRole('status')).toContainText('預約成功');
  await confirmButton(other).click();
  await expect(other.getByRole('status')).toContainText('預約失敗');
  await expect(booked(other, date)).toHaveCount(1);
});

test('用途中的 HTML 只當文字顯示', async ({ page }, testInfo) => {
  const date = dateFor(testInfo, '04');
  await page.goto('/');
  await send(page, `${date} 10:00 到 11:00 預約 A101 <img src=x>`);
  await confirmButton(page).click();
  await expect(booked(page, date)).toContainText('<img src=x>');
  await expect(page.locator('img')).toHaveCount(0);
});
