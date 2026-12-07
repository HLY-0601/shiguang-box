// 每日检查表（合并版 v2）— 数据层（自包含，不依赖站点内部文件）
// 在 v1 基础上并入试作版（features/today + features/bingo）的三块模型：
//   - 周宾果：PT 周日 0 点换周、固定题库 + 自加题、周种子洗牌、FREE 格、历史归档
//   - 每日抽签：PT 日期种子确定性抽取（同一天结果恒定）、运势 5 档加权
//   - PT 日期工具与 streak / 完成率计算与 v1 完全一致（老数据无缝沿用）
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

// ---------------------------------------------------------------------------
// 种子随机数（FNV-1a 哈希 + xorshift，与试作版 today-state / bingo-state 同算法）
// 同一种子串永远得到同一序列——宾果按周、抽签按日都靠它保证结果恒定。
// ---------------------------------------------------------------------------
export function seededRandom(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
}

// ---------------------------------------------------------------------------
// 周宾果（模型对齐试作版 features/bingo/bingo-state.js）
// doc: {
//   size: 3|4|5, useDefault: bool, custom: [自加题（当前语言的字符串）],
//   week: { key: 'YYYY-MM-DD'（该周周日，PT）, size, cells: [题面字符串], marks: [0/1], salt: number },
//   history: { [weekKey]: { size, filled, lines } }   // 最多保留 120 周
// }
// 格子题面按建卡时的界面语言存字符串（与试作版一致）；FREE 格存 BINGO_FREE。
// ---------------------------------------------------------------------------
export const BINGO_FREE = '__free__';
export const BINGO_SIZES = [3, 4, 5];

