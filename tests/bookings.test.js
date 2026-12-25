import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROOMS, checkBooking, toLocal } from '../src/bookings.js';

const NOW = new Date('2026-12-25T10:00:00+08:00');
const base = { room: 'A101', date: '2026-12-28', start: '10:00', end: '11:00', title: '週會' };
const check = (changes, existing = []) => checkBooking({ ...base, ...changes }, existing, NOW);

test('三間會議室都能預約', () => {
  assert.deepEqual(ROOMS, ['A101', 'A102', 'A103']);
  for (const room of ROOMS) assert.equal(check({ room }).ok, true);
});

test('拒絕不存在的會議室', () => {
  for (const room of ['A104', 'a101', '', undefined]) assert.match(check({ room }).error, /沒有這間會議室/);
});

test('拒絕無效日期', () => {
  for (const date of ['2027-02-30', '2026-13-01', '2026/12/28', '明天', undefined]) {
    assert.match(check({ date }).error, /日期無效/);
  }
});

test('拒絕無效時間', () => {
  for (const start of ['24:00', '9:00', '10:60', undefined]) assert.match(check({ start }).error, /時間無效/);
});

test('結束必須晚於開始，不能跨日', () => {
  assert.match(check({ end: '10:00' }).error, /晚於/);
  assert.match(check({ start: '23:00', end: '01:00' }).error, /晚於/);
});

test('各種重疊都拒絕', () => {
  for (const [start, end] of [['10:00', '11:00'], ['09:30', '10:01'], ['10:59', '12:00'], ['10:15', '10:45'], ['09:00', '12:00']]) {
    assert.match(check({ start, end }, [base]).error, /時間重疊/, `${start}-${end}`);
  }
});

test('相鄰時段、不同會議室、不同日期都不算重疊', () => {
  assert.equal(check({ start: '09:00', end: '10:00' }, [base]).ok, true);
  assert.equal(check({ start: '11:00', end: '12:00' }, [base]).ok, true);
  assert.equal(check({ room: 'A102' }, [base]).ok, true);
  assert.equal(check({ date: '2026-12-29' }, [base]).ok, true);
});

test('不能預約過去的時間，以台北時間判斷', () => {
  assert.match(check({ date: '2026-12-25', start: '09:59' }).error, /過去/);
  assert.equal(check({ date: '2026-12-25', start: '10:00' }).ok, true);
  assert.deepEqual(toLocal(new Date('2026-12-25T16:30:00Z')), { date: '2026-12-26', time: '00:30' });
});

test('用途可省略，太長則拒絕，多餘欄位不保留', () => {
  assert.equal(check({ title: undefined }).booking.title, '會議');
  assert.match(check({ title: 'x'.repeat(101) }).error, /最多/);
  assert.equal('admin' in check({ admin: true }).booking, false);
});
