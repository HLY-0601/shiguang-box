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

/* ── 国服落石 ──
   规则参考 YingLing3/skyshard_calendar（国服碎片日历，2025-08 版）：
   按北京时间的星期排：周一/周四无；周二/周三黑石（普通烛火 200）；
   周五/周六/周日红石（升华烛）；前半月（1-15 日）周三/周五再无，
   后半月（16 日起）周二/周六再无。地点按 (日期+2)%5 取当周列表。
   场次为北京时间墙钟，每场约 52 分钟（出现 :08 → 结束整点）。 */
const CN_WEEK = {
  // weekday: 0=周日 … 6=周六；times: [[开始h,m],[结束h,m]] ×3；places: 5 地点 [名, 奖励]
  2: { isRed: false, times: [[[9, 8], [10, 0]], [[14, 8], [15, 0]], [[19, 8], [20, 0]]],
       places: [['蝴蝶平原', 200], ['荧光森林', 200], ['滑冰场', 200], ['边陲荒漠', 200], ['星光沙漠', 200]] },
  3: { isRed: false, times: [[[9, 8], [10, 0]], [[15, 8], [16, 0]], [[19, 8], [20, 0]]],
       places: [['云中仙乡', 200], ['密林遗迹', 200], ['滑冰场', 200], ['远古战场', 200], ['星光沙漠', 200]] },
  5: { isRed: true, times: [[[11, 8], [12, 0]], [[17, 8], [18, 0]], [[23, 8], [24, 0]]],
       places: [['云顶浮岛', 2.5], ['大树屋', 3.5], ['圆梦村', 2.5], ['黑水港湾', 2.5], ['水母港湾', 3.5]] },
  6: { isRed: true, times: [[[10, 8], [11, 0]], [[14, 8], [15, 0]], [[22, 8], [23, 0]]],
       places: [['幽光山洞', 2], ['神殿后花园', 2.5], ['圆梦村', 2.5], ['巨兽荒原', 2], ['水母港湾', 3.5]] },
  0: { isRed: true, times: [[[7, 8], [8, 0]], [[13, 8], [14, 0]], [[19, 8], [20, 0]]],
       places: [['圣岛', 3.5], ['秘密花园', 3.5], ['雪隐峰', 3.5], ['遗忘方舟', 3.5], ['水母港湾', 3.5]] },
};
const CN_REALMS = ['云野', '雨林', '霞谷', '暮土', '禁阁'];

function cnParts(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short',
  }).formatToParts(date);
  const p = {};
  for (const x of parts) p[x.type] = x.value;
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { year: +p.year, month: +p.month, day: +p.day, weekday };
}

/** 国服某一天的落石（按北京时间日期算） */
export function getCnShardInfo(date = new Date()) {
  const p = cnParts(date);
  const cfg = CN_WEEK[p.weekday];
  let hasShard = !!cfg;
  if (p.day <= 15 && (p.weekday === 3 || p.weekday === 5)) hasShard = false;
  if (p.day >= 16 && (p.weekday === 2 || p.weekday === 6)) hasShard = false;
  const idx = (p.day + 2) % 5;
  const at = ([h, m]) => new Date(Date.UTC(p.year, p.month - 1, p.day, h - 8, m));
  return {
    cnDate: `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`,
    weekday: p.weekday === 0 ? 7 : p.weekday,
    isRed: cfg ? cfg.isRed : false,
    hasShard,
    realmZh: CN_REALMS[idx],
    mapZh: cfg ? cfg.places[idx][0] : '',
    reward: cfg ? cfg.places[idx][1] : null,
    occurrences: hasShard ? cfg.times.map(([s, e]) => ({ start: at(s), land: at(s), end: at(e) })) : [],
  };
}

export function getCnShardDays(start = new Date(), n = 21) {
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(getCnShardInfo(new Date(start.getTime() + i * 24 * 3600 * 1000)));
  return out.filter((x, idx) => x.cnDate !== out[idx - 1]?.cnDate || idx === 0);
}

export function findNextCnShard(from = new Date(), only = undefined) {
  for (let i = 0; i < 30; i += 1) {
    const info = getCnShardInfo(new Date(from.getTime() + i * 24 * 3600 * 1000));
    if (info.hasShard && (!only || (only === 'red') === info.isRed)) {
      const live = info.occurrences.find(o => from < o.end);
      if (live) return { info, next: live };
    }
  }
  return null;
}
