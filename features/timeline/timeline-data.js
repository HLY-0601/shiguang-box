/* ================================================================
   timeline-data.js — 时间线数据层
   把站内既有的两份数据快照合并成一条统一时间线：
   - assets/data/sky-data.json（经 js/sky-data.js 读取）：
     季节 31 条（2019~）、复刻先祖 179 次（2020~）
   - assets/data/event-shops.json：年度活动实例 96 条
   全部为本站已在用的 SkyGame-Data (MIT) 整理数据，不新增数据源；
   两份 JSON 重新生成后本页自动跟随，无需改代码。
   日期均为 Sky 时间（America/Los_Angeles）的 YYYY-MM-DD，
   状态判定沿用 js/sky-data.js 的 phaseOf。
   ================================================================ */
import { loadSkyData, todaySky, addDays, daysBetween, phaseOf, TRAVELING_VISIT_DAYS } from '../../js/sky-data.js';

const EVENT_SHOPS_URL = 'assets/data/event-shops.json';

let shopsCache = null;
async function loadEventShops() {
  if (shopsCache) return shopsCache;
  try {
    const res = await fetch(EVENT_SHOPS_URL, { cache: 'no-cache' });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || !Array.isArray(json.instances)) return null;
    shopsCache = json;
    return json;
  } catch (e) {
    return null;
  }
}

/**
 * @returns {Promise<{entries: Array, counts: object, today: string}|null>}
 * entry: { type: 'season'|'event'|'ts', name, sub, start, end, phase }
 */
export async function loadTimeline() {
  const [sky, shops] = await Promise.all([loadSkyData(), loadEventShops()]);
  if (!sky && !shops) return null;
  const today = todaySky();
  const entries = [];

  if (sky) {
    const visitDays = (sky.meta && sky.meta.visitDays) || TRAVELING_VISIT_DAYS;
    for (const s of sky.seasons || []) {
      if (!s.d) continue;
      entries.push({
        type: 'season', name: s.n, sub: s.sn || '',
        start: s.d, end: s.e || s.d,
      });
    }
    for (const t of sky.traveling || []) {
      if (!t.d) continue;
      // 游戏内口径：周四 00:00 PT 来、隔周周一 00:00 PT 走。
      // end 记「离场那天的日期」（开始日 + 4 天），不是最后一个可玩日。
      entries.push({
        type: 'ts', name: t.n, sub: '',
        start: t.d, end: addDays(t.d, visitDays), depart: true,
      });
    }
  }

  if (shops) {
    const parentName = {};
    for (const ev of shops.events || []) parentName[ev.g] = ev.n;
    for (const inst of shops.instances || []) {
      if (!inst.d) continue;
      const parent = parentName[inst.e];
      // 实例自带名多为 null（96 条中 90 条），真名在父活动上
      const name = inst.n || parent;
      if (!name) continue;
      entries.push({
        type: 'event', name,
        sub: inst.n && parent && parent !== inst.n ? parent : '',
        start: inst.d, end: inst.end || inst.d,
      });
    }
  }

  for (const e of entries) {
    if (e.depart) {
      // 离场日当天 00:00 PT 就已经走了，所以用「< end」而不是「<= end」
      e.phase = today < e.start ? 'upcoming' : (today < e.end ? 'active' : 'past');
      e.days = daysBetween(e.start, e.end);
    } else {
      e.phase = phaseOf(e.start, e.end, today);
      e.days = daysBetween(e.start, e.end) + 1;
    }
    e.rel = e.phase === 'active' ? daysBetween(today, e.end)
      : e.phase === 'upcoming' ? daysBetween(today, e.start)
        : daysBetween(e.end, today);
  }
  entries.sort((a, b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : (a.end < b.end ? 1 : -1)));

  const counts = { season: 0, event: 0, ts: 0, total: entries.length };
  for (const e of entries) counts[e.type] += 1;
  return { entries, counts, today };
}