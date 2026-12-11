/* ================================================================
   shard-module.js — 落石（碎片喷发）预测

   算法移植自 PlutoyDev/sky-shards（ShardPredictionRule.md + src/data/shard.ts）：
   https://github.com/PlutoyDev/sky-shards
   原作者说明「代码随便用，注明出处即可」；信息图不在授权范围，这里不含任何图片。

   这是社区总结的预测规则，不是官方数据，偶尔会偏；日期口径与站内其他工具一致，
   一律按 America/Los_Angeles（光遇时间）的「日」来判断。

   ── 夏令时 ──
   原实现里 laMidnightUTC 写死 +8 小时，夏令时（PDT，UTC-7）期间会整体偏一小时。
   这里改为「洛杉矶墙钟时间 → UTC 时间戳」反解，用 Intl 逐次逼近，自动跟着 DST 走。
   ================================================================ */

const LA = 'America/Los_Angeles';
const REALMS = ['prairie', 'forest', 'valley', 'wasteland', 'vault'];
export const REALM_ZH = { prairie: '云野', forest: '雨林', valley: '霞谷', wasteland: '暮土', vault: '禁阁' };

export const MAP_ZH = {
  'prairie.butterfly': '蝴蝶平原', 'prairie.village': '村庄群岛', 'prairie.bird': '鸟巢',
  'prairie.cave': '山洞', 'prairie.island': '圣岛',
  'forest.brook': '林间溪流', 'forest.boneyard': '葬骨之地', 'forest.end': '森林花园',
  'forest.tree': '树屋', 'forest.sunny': '晴空草甸',
  'valley.rink': '溜冰场', 'valley.dreams': '梦想村', 'valley.hermit': '隐士山谷',
  'wasteland.temple': '破庙', 'wasteland.battlefield': '战场', 'wasteland.graveyard': '墓土',
  'wasteland.crab': '螃蟹田', 'wasteland.ark': '遗忘方舟',
  'vault.starlight': '星光沙漠', 'vault.jelly': '水母湾',
};

// 5 组配置：黑石 2 组（3 场），红石 3 组（4 场）
// noShard：这些星期几不落石（1=周一 … 7=周日）
// starts：当天各场开始时间（洛杉矶墙钟）；endMin：开始后多少分钟结束
// 红石规则 2026-12-08 上游更新（sky-shards #92）：持续 4h→3h，场次时刻重排
const SHARD_CONFIGS = [
  { noShard: [6, 7], starts: [[1, 50], [9, 50], [17, 50]], endMin: 240, maps: ['prairie.butterfly', 'forest.brook', 'valley.rink', 'wasteland.temple', 'vault.starlight'] },
  { noShard: [7, 1], starts: [[2, 10], [10, 10], [18, 10]], endMin: 240, maps: ['prairie.village', 'forest.boneyard', 'valley.rink', 'wasteland.battlefield', 'vault.starlight'] },
  { noShard: [1, 2], starts: [[1, 30], [7, 30], [13, 30], [19, 30]], endMin: 180, maps: ['prairie.cave', 'forest.end', 'valley.dreams', 'wasteland.graveyard', 'vault.jelly'], defAC: 2 },
  { noShard: [2, 3], starts: [[2, 20], [8, 20], [14, 20], [19, 20]], endMin: 180, maps: ['prairie.bird', 'forest.tree', 'valley.dreams', 'wasteland.crab', 'vault.jelly'], defAC: 2.5 },
  { noShard: [3, 4], starts: [[3, 30], [9, 30], [15, 30], [19, 30]], endMin: 180, maps: ['prairie.island', 'forest.sunny', 'valley.hermit', 'wasteland.ark', 'vault.jelly'], defAC: 3.5 },
];

// 个别地点的升华烛奖励覆写
const OVERRIDE_AC = { 'forest.end': 2.5, 'valley.dreams': 2.5, 'forest.tree': 3.5, 'vault.jelly': 3.5 };

const LAND_OFFSET_MIN = 8 + 40 / 60; // 碎片落地 = 开始后 8 分 40 秒

/* ── 洛杉矶日期 / 墙钟 ↔ UTC ── */

