// creations-data.js — 創作物管理（创作物管理）预设数据与纯函数
// 自包含模块：不依赖站点内部文件。日期全部用 'YYYY-MM-DD' 字符串 + 整数天数运算，
// 不受时区/夏令时影响（civil-from-days 算法）。

// ---------- 预设：区域 ----------
export const AREAS = [
  { id: 'home',      zh: '遇境',   ja: 'ホーム',           en: 'Home' },
  { id: 'aviary',    zh: '云巢',   ja: '花鳥郷',           en: 'Aviary Village' },
  { id: 'isle',      zh: '晨岛',   ja: '孤島',             en: 'Isle of Dawn' },
  { id: 'prairie',   zh: '云野',   ja: '草原',             en: 'Daylight Prairie' },
  { id: 'forest',    zh: '雨林',   ja: '雨林',             en: 'Hidden Forest' },
  { id: 'valley',    zh: '霞谷',   ja: '峡谷',             en: 'Valley of Triumph' },
  { id: 'wasteland', zh: '墓土',   ja: '捨てられた地',     en: 'Golden Wasteland' },
  { id: 'vault',     zh: '禁阁',   ja: '書庫',             en: 'Vault of Knowledge' },
];

// ---------- 预设：类型（含默认存续天数） ----------
export const TYPES = [
  { id: 'shared-space',  zh: '共享空间',   ja: 'シェアスペース',       en: 'Shared Space',     defaultDays: 14 },
  { id: 'shared-memory', zh: '共享记忆',   ja: 'シェアメモリー',       en: 'Shared Memory',    defaultDays: 7 },
  { id: 'nest-decor',    zh: '小屋布置',   ja: '巣づくり',             en: 'Nest Decor',       defaultDays: 90 },
  { id: 'workshop',      zh: '巢作工房',   ja: '巣づくり工房',         en: 'Nesting Workshop', defaultDays: 30 },
  { id: 'message-candle', zh: '留言蜡烛',  ja: 'メッセージキャンドル', en: 'Message Candle',   defaultDays: 3 },
  { id: 'message-boat',  zh: '留言小船',   ja: 'メッセージボート',     en: 'Message Boat',     defaultDays: 3 },
  { id: 'other',         zh: '其他',       ja: 'その他',               en: 'Other',            defaultDays: 14 },
];

// ---------- 预设：存续天数选项 ----------
export const DURATION_OPTIONS = [1, 3, 7, 14, 30, 60, 90, 180];

// ---------- 状态 ----------
export const STATUS_ORDER = ['expired', 'expiring', 'active', 'onhold'];
export const EXPIRING_WITHIN_DAYS = 3;

// ---------- 日期纯函数（YYYY-MM-DD，整数天数运算） ----------
// days-from-civil / civil-from-days (Howard Hinnant)，与时区无关。
export function daysFromCivil(y, m, d) {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400; // [0, 399]
  const mp = (m + 9) % 12; // [0,11]
  const doy = Math.floor((153 * mp + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468; // days since 1970-01-01
}

export function civilFromDays(z) {
  const zz = z + 719468;
  const era = Math.floor(zz / 146097);
  const doe = zz - era * 146097; // [0, 146096]
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { y: m <= 2 ? y + 1 : y, m, d };
}

export function parseDateStr(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ''));
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

export function formatDateStr(y, m, d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${y}-${p(m)}-${p(d)}`;
}

export function isValidDateStr(str) {
  const p = parseDateStr(str);
  if (!p) return false;
  const back = civilFromDays(daysFromCivil(p.y, p.m, p.d));
  return back.y === p.y && back.m === p.m && back.d === p.d;
}

export function addDays(dateStr, n) {
  const p = parseDateStr(dateStr);
  if (!p) return null;
  const c = civilFromDays(daysFromCivil(p.y, p.m, p.d) + n);
  return formatDateStr(c.y, c.m, c.d);
}

// b - a，单位天（正数表示 b 在 a 之后）
export function diffDays(a, b) {
  const pa = parseDateStr(a);
  const pb = parseDateStr(b);
  if (!pa || !pb) return NaN;
  return daysFromCivil(pb.y, pb.m, pb.d) - daysFromCivil(pa.y, pa.m, pa.d);
}

export function todayStr(now = new Date()) {
  return formatDateStr(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

// ---------- 到期与状态 ----------
// 约定：放置日为第 0 天，到期日 = 放置日 + 存续天数。
// 到期日当天 daysLeft = 0，状态为 expiring；到期日次日起 expired。
export function computeExpiry(placedDate, durationDays) {
  const n = Number(durationDays);
  if (!isValidDateStr(placedDate) || !Number.isFinite(n)) return null;
  return addDays(placedDate, n);
}

// entry: { placedDate, durationDays, onHold }
// 返回 { expiry, daysLeft, status }；status ∈ active | expiring | expired | onhold
export function computeStatus(entry, today) {
  const expiry = computeExpiry(entry.placedDate, entry.durationDays);
  if (entry.onHold) return { expiry, daysLeft: expiry ? diffDays(today, expiry) : NaN, status: 'onhold' };
  if (!expiry) return { expiry: null, daysLeft: NaN, status: 'active' };
  const daysLeft = diffDays(today, expiry);
  const status = daysLeft < 0 ? 'expired' : daysLeft <= EXPIRING_WITHIN_DAYS ? 'expiring' : 'active';
  return { expiry, daysLeft, status };
}

// 按状态分组（组内按到期日升序）
export function groupEntries(entries, today) {
  const groups = { expired: [], expiring: [], active: [], onhold: [] };
  for (const e of entries) {
    const s = computeStatus(e, today);
    groups[s.status].push({ entry: e, ...s });
  }
  for (const k of STATUS_ORDER) {
    groups[k].sort((a, b) => String(a.expiry || '').localeCompare(String(b.expiry || '')));
  }
  return groups;
}

// 下一次消灭：未保留、尚未过期（含今天到期）中最近的到期日及其件数
export function nextExpiry(entries, today) {
  let best = null;
  for (const e of entries) {
    if (e.onHold) continue;
    const s = computeStatus(e, today);
    if (!s.expiry || s.daysLeft < 0) continue;
    if (!best || s.expiry < best.date) best = { date: s.expiry, daysLeft: s.daysLeft, count: 1 };
    else if (s.expiry === best.date) best.count += 1;
  }
  return best;
}

// 某月内每天的到期件数（未保留的条目）：{ 'YYYY-MM-DD': count }
export function expiryCountsByDay(entries) {
  const map = {};
  for (const e of entries) {
    if (e.onHold) continue;
    const ex = computeExpiry(e.placedDate, e.durationDays);
    if (ex) map[ex] = (map[ex] || 0) + 1;
  }
  return map;
}

export function areaName(id, lang = 'zh') {
  const a = AREAS.find((x) => x.id === id);
  return a ? a[lang] || a.zh : id || '';
}

export function typeName(id, lang = 'zh') {
  const t = TYPES.find((x) => x.id === id);
  return t ? t[lang] || t.zh : id || '';
}

export function typeDefaultDays(id) {
  const t = TYPES.find((x) => x.id === id);
  return t ? t.defaultDays : 14;
}