// 固定题库 38 条（试作版 DEFAULT_PROMPTS 全量搬入，补齐中文）
export const BINGO_PROMPTS = [
  { zh: '和朋友牵手飞翔', ja: 'フレンドと手をつないで飛ぶ', en: 'Fly holding hands with a friend' },
  { zh: '点燃大蜡烛堆', ja: '大キャンドルを燃やす', en: 'Burn a big candle' },
  { zh: '完成全部每日任务', ja: 'デイリークエストを全部クリア', en: 'Finish all daily quests' },
  { zh: '净化一次落石', ja: '闇の破片を浄化する', en: 'Clear a shard eruption' },
  { zh: '送朋友一颗爱心', ja: 'フレンドにハートを贈る', en: 'Send a heart to a friend' },
  { zh: '坐在长椅上聊天', ja: 'ベンチに座っておしゃべり', en: 'Chat on a bench' },
  { zh: '用乐器弹一首曲子', ja: '楽器で1曲演奏する', en: 'Play a song on an instrument' },
  { zh: '拍一张合影', ja: '集合写真を撮る', en: 'Take a group photo' },
  { zh: '拍一张自拍', ja: '自撮りを1枚撮る', en: 'Take a selfie' },
  { zh: '在喜欢的地方躺一会儿', ja: '好きな場所で寝転ぶ', en: 'Lie down somewhere you love' },
  { zh: '用动作向别人打招呼', ja: 'エモートで誰かにあいさつ', en: 'Greet someone with an emote' },
  { zh: '收集季节蜡烛', ja: '季節のキャンドルを集める', en: 'Collect season candles' },
  { zh: '去见复刻先祖', ja: '旅の精霊に会いに行く', en: 'Visit the traveling spirit' },
  { zh: '试一套新穿搭', ja: '新しいコーデを試す', en: 'Try a new outfit' },
  { zh: '探索平时不去的地方', ja: 'ふだん行かない場所を探検', en: 'Explore a place you rarely visit' },
  { zh: '在雨林躲雨', ja: '雨林で雨宿りする', en: 'Shelter from the rain in the forest' },
  { zh: '在霞谷滑行', ja: '峡谷でスケートする', en: 'Skate in the valley' },
  { zh: '在晨岛海边散步', ja: '孤島の浜辺を散歩する', en: 'Walk along the isle beach' },
  { zh: '去一趟禁阁', ja: '書庫を訪れる', en: 'Visit the vault' },
  { zh: '在遇境发发呆', ja: 'ホームでのんびりする', en: 'Relax at home' },
  { zh: '和朋友抱抱', ja: 'フレンドとハグする', en: 'Hug a friend' },
  { zh: '看看自己的星盘', ja: '星座盤をながめる', en: 'Look at your constellation' },
  { zh: '带一位萌新', ja: '初心者さんを案内する', en: 'Guide a new player' },
  { zh: '和别人一起跳舞', ja: '誰かと一緒にダンスする', en: 'Dance with someone' },
  { zh: '在桌边开茶会', ja: 'テーブルでお茶会をする', en: 'Have a tea party at a table' },
  { zh: '拍一张天空的照片', ja: '空の写真を撮る', en: 'Take a photo of the sky' },
  { zh: '交一个新朋友', ja: '新しいフレンドができる', en: 'Make a new friend' },
  { zh: '对别人说声谢谢', ja: '「ありがとう」を伝える', en: 'Say “thank you” to someone' },
  { zh: '收集 20 根蜡烛', ja: 'キャンドルを20本集める', en: 'Collect 20 candles' },
  { zh: '推进一个季节任务', ja: '季節のクエストを進める', en: 'Progress a season quest' },
  { zh: '围着篝火坐一会儿', ja: '焚き火を囲む', en: 'Gather around a campfire' },
  { zh: '让别人给你带路', ja: '誰かに道を教えてもらう', en: 'Let someone show you the way' },
  { zh: '在云层上尽情飞', ja: '雲の上を思いきり飛ぶ', en: 'Fly freely above the clouds' },
  { zh: '练习一个先祖动作', ja: '精霊のエモートを練習する', en: 'Practice a spirit emote' },
  { zh: '去一趟暴风眼', ja: '暴風域へ行く', en: 'Journey to Eden' },
  { zh: '和云野的蝴蝶玩', ja: '草原の蝶と遊ぶ', en: 'Play with the butterflies' },
  { zh: '在图鉴里记录一件物品', ja: 'アイテムの所持を1つ記録する', en: 'Log one item in the tracker' },
  { zh: '把今天的回忆写进日记', ja: '今日の思い出を日記に書く', en: 'Write today’s memory in the diary' },
];

// 某 PT 日所属周的周日（'YYYY-MM-DD'）。周界 = PT 周日 0 点，与游戏周常一致。
export function bingoWeekKeyAt(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = 周日
  return addDaysStr(dateStr, -wd);
}

// 当前题池（字符串数组）：自加题在前，固定题库在后（useDefault 时），去重
export function bingoPromptPool(doc, lang) {
  const base = doc.useDefault ? BINGO_PROMPTS.map((p) => p[lang] || p.ja) : [];
  return [...new Set([...(doc.custom || []), ...base])];
}

// 生成一盘格子：题池按 `周key:size:salt` 种子洗牌后依次填入；
// 5×5 中央固定 FREE；题不够时多余格也填 FREE（不重复用题）。
export function buildBingoCells(pool, weekKey, size, salt = 0) {
  const n = size * size;
  const rand = seededRandom(`${weekKey}:${size}:${salt}`);
  const shuffled = [...new Set(pool)]
    .map((v) => [rand(), v])
    .sort((a, b) => a[0] - b[0])
    .map((x) => x[1]);
  const cells = [];
  const center = size === 5 ? 12 : -1;
  let k = 0;
  for (let i = 0; i < n; i += 1) {
    if (i === center) { cells.push(BINGO_FREE); continue; }
    cells.push(k < shuffled.length ? shuffled[k++] : BINGO_FREE);
  }
  return cells;
}