function laParts(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: LA, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short',
    hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(date);
  const p = {};
  for (const x of parts) p[x.type] = x.value;
  const weekday = p.weekday === 'Sun' ? 7 : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) + 1;
  return { year: +p.year, month: +p.month, day: +p.day, weekday, hour: +p.hour, minute: +p.minute };
}

/** 洛杉矶墙钟时间（YYYY,MM,DD,hh,mm）→ UTC 时间（自动处理夏令时）
    做法：把 PST(-480) / PDT(-420) 两个候选偏移各试一次，看哪个换算回去正好等于目标墙钟。
    （不能拿「墙钟当 UTC」的时间戳去测偏移：那个时间点本身就被格式化成了同一个墙钟，
      偏移永远是 0，迭代会震荡。） */
export function laWallToDate(year, month, day, hour, minute) {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  for (const offset of [-480, -420]) {
    const cand = new Date(wall - offset * 60000);
    const p = laParts(cand);
    if (p.year === year && p.month === month && p.day === day && p.hour === hour && p.minute === minute) return cand;
  }
  return new Date(wall + 480 * 60000); // 兜底：按 PST
}

/* ── 预测 ── */

/**
 * 某一天的落石信息，date 传任意时刻即可（按其洛杉矶日期算）。
 * override 可选：{ isRed, realm(0-4), group(0-4), hasShard, map }，用于预测出错时人工修正。
 */
export function getShardInfo(date = new Date(), override = null) {
  const p = laParts(date);
  const day = p.day;
  const isRed = override?.isRed ?? day % 2 === 1;
  const realmIdx = override?.realm ?? (day - 1) % 5;
  const groupIdx = override?.group ?? (day % 2 === 1 ? ((((day - 1) / 2) % 3) + 2) : (day / 2) % 2);
  const cfg = SHARD_CONFIGS[groupIdx];
  const hasShard = override?.hasShard ?? !cfg.noShard.includes(p.weekday);
  const map = override?.map ?? cfg.maps[realmIdx];
  const rewardAC = isRed ? (OVERRIDE_AC[map] ?? cfg.defAC) : undefined;

  const occurrences = cfg.starts.map(([h, m]) => {
    const start = laWallToDate(p.year, p.month, day, h, m);
    return {
      start,
      land: new Date(start.getTime() + LAND_OFFSET_MIN * 60 * 1000),
      end: new Date(start.getTime() + cfg.endMin * 60 * 1000),
    };
  });

  return {
    laDate: `${p.year}-${String(p.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    laWeekday: p.weekday,
    isRed,
    hasShard,
    realm: REALMS[realmIdx],
    realmZh: REALM_ZH[REALMS[realmIdx]],
    map,
    mapZh: MAP_ZH[map],
    rewardAC,
    occurrences,
  };
}

/** 从某个时刻起，找下一场还没结束的落石（跨天递归）。only: 'red' | 'black' | undefined */
export function findNextShard(from = new Date(), only = undefined) {
  for (let i = 0; i < 30; i += 1) {
    const d = new Date(from.getTime() + i * 24 * 3600 * 1000);
    const info = getShardInfo(d);
    if (info.hasShard && (!only || (only === 'red') === info.isRed)) {
      const last = info.occurrences[info.occurrences.length - 1].end;
      if (from < last) {
        const live = info.occurrences.find(o => from < o.end);
        return { info, next: live };
      }
    }
  }
  return null;
}

/** 连续 n 天（洛杉矶日期）的预测列表，从 start 开始 */
export function getShardDays(start = new Date(), n = 14) {
  const base = laParts(start);
  const out = [];
  for (let i = 0; i < n; i += 1) {
    out.push(getShardInfo(new Date(start.getTime() + i * 24 * 3600 * 1000)));
  }
  // 只保证日期递进正确，用洛杉矶日期字符串去重（夏令时那天 24h 偏移可能重复）
  return out.filter((x, idx) => x.laDate !== out[idx - 1]?.laDate || idx === 0);
}

/** 把时间按指定时区格式化成 HH:mm */
export function fmtHM(date, timeZone) {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(date);
}

export function fmtMMDD(date, timeZone = LA) {
  return new Intl.DateTimeFormat('zh-CN', { timeZone, month: 'numeric', day: 'numeric' }).format(date);
}
