// creations-data.test.mjs — 到期日与状态计算纯函数最小测试
// 运行：node tests/creations-data.test.mjs
import assert from 'node:assert/strict';
import {
  addDays, diffDays, computeExpiry, computeStatus, groupEntries, nextExpiry, isValidDateStr,
} from '../features/creations/creations-data.js';

let passed = 0;
function eq(actual, expected, label) {
  assert.equal(actual, expected, `${label}: expected ${expected}, got ${actual}`);
  passed += 1;
}

// --- addDays：跨月 / 跨年 / 闰年 ---
eq(addDays('2026-01-31', 1), '2026-02-01', 'addDays 跨月');
eq(addDays('2026-12-31', 1), '2027-01-01', 'addDays 跨年');
eq(addDays('2028-02-28', 1), '2028-02-29', 'addDays 闰年');
eq(addDays('2026-02-28', 1), '2026-03-01', 'addDays 非闰年');
eq(addDays('2026-03-01', -1), '2026-02-28', 'addDays 负数');

// --- diffDays ---
eq(diffDays('2026-01-01', '2026-01-08'), 7, 'diffDays 正');
eq(diffDays('2026-01-08', '2026-01-01'), -7, 'diffDays 负');
eq(diffDays('2026-01-01', '2026-01-01'), 0, 'diffDays 零');

// --- isValidDateStr ---
eq(isValidDateStr('2026-02-29'), false, 'isValidDateStr 非闰年 2/29');
eq(isValidDateStr('2028-02-29'), true, 'isValidDateStr 闰年 2/29');
eq(isValidDateStr('2026-13-01'), false, 'isValidDateStr 月份越界');
eq(isValidDateStr('not-a-date'), false, 'isValidDateStr 垃圾输入');

// --- computeExpiry：放置日 + 存续天数（跨月） ---
eq(computeExpiry('2026-01-30', 3), '2026-02-02', 'computeExpiry 跨月');
eq(computeExpiry('2026-01-01', 7), '2026-01-08', 'computeExpiry 同月');
eq(computeExpiry('bad', 7), null, 'computeExpiry 无效日期');

// --- computeStatus：展示中 / 即将到期 / 今天到期 / 已过期 / 保留中 ---
const entry = { placedDate: '2026-01-01', durationDays: 7, onHold: false }; // expiry 2026-01-08
eq(computeStatus(entry, '2026-01-04').status, 'active', 'status 还剩4天=展示中');
eq(computeStatus(entry, '2026-01-04').daysLeft, 4, 'daysLeft 4');
eq(computeStatus(entry, '2026-01-05').status, 'expiring', 'status 还剩3天=即将到期');
eq(computeStatus(entry, '2026-01-08').status, 'expiring', 'status 到期当天=即将到期');
eq(computeStatus(entry, '2026-01-08').daysLeft, 0, 'daysLeft 到期当天=0');
eq(computeStatus(entry, '2026-01-09').status, 'expired', 'status 次日=已过期');
eq(computeStatus(entry, '2026-01-09').daysLeft, -1, 'daysLeft 已过期=-1');
eq(computeStatus({ ...entry, onHold: true }, '2026-03-01').status, 'onhold', 'status 保留中覆盖已过期');
eq(computeStatus({ ...entry, onHold: true }, '2026-01-02').expiry, '2026-01-08', '保留中仍算出到期日');

// --- groupEntries：四组计数与组内排序 ---
const entries = [
  { id: 'a', placedDate: '2026-01-01', durationDays: 7 },   // 01-08 到期
  { id: 'b', placedDate: '2026-01-01', durationDays: 30 },  // 01-31 到期
  { id: 'c', placedDate: '2025-12-01', durationDays: 7 },   // 已过期
  { id: 'd', placedDate: '2025-12-01', durationDays: 7, onHold: true }, // 保留中
  { id: 'e', placedDate: '2026-01-02', durationDays: 7 },   // 01-09 到期
];
const g = groupEntries(entries, '2026-01-06');
eq(g.expired.length, 1, 'group expired 计数');
eq(g.expiring.length, 2, 'group expiring 计数');
eq(g.active.length, 1, 'group active 计数');
eq(g.onhold.length, 1, 'group onhold 计数');
eq(g.expiring[0].entry.id, 'a', 'group expiring 按到期日升序');

// --- nextExpiry：最近到期日 + 同日件数；跳过保留中与已过期 ---
const nx = nextExpiry(entries, '2026-01-06');
eq(nx.date, '2026-01-08', 'nextExpiry 日期');
eq(nx.count, 1, 'nextExpiry 件数');
eq(nx.daysLeft, 2, 'nextExpiry daysLeft');
const nx2 = nextExpiry([...entries, { id: 'f', placedDate: '2026-01-01', durationDays: 7 }], '2026-01-06');
eq(nx2.count, 2, 'nextExpiry 同日两件');
eq(nextExpiry([{ id: 'x', placedDate: '2025-01-01', durationDays: 1, onHold: true }], '2026-01-06'), null, 'nextExpiry 只有保留中=null');
eq(nextExpiry([], '2026-01-06'), null, 'nextExpiry 空=null');

console.log(`creations-data.test.mjs: ${passed} assertions passed`);
