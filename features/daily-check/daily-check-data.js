// 每日检查表 — 数据层（自包含，不依赖站点内部文件）
// PT（America/Los_Angeles）日界工具 + 默认清单行 + 连续天数/完成率计算。
// 纯函数部分可在 Node 里直接测试（见 tests/run-tests.mjs）。

export const STORAGE_PREFIX = 'sgb.dailyCheck.';

// ---------------------------------------------------------------------------
// 默认清单行：key 稳定不变（改名不改 key，历史记录按 key 对齐）
// ---------------------------------------------------------------------------
export const DEFAULT_ROWS = [
  { key: 'daily-quests',   name: { zh: '每日任务（4 个）', ja: 'デイリークエスト（4つ）', en: 'Daily Quests (x4)' } },
  { key: 'season-candles', name: { zh: '季节蜡烛（4 处）', ja: 'シーズンキャンドル（4か所）', en: 'Season Candle Clusters (x4)' } },
  { key: 'big-candles',    name: { zh: '大蜡烛堆', ja: '大キャンドルの山', en: 'Big Candle Clusters' } },
  { key: 'shard',          name: { zh: '落石（闇之碎片）', ja: '闇の破片', en: 'Shard Eruption' } },
  { key: 'grandma',        name: { zh: '奶奶的盛宴', ja: 'おばあちゃんのごちそう', en: "Grandma's Dinner Event" } },
  { key: 'geyser',         name: { zh: '污染间歇泉', ja: '間欠泉', en: 'Polluted Geyser' } },
  { key: 'turtle',         name: { zh: '日落海龟', ja: '夕日のカメ', en: 'Sunset Turtle' } },
  { key: 'rainbow-dye',    name: { zh: '彩虹染料', ja: '虹の染料', en: 'Rainbow Dye' } },
  { key: 'free-spell',     name: { zh: '每日免费魔法', ja: '無料の魔法', en: 'Free Daily Spell' } },
  { key: 'meditation',     name: { zh: '冥想留言', ja: '瞑想のメッセージ', en: 'Meditation Message' } },
];

// ---------------------------------------------------------------------------
// PT 日期工具（与站点 js/sky-data.js 的 todaySky/addDays 同口径：
// 以 America/Los_Angeles 的日历日为准，PT 0 点重置）
// ---------------------------------------------------------------------------
const PT_TZ = 'America/Los_Angeles';
const ptDtf = new Intl.DateTimeFormat('en-US', {
  timeZone: PT_TZ,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  hourCycle: 'h23',
});

// 任意时刻在 PT 的墙钟分量 { y, m, d, H, M, S }
export function ptParts(date = new Date()) {
  const parts = {};
  for (const p of ptDtf.formatToParts(date)) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  return {
    y: parts.year, m: parts.month, d: parts.day,
    H: parts.hour % 24, M: parts.minute, S: parts.second,
  };
}

const pad2 = (n) => String(n).padStart(2, '0');

// PT 今天（或任意时刻所属的 PT 日），'YYYY-MM-DD'
export function ptDateStr(date = new Date()) {
  const p = ptParts(date);
  return `${p.y}-${pad2(p.m)}-${pad2(p.d)}`;
}

// 'YYYY-MM-DD' 加 n 天（纯日历运算，用 UTC 中转，不受本地时区/夏令时影响）
export function addDaysStr(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + n * 86400000);
  return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
}

// 距下一个 PT 0 点的毫秒数（夏令时切换日自动修正为 23/25 小时）
export function msUntilPtMidnight(now = new Date()) {
  const p = ptParts(now);
  const remainSec = 86400 - (p.H * 3600 + p.M * 60 + p.S);
  let guess = now.getTime() + remainSec * 1000 - now.getMilliseconds();
  // 夏令时切换日 PT 一天不是 24 小时：按猜测点的 PT 墙钟做一次修正
  const q = ptParts(new Date(guess));
  const qSec = q.H * 3600 + q.M * 60 + q.S;
  if (qSec !== 0) {
    const delta = qSec > 43200 ? qSec - 86400 : qSec;
    guess -= delta * 1000;
  }
  return guess - now.getTime();
}

// ---------------------------------------------------------------------------
// 完成率 / 连续天数（纯函数，view 与测试共用）
// record: { checked: { [key]: true }, total: number }，某天无记录视为未完成
// ---------------------------------------------------------------------------
export function dayRate(record) {
  if (!record || !record.total) return 0;
  const n = Object.values(record.checked || {}).filter(Boolean).length;
  return Math.min(1, n / record.total);
}

export function isDoneDay(record) {
  return !!record && record.total > 0 && dayRate(record) >= 1;
}

// records: { 'YYYY-MM-DD': record }。今天还没全勾时从昨天往回数，
// 免得白天打开就看到 streak 清零。
export function computeStreak(records, todayStr) {
  let cursor = isDoneDay(records[todayStr]) ? todayStr : addDaysStr(todayStr, -1);
  let streak = 0;
  while (isDoneDay(records[cursor])) {
    streak += 1;
    cursor = addDaysStr(cursor, -1);
  }
  return streak;
}

// 近 n 天（含今天）的日期串，旧 → 新
export function lastNDays(todayStr, n) {
  const out = [];
  for (let i = n - 1; i >= 0; i -= 1) out.push(addDaysStr(todayStr, -i));
  return out;
}