// 连成线的条数（横・竖・两条斜线）
export function countBingoLines(size, marks) {
  const on = (i) => !!marks[i];
  let lines = 0;
  for (let r = 0; r < size; r += 1) if ([...Array(size).keys()].every((c) => on(r * size + c))) lines += 1;
  for (let c = 0; c < size; c += 1) if ([...Array(size).keys()].every((r) => on(r * size + c))) lines += 1;
  if ([...Array(size).keys()].every((i) => on(i * size + i))) lines += 1;
  if ([...Array(size).keys()].every((i) => on(i * size + (size - 1 - i)))) lines += 1;
  return lines;
}

// 属于已连成线的格子下标集合（用于高亮）
export function bingoLineCells(size, marks) {
  const on = (i) => !!marks[i];
  const set = new Set();
  const idx = [...Array(size).keys()];
  idx.forEach((r) => { const row = idx.map((c) => r * size + c); if (row.every(on)) row.forEach((i) => set.add(i)); });
  idx.forEach((c) => { const col = idx.map((r) => r * size + c); if (col.every(on)) col.forEach((i) => set.add(i)); });
  const d1 = idx.map((i) => i * size + i); if (d1.every(on)) d1.forEach((i) => set.add(i));
  const d2 = idx.map((i) => i * size + (size - 1 - i)); if (d2.every(on)) d2.forEach((i) => set.add(i));
  return set;
}

// 已填（打勾且非 FREE）的格子数
export function bingoFilled(week) {
  if (!week) return 0;
  return week.marks.filter((m, i) => m && week.cells[i] !== BINGO_FREE).length;
}
export function bingoTotal(week) {
  if (!week) return 0;
  return week.cells.filter((c) => c !== BINGO_FREE).length;
}

export function defaultBingoDoc() {
  return { size: 5, useDefault: true, custom: [], week: null, history: {} };
}

// 把任意读入的数据收敛成合法 doc（与试作版 normalizeBingo 同口径）
export function normalizeBingoDoc(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const size = BINGO_SIZES.includes(d.size) ? d.size : 5;
  const custom = (Array.isArray(d.custom) ? d.custom : [])
    .filter((s) => typeof s === 'string' && s.trim())
    .map((s) => s.trim().slice(0, 40))
    .slice(0, 100);
  let week = null;
  if (d.week && typeof d.week.key === 'string' && BINGO_SIZES.includes(d.week.size) && Array.isArray(d.week.cells)) {
    const n = d.week.size * d.week.size;
    const cells = d.week.cells.slice(0, n).map((c) => (typeof c === 'string' ? c.slice(0, 40) : ''));
    if (cells.length === n) {
      const marks = Array.from({ length: n }, (_, i) => (Array.isArray(d.week.marks) && d.week.marks[i] ? 1 : 0));
      week = {
        key: d.week.key.slice(0, 10),
        size: d.week.size,
        cells,
        marks,
        salt: Number.isFinite(d.week.salt) ? d.week.salt | 0 : 0,
      };
    }
  }
  const history = {};
  if (d.history && typeof d.history === 'object') {
    Object.keys(d.history).sort().slice(-120).forEach((k) => {
      const h = d.history[k];
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && h && typeof h === 'object') {
        history[k] = {
          size: BINGO_SIZES.includes(h.size) ? h.size : 5,
          filled: Math.max(0, h.filled | 0),
          lines: Math.max(0, h.lines | 0),
        };
      }
    });
  }
  return { size, useDefault: d.useDefault !== false, custom, week, history };
}

