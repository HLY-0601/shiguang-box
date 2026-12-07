// 每日检查表数据层最小测试：node tests/run-tests.mjs
// data 文件是给浏览器用的 ES module（.js），这里用 data: URL 方式加载，
// 不需要改站点的模块配置。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../features/daily-check/daily-check-data.js'), 'utf8');
const data = await import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);
const {
  DEFAULT_ROWS, ptDateStr, addDaysStr, msUntilPtMidnight,
  dayRate, isDoneDay, computeStreak, lastNDays,
} = data;

let pass = 0;
let fail = 0;
function eq(actual, expected, label) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) { pass += 1; console.log(`  ok  ${label}`); }
  else { fail += 1; console.log(`FAIL  ${label}: got ${a}, want ${e}`); }
}
function near(actual, expected, tol, label) {
  if (Math.abs(actual - expected) <= tol) { pass += 1; console.log(`  ok  ${label}`); }
  else { fail += 1; console.log(`FAIL  ${label}: got ${actual}, want ~${expected}`); }
}

// --- 默认行 ---
eq(new Set(DEFAULT_ROWS.map((r) => r.key)).size, DEFAULT_ROWS.length, '默认行 key 不重复');
eq(
  DEFAULT_ROWS.every((r) => r.name.zh && r.name.ja && r.name.en),
  true,
  '默认行三语名齐全',
);

// --- PT 日期 ---
// 2026-12-07T07:30Z = PT 12-06 23:30 (PST, UTC-8)
eq(ptDateStr(new Date('2026-12-07T07:30:00Z')), '2026-12-06', 'PT 日界：重置前算前一天');
// 2026-12-07T08:30Z = PT 12-07 00:30
eq(ptDateStr(new Date('2026-12-07T08:30:00Z')), '2026-12-07', 'PT 日界：重置后算当天');
// 夏令时 PDT (UTC-7)：2026-07-01T06:30Z = PT 06-30 23:30
eq(ptDateStr(new Date('2026-07-01T06:30:00Z')), '2026-06-30', 'PT 日界：夏令时同样成立');

// --- 日期加减 ---
eq(addDaysStr('2026-12-31', 1), '2027-01-01', 'addDaysStr 跨年');
eq(addDaysStr('2026-03-01', -1), '2026-02-28', 'addDaysStr 往前跨月');
eq(lastNDays('2026-12-07', 3), ['2026-12-05', '2026-12-06', '2026-12-07'], 'lastNDays 旧→新');

// --- 距 PT 重置倒计时 ---
// PT 0 点整（2026-12-07T08:00Z）→ 24 小时
near(msUntilPtMidnight(new Date('2026-12-07T08:00:00Z')), 86400000, 1500, '倒计时：PT 0 点 = 24h');
// PT 正午（2026-12-07T20:00Z）→ 12 小时
near(msUntilPtMidnight(new Date('2026-12-07T20:00:00Z')), 43200000, 1500, '倒计时：PT 正午 = 12h');
// 春季夏令时切换日 2026-03-08：PT 当天只有 23 小时
near(msUntilPtMidnight(new Date('2026-03-08T08:00:00Z')), 82800000, 1500, '倒计时：夏令时开始日 = 23h');
// 秋季夏令时结束日 2026-11-01：PT 当天有 25 小时
near(msUntilPtMidnight(new Date('2026-11-01T07:00:00Z')), 90000000, 1500, '倒计时：夏令时结束日 = 25h');

// --- 完成率 ---
const rec = (checkedKeys, total) => ({
  checked: Object.fromEntries(checkedKeys.map((k) => [k, true])),
  total,
});
eq(dayRate(rec(['a', 'b', 'c'], 4)), 0.75, 'dayRate 3/4');
eq(dayRate(null), 0, 'dayRate 无记录 = 0');
eq(isDoneDay(rec(['a', 'b'], 2)), true, 'isDoneDay 全勾 = true');
eq(isDoneDay(rec(['a'], 2)), false, 'isDoneDay 半勾 = false');

// --- streak ---
const full = (total) => rec(['a', 'b'], total);
eq(
  computeStreak(
    { '2026-12-05': full(2), '2026-12-06': full(2), '2026-12-07': full(2) },
    '2026-12-07',
  ),
  3,
  'streak：连满 3 天（含今天）',
);
eq(
  computeStreak({ '2026-12-05': full(2), '2026-12-06': full(2) }, '2026-12-07'),
  2,
  'streak：今天还没满，从昨天往回数 = 2',
);
eq(
  computeStreak({ '2026-12-05': full(2) }, '2026-12-07'),
  0,
  'streak：昨天断了 = 0',
);
eq(
  computeStreak(
    { '2026-12-06': full(2), '2026-12-07': rec(['a'], 2) },
    '2026-12-07',
  ),
  1,
  'streak：今天半勾不算，昨天满 = 1',
);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
