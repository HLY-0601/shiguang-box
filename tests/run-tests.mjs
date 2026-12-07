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
  BINGO_FREE, BINGO_PROMPTS, bingoWeekKeyAt, bingoPromptPool, buildBingoCells,
  countBingoLines, bingoLineCells, bingoFilled, bingoTotal,
  defaultBingoDoc, normalizeBingoDoc, ensureBingoWeek, reshuffleBingoWeek,
  FORTUNES, LUCKY_REALMS, LUCKY_COLORS, LUCKY_EMOTES, FORTUNE_MESSAGES, drawOmikujiForDate,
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


// ===========================================================================
// 合并版 v2：周宾果
// ===========================================================================
// --- 周 key（PT 周日为周界） ---
eq(bingoWeekKeyAt('2026-12-06'), '2026-12-06', '周key：周日当周');
eq(bingoWeekKeyAt('2026-12-07'), '2026-12-06', '周key：周一归上周日');
eq(bingoWeekKeyAt('2026-12-12'), '2026-12-06', '周key：周六归上周日');
eq(bingoWeekKeyAt('2026-12-13'), '2026-12-13', '周key：下个周日换周');
eq(bingoWeekKeyAt('2027-01-01'), '2026-12-27', '周key：跨年');

// --- 盘面确定性 / FREE ---
const pool38 = BINGO_PROMPTS.map((x) => x.zh);
const c1 = buildBingoCells(pool38, '2026-12-06', 5, 0);
const c2 = buildBingoCells(pool38, '2026-12-06', 5, 0);
eq(c1, c2, '宾果：同周同盐同盘');
eq(c1[12], BINGO_FREE, '宾果：5×5 中央 FREE');
eq(c1.filter((x) => x !== BINGO_FREE).length, 24, '宾果：5×5 共 24 道题');
eq(new Set(c1.filter((x) => x !== BINGO_FREE)).size, 24, '宾果：24 道题不重复');
const c3 = buildBingoCells(pool38, '2026-12-13', 5, 0);
eq(c3 === c1 || c3.join('|') === c1.join('|'), false, '宾果：换周换盘');
const cShort = buildBingoCells(['只有一题'], '2026-12-06', 5, 0);
eq(cShort.filter((x) => x !== BINGO_FREE).length, 1, '宾果：题不够只填一题');
eq(cShort.filter((x) => x === BINGO_FREE).length, 24, '宾果：其余格 FREE 补齐');
const c4 = buildBingoCells(pool38, '2026-12-06', 4, 0);
eq(c4.includes(BINGO_FREE), false, '宾果：4×4 没有 FREE');

// --- 连线 ---
const all3 = Array(9).fill(1);
const all5 = Array(25).fill(1);
const none3 = Array(9).fill(0);
eq(countBingoLines(3, all3), 8, '连线：3×3 全满 8 条');
eq(countBingoLines(5, all5), 12, '连线：5×5 全满 12 条');
eq(countBingoLines(3, none3), 0, '连线：全空 0 条');
const row0 = [1,1,1, 0,0,0, 0,0,0];
eq(countBingoLines(3, row0), 1, '连线：一行 1 条');
eq([...bingoLineCells(3, row0)].sort(), [0,1,2], '连线高亮：第一行 0,1,2');

// --- 计数 ---
const w = { size: 5, cells: c1, marks: c1.map((x) => (x === BINGO_FREE ? 1 : 0)) };
eq(bingoTotal(w), 24, '宾果总数：24（不含 FREE）');
eq(bingoFilled(w), 0, '宾果已填：FREE 不算');

// --- doc 规范化 / 建周 / 归档 / 洗牌 ---
eq(defaultBingoDoc(), { size: 5, useDefault: true, custom: [], week: null, history: {} }, '宾果默认 doc');
const bad = normalizeBingoDoc({ size: 7, custom: ['  ', 'ok', 123], week: { key: '2026-12-06', size: 9 } });
eq(bad.size, 5, '规范化：非法 size 归 5');
eq(bad.custom, ['ok'], '规范化：自加题去空去非字符串');
eq(bad.week, null, '规范化：非法周卡丢弃');
const doc = defaultBingoDoc();
eq(ensureBingoWeek(doc, 'zh', '2026-12-06'), true, '建周：首次为 true');
eq(doc.week.key, '2026-12-06', '建周：key 为本周日');
eq(doc.week.marks[12], 1, '建周：FREE 预勾');
eq(ensureBingoWeek(doc, 'zh', '2026-12-07'), false, '建周：同周不重建');
doc.week.marks[0] = 1; doc.week.marks[1] = 1; doc.week.marks[2] = 1;
eq(ensureBingoWeek(doc, 'zh', '2026-12-13'), true, '换周：返回 true');
eq(doc.history['2026-12-06'].filled, 3, '换周：归档 filled=3');
eq(doc.history['2026-12-06'].size, 5, '换周：归档 size=5');
eq(countBingoLines(5, [1,1,1,1,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0]), 1, '归档 lines 口径：一行=1');
eq(doc.week.key, '2026-12-13', '换周：新周卡 key');
eq(doc.week.marks.filter((m) => m).length, 1, '换周：勾清零，只留 FREE');

// 洗牌
const before = doc.week.cells.join('|');
reshuffleBingoWeek(doc, 'zh', '2026-12-13');
eq(doc.week.salt, 1, '洗牌：salt+1');
eq(doc.week.key, '2026-12-13', '洗牌：周不变');
eq(doc.week.cells.join('|') === before, false, '洗牌：盘面变了');
eq(doc.week.marks.filter((m) => m).length, 1, '洗牌：勾清零');
const shuffledAgain = buildBingoCells(bingoPromptPool(doc, 'zh'), doc.week.key, doc.week.size, 1);
eq(doc.week.cells, shuffledAgain, '洗牌：salt=1 可复现');

// history 上限 120
const hdoc = defaultBingoDoc();
for (let i = 0; i < 130; i += 1) {
  const d = addDaysStr('2020-01-05', i * 7);
  hdoc.history[d] = { size: 5, filled: i, lines: 0 };
}
const norm = normalizeBingoDoc(hdoc);
eq(Object.keys(norm.history).length, 120, '历史：只留最近 120 周');
eq(Object.keys(norm.history).sort().at(-1), Object.keys(hdoc.history).sort().at(-1), '历史：保留最新一周');

// 题池：自加题在前、去重
const pd = { useDefault: true, custom: ['自定义题', BINGO_PROMPTS[0].zh] };
const pool = bingoPromptPool(pd, 'zh');
eq(pool[0], '自定义题', '题池：自加题在前');
eq(pool.filter((x) => x === BINGO_PROMPTS[0].zh).length, 1, '题池：与固定题重复只留一份');
eq(pool.length, 39, '题池：1 自加 + 38 固定 = 39');
eq(BINGO_PROMPTS.length, 38, '题库：固定 38 题');

// ===========================================================================
// 合并版 v2：每日抽签（纯日期种子）
// ===========================================================================
eq(drawOmikujiForDate('2026-12-06'), drawOmikujiForDate('2026-12-06'), '抽签：同日两次完全一致');
eq(drawOmikujiForDate('2026-12-06').f === drawOmikujiForDate('2026-12-07').f
   && drawOmikujiForDate('2026-12-06').realm === drawOmikujiForDate('2026-12-07').realm, false, '抽签：不同日不同结果（至少一项）');
const om = drawOmikujiForDate('2026-12-06');
eq(om.f >= 0 && om.f < FORTUNES.length, true, '抽签：运势下标在池内');
eq(om.realm >= 0 && om.realm < LUCKY_REALMS.length, true, '抽签：区域下标在池内');
eq(om.color >= 0 && om.color < LUCKY_COLORS.length, true, '抽签：颜色下标在池内');
eq(om.emote >= 0 && om.emote < LUCKY_EMOTES.length, true, '抽签：动作下标在池内');
eq(om.msg >= 0 && om.msg < FORTUNE_MESSAGES.length, true, '抽签：一言下标在池内');
eq(Object.keys(om).sort(), ['color','emote','f','msg','realm'], '抽签：字段齐全');

// 一年份分布：5 档都出现，加权生效（大吉 16 < 小吉 26）
const tally = Array(FORTUNES.length).fill(0);
for (let i = 0; i < 365; i += 1) tally[drawOmikujiForDate(addDaysStr('2026-01-01', i)).f] += 1;
eq(tally.every((n) => n > 0), true, '抽签：365 天 5 档全出现');
eq(tally[0] < tally[2], true, '抽签：大吉样本数 < 小吉（权重生效）');
eq(tally.reduce((a, b) => a + b, 0), 365, '抽签：365 天共 365 次');

// 池子三语齐全
eq(FORTUNES.every((x) => x.name.zh && x.name.ja && x.name.en), true, '池：运势三语齐全');
eq(LUCKY_REALMS.every((x) => x.zh && x.ja && x.en), true, '池：区域三语齐全');
eq(LUCKY_COLORS.every((x) => x.name.zh && x.name.ja && x.name.en && /^#[0-9A-F]{6}$/i.test(x.hex)), true, '池：颜色三语 + hex');
eq(LUCKY_EMOTES.every((x) => x.zh && x.ja && x.en), true, '池：动作三语齐全');
eq(FORTUNE_MESSAGES.every((x) => x.zh && x.ja && x.en), true, '池：一言三语齐全');
eq(FORTUNES.map((x) => x.w).join(','), '16,24,26,22,12', '池：运势权重与试作版一致');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
