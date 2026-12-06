/* ================================================================
   schedule.js — 限时事件排期（对齐 Sky Clock）
   时点全部按 UTC 计算，取自 https://sky-clock.netlify.app 的事件表：
     geyser    偶数小时 :05
     grandma   偶数小时 :35
     turtle    偶数小时 :50
     skater    奇数小时 :00，仅周五/周六/周日（UTC）
     sunset    每小时 :40
     aurora    偶数小时 :10
     fireworks 周一每 4 小时一轮，落在奇数小时整点
   周期都是 60 分钟的整数倍，因此可以用 epoch 对齐直接推下一次。
   ================================================================ */

export const EVENT_SCHEDULE = [
  { k: 'geyser',    n: '污染间歇泉',  en: 'Geyser',          p: 120, phase: 5,  note: '偶数小时 :05 · 约 15 分钟' },
  { k: 'grandma',   n: '奶奶的晚餐',  en: 'Grandma',         p: 120, phase: 35, note: '偶数小时 :35 · 约 15 分钟' },
  { k: 'turtle',    n: '圣岛龟',      en: 'Turtle',          p: 120, phase: 50, note: '偶数小时 :50 · 约 15 分钟' },
  { k: 'skater',    n: '梦想滑冰场',  en: 'Dreams Skater',   p: 120, phase: 60, note: '周五~周日 · 奇数小时整点', days: [5, 6, 7] },
  { k: 'sunset',    n: '巢穴日落',    en: 'Nest Sunset',     p: 60,  phase: 40, note: '每小时 :40' },
  { k: 'aurora',    n: '极光音乐会',  en: 'Aurora Concert',  p: 120, phase: 10, note: '偶数小时 :10' },
  { k: 'fireworks', n: '烟花节烟花',  en: 'Fireworks',       p: 240, phase: 60, note: '周一 · 每 4 小时一次', days: [1] },
];

/* 周任务：每周固定星期几的 00:00 UTC */
export const WEEKLY_EVENTS = [
  { k: 'shop', n: '商店轮换', en: 'Store Rotation', isoDay: 1, note: '每周一 00:00 UTC' },
];

/* UTC 星期（周一=1 … 周日=7） */
export function isoWeekday(ms) {
  const d = new Date(ms).getUTCDay();
  return d === 0 ? 7 : d;
}

/* 下一次发生的时间戳 */
export function nextOccurrence(e, now = Date.now()) {
  const P = e.p * 60000;
  let t = Math.floor(now / P) * P + e.phase * 60000;
  while (t <= now) t += P;
  if (e.days) {
    for (let i = 0; i < 400 && !e.days.includes(isoWeekday(t)); i++) t += P;
  }
  return t;
}

export function nextWeekly(w, now = Date.now()) {
  const day = 86400000;
  const d = new Date(now);
  const base = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  let t = base + ((w.isoDay - isoWeekday(base) + 7) % 7) * day;
  if (t <= now) t += 7 * day;
  return t;
}

/* 今天会不会有这一场（滑冰场这类只在特定星期出现） */
export function happensToday(e, now = Date.now()) {
  if (!e.days) return true;
  return e.days.includes(isoWeekday(now));
}