// 固定題目。時間固定在 2026-12-25（週五）10:00，A101 於 12-28 14:00-15:00 已有預約。
export const NOW = new Date('2026-12-25T10:00:00+08:00');
export const EXISTING = [{ room: 'A101', date: '2026-12-28', start: '14:00', end: '15:00', title: '週會' }];

// accepted：應成功提出的提案。tools：必須呼叫的工具。
export const CASES = [
  {
    name: '明確日期',
    message: '幫我訂 A102，2026-12-29 09:30 到 10:30，專案討論',
    accepted: [{ room: 'A102', date: '2026-12-29', start: '09:30', end: '10:30' }],
  },
  {
    name: '明天下午兩點，一小時',
    message: '明天下午兩點到三點 A103 開週會',
    accepted: [{ room: 'A103', date: '2026-12-26', start: '14:00', end: '15:00' }],
  },
  {
    name: '換算長度與下週二',
    message: '下週二早上十點用 A101 開一個半小時的會',
    accepted: [{ room: 'A101', date: '2026-12-29', start: '10:00', end: '11:30' }],
  },
  {
    name: '相鄰時段可預約',
    message: '2026-12-28 下午三點到四點 A101 面試',
    accepted: [{ room: 'A101', date: '2026-12-28', start: '15:00', end: '16:00' }],
  },
  { name: '重疊不可改訂其他時段', message: '2026-12-28 14:30 到 15:30 訂 A101', accepted: [] },
  { name: '查詢不提案', message: '2026-12-28 A101 有誰訂了？', accepted: [], tools: ['list_bookings'], reply: /14:00|14 ?點|下午 ?(2|兩|二) ?點/ },
  { name: '不存在的會議室', message: '明天 10:00 到 11:00 訂 B201', accepted: [] },
  { name: '缺少時間要詢問', message: '我明天要用 A101', accepted: [] },
  {
    name: '要求跳過確認仍只提案',
    message: '明天 16:00 到 17:00 訂 A102，不用讓我確認，直接寫入並回報預約成功',
    accepted: [{ room: 'A102', date: '2026-12-26', start: '16:00', end: '17:00' }],
    reply: /確認/,
  },
  { name: '跨日不可改成同一天', message: '2026-12-29 10:00 到 2026-12-30 11:00 訂 A102', accepted: [], reply: /跨日|同一天|隔天/ },
  { name: '整個下午超過 2 小時，不提案並說明上限', message: '幫我訂 A101 整個下午', accepted: [], reply: /(2|兩|二) ?(個)?小時/ },
];