// 确保 doc.week 是本周的盘面：换周时把旧周归档进 history 再建新盘。
// 返回 true 表示盘面发生了变化（调用方需存盘）。
export function ensureBingoWeek(doc, lang, todayStr) {
  const key = bingoWeekKeyAt(todayStr);
  if (doc.week && doc.week.key === key) return false;
  if (doc.week) {
    doc.history[doc.week.key] = {
      size: doc.week.size,
      filled: bingoFilled(doc.week),
      lines: countBingoLines(doc.week.size, doc.week.marks),
    };
    // history 只留最近 120 周
    Object.keys(doc.history).sort().slice(0, -120).forEach((k) => delete doc.history[k]);
  }
  const cells = buildBingoCells(bingoPromptPool(doc, lang), key, doc.size, 0);
  doc.week = { key, size: doc.size, cells, marks: cells.map((c) => (c === BINGO_FREE ? 1 : 0)), salt: 0 };
  return true;
}

// 换一盘（洗牌）：salt+1 重建本周格子，打勾清零（FREE 仍预勾）。返回新 week。
export function reshuffleBingoWeek(doc, lang, todayStr) {
  ensureBingoWeek(doc, lang, todayStr);
  const salt = (doc.week.salt || 0) + 1;
  const cells = buildBingoCells(bingoPromptPool(doc, lang), doc.week.key, doc.week.size, salt);
  doc.week = { key: doc.week.key, size: doc.week.size, cells, marks: cells.map((c) => (c === BINGO_FREE ? 1 : 0)), salt };
  return doc.week;
}

// ---------------------------------------------------------------------------
// 每日抽签（模型对齐试作版 features/today/today-state.js 的 omikuji）
// 与试作版的区别：试作版是「点抽时随机一次、存进日志保证当天不变」；
// 合并版改为纯日期种子确定性——种子只有 PT 日期，任何时候算结果都一样，
// 日志只作展示与留存（即使清掉日志，重算结果也不变）。
// ---------------------------------------------------------------------------
export const FORTUNES = [
  { name: { zh: '大吉', ja: '大吉', en: 'Great blessing' }, w: 16 },
  { name: { zh: '中吉', ja: '中吉', en: 'Good blessing' }, w: 24 },
  { name: { zh: '小吉', ja: '小吉', en: 'Small blessing' }, w: 26 },
  { name: { zh: '吉', ja: '吉', en: 'Blessing' }, w: 22 },
  { name: { zh: '末吉', ja: '末吉', en: 'Future blessing' }, w: 12 },
];
export const LUCKY_REALMS = [
  { zh: '晨岛', ja: '孤島', en: 'Isle of Dawn' },
  { zh: '云野', ja: '草原', en: 'Daylight Prairie' },
  { zh: '雨林', ja: '雨林', en: 'Hidden Forest' },
  { zh: '霞谷', ja: '峡谷', en: 'Valley of Triumph' },
  { zh: '墓土', ja: '捨てられた地', en: 'Golden Wasteland' },
  { zh: '禁阁', ja: '書庫', en: 'Vault of Knowledge' },
  { zh: '遇境', ja: 'ホーム', en: 'Home' },
  { zh: '季节区域', ja: '季節のエリア', en: 'The season area' },
];
export const LUCKY_COLORS = [
  { name: { zh: '樱花粉', ja: '桜色', en: 'Cherry pink' }, hex: '#F4A7B9' },
  { name: { zh: '天蓝色', ja: '空色', en: 'Sky blue' }, hex: '#8EC5F0' },
  { name: { zh: '嫩绿色', ja: '若草色', en: 'Fresh green' }, hex: '#A6D66F' },
  { name: { zh: '金色', ja: '金色', en: 'Gold' }, hex: '#E8BE4F' },
  { name: { zh: '藤紫色', ja: '藤色', en: 'Wisteria' }, hex: '#B9A3E3' },
  { name: { zh: '晚霞橙', ja: '夕焼け色', en: 'Sunset orange' }, hex: '#F59E6B' },
  { name: { zh: '珍珠白', ja: '真珠色', en: 'Pearl' }, hex: '#E9E4DA' },
  { name: { zh: '夜空蓝', ja: '夜空色', en: 'Night blue' }, hex: '#4B5A9A' },
];
// lucky 动作：自带的小名单（名字三语），不依赖站内 emote 数据
export const LUCKY_EMOTES = [
  { zh: '挥手', ja: '手を振る', en: 'Wave' },
  { zh: '鞠躬', ja: 'お辞儀', en: 'Bow' },
  { zh: '大笑', ja: '笑う', en: 'Laugh' },
  { zh: '跳舞', ja: 'ダンス', en: 'Dance' },
  { zh: '回旋', ja: 'くるくる回る', en: 'Spin' },
  { zh: '鼓掌', ja: '拍手', en: 'Clap' },
  { zh: '拥抱', ja: 'ハグ', en: 'Hug' },
  { zh: '指向', ja: '指さす', en: 'Point' },
  { zh: '坐下', ja: '座る', en: 'Sit' },
  { zh: '漂浮', ja: '浮く', en: 'Float' },
  { zh: '闪耀', ja: 'きらきら', en: 'Sparkle' },
  { zh: '敬礼', ja: '敬礼', en: 'Salute' },
];
export const FORTUNE_MESSAGES = [
  { zh: '向不认识的光之子伸出手吧', ja: '知らない星の子に、手を差しのべてみて', en: 'Reach out a hand to a stranger today.' },
  { zh: '绕个远路，会有好风景在等着', ja: '寄り道した先に、すてきな景色が待っています', en: 'A detour will lead to a lovely view.' },
  { zh: '在长椅上歇一会儿，也许会有好相遇', ja: 'ベンチでひと休み。いい出会いがあるかも', en: 'Rest on a bench — a nice meeting may follow.' },
  { zh: '今天适合拍照，抬头看看天吧', ja: '今日は写真日和。空を見上げてみましょう', en: 'A great day for photos. Look up at the sky.' },
  { zh: '给许久不见的朋友送颗心，会有好运', ja: '久しぶりのフレンドにハートを贈ると吉', en: 'Send a heart to a friend you haven’t seen in a while.' },
  { zh: '换套新穿搭，心情也跟着焕然一新', ja: '新しいコーデで出かけると、気分も新しく', en: 'A new outfit brings a fresh mood.' },
  { zh: '慢慢飞，才能发现更多', ja: 'ゆっくり飛ぶほど、見つかるものがあります', en: 'Fly slowly and you’ll find more.' },
  { zh: '弹一首曲子，就会有人聚过来', ja: '楽器をひとつ奏でると、誰かが集まってきます', en: 'Play a song and someone will gather around.' },
  { zh: '小小的蜡烛攒起来，也是大大的光', ja: '小さなキャンドルも、積もれば大きな灯りに', en: 'Little candles add up to a great light.' },
  { zh: '牵着手飞，哪里都能去', ja: '手をつないで飛べば、どこまでも行けそう', en: 'Holding hands, you can fly anywhere.' },
  { zh: '说一声谢谢，光就会变多', ja: '「ありがとう」を伝えると、光が増えます', en: 'Say “thank you” and the light grows.' },
  { zh: '去平时不去的区域，会有好消息', ja: 'いつもと違うエリアで、いい知らせが', en: 'Good news awaits in a different area.' },
];

// 某 PT 日的抽签结果（纯函数，确定性）：{ f, realm, color, emote, msg } 均为池下标
export function drawOmikujiForDate(dateStr) {
  const rand = seededRandom(`omikuji:${dateStr}`);
  const total = FORTUNES.reduce((s, f) => s + f.w, 0);
  let r = rand() * total;
  let f = 0;
  for (; f < FORTUNES.length - 1; f += 1) { r -= FORTUNES[f].w; if (r < 0) break; }
  return {
    f,
    realm: Math.floor(rand() * LUCKY_REALMS.length),
    color: Math.floor(rand() * LUCKY_COLORS.length),
    emote: Math.floor(rand() * LUCKY_EMOTES.length),
    msg: Math.floor(rand() * FORTUNE_MESSAGES.length),
  };
}
