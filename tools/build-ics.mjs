/* ================================================================
   build-ics.mjs — 生成日历订阅 .ics（RFC 5545）
   用法（在仓库根目录）：node tools/build-ics.mjs
   输入（站内既有数据，不新增数据源）：
     assets/data/sky-data.json      季节 + 复刻先祖
     assets/data/event-shops.json   年度活动实例
     features/shards/shard-module.js 落石算法（缺失时跳过落石 feed 并警告）
   输出（calendar/ 目录，GitHub Pages 直接托管，URL 即订阅地址）：
     seasons.ics / events.ics / traveling.ics / shards.ics / all.ics
   窗口：季节/活动/复刻只收录「结束日 ≥ 今天(PT) − 7 天」的条目；
         落石生成未来 90 天（每场一个定时事件，UTC 时间）。
   数据 JSON 更新后重跑本脚本即可刷新订阅内容（UID 稳定，不会重复建日程）。
   ================================================================ */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'calendar');
const UID_DOMAIN = 'shiguang-box.github.io';
const GRACE_DAYS = 7;
const SHARD_DAYS = 90;

/* ---------- 小工具 ---------- */
const pad = (n) => String(n).padStart(2, '0');

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * 86400000).toISOString().slice(0, 10);
}

function todayPT() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
}

function dtstamp() {
  return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function fmtUTC(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function escText(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function foldLine(line) {
  // RFC 5545: 每行 ≤ 75 octet，UTF-8 安全折行
  const buf = Buffer.from(line, 'utf8');
  if (buf.length <= 75) return line;
  const parts = [];
  let start = 0, limit = 75;
  while (start < buf.length) {
    let end = Math.min(start + limit, buf.length);
    while (end > start && end < buf.length && (buf[end] & 0xc0) === 0x80) end -= 1;
    parts.push(buf.subarray(start, end).toString('utf8'));
    start = end; limit = 74; // 续行以空格开头，占 1 octet
  }
  return parts.join('\r\n ');
}

function slug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'x';
}

/* ---------- 事件构造 ---------- */
function allDayEvent({ uid, name, start, end, desc, alarm }) {
  const lines = [
    'BEGIN:VEVENT',
    `UID:${uid}@${UID_DOMAIN}`,
    `DTSTAMP:${dtstamp()}`,
    `DTSTART;VALUE=DATE:${start.replace(/-/g, '')}`,
    `DTEND;VALUE=DATE:${addDays(end, 1).replace(/-/g, '')}`, // DATE 的 DTEND 为不含式
    `SUMMARY:${escText(name)}`,
  ];
  if (desc) lines.push(`DESCRIPTION:${escText(desc)}`);
  if (alarm) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${alarm}`, `DESCRIPTION:${escText(name)}`, 'END:VALARM');
  lines.push('END:VEVENT');
  return lines;
}

function timedEvent({ uid, name, start, end, desc, alarm }) {
  const lines = [
    'BEGIN:VEVENT',
    `UID:${uid}@${UID_DOMAIN}`,
    `DTSTAMP:${dtstamp()}`,
    `DTSTART:${fmtUTC(start)}`,
    `DTEND:${fmtUTC(end)}`,
    `SUMMARY:${escText(name)}`,
  ];
  if (desc) lines.push(`DESCRIPTION:${escText(desc)}`);
  if (alarm) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${alarm}`, `DESCRIPTION:${escText(name)}`, 'END:VALARM');
  lines.push('END:VEVENT');
  return lines;
}

function calendar(name, eventLines) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//shiguang-box//${name}//CN`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escText(name)}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
    'X-PUBLISHED-TTL:PT6H',
    ...eventLines.flat(),
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/* ---------- 主流程 ---------- */
const cutoff = addDays(todayPT(), -GRACE_DAYS);
const sky = JSON.parse(readFileSync(join(ROOT, 'assets/data/sky-data.json'), 'utf8'));
const shops = JSON.parse(readFileSync(join(ROOT, 'assets/data/event-shops.json'), 'utf8'));

const seasonEvts = [];
for (const s of sky.seasons || []) {
  if (!s.d || !s.e || s.e < cutoff) continue;
  seasonEvts.push(allDayEvent({
    uid: `season-${slug(s.sn || s.n)}-${s.d}`,
    name: `🌟 ${s.n}`,
    start: s.d, end: s.e,
    desc: `光·遇季节：${s.n}（${s.d} → ${s.e}，Sky 时间）`,
    alarm: '-P1D',
  }));
}

const parentName = {};
for (const ev of shops.events || []) parentName[ev.g] = ev.n;
const eventEvts = [];
for (const inst of shops.instances || []) {
  if (!inst.d || !inst.end || inst.end < cutoff) continue;
  const name = inst.n || parentName[inst.e];
  if (!name) continue;
  eventEvts.push(allDayEvent({
    uid: `event-${inst.g}`,
    name: `🎉 ${name}`,
    start: inst.d, end: inst.end,
    desc: `光·遇活动：${name}（${inst.d} → ${inst.end}，Sky 时间）`,
    alarm: '-P1D',
  }));
}

const visitDays = (sky.meta && sky.meta.visitDays) || 4;
const gapDays = (sky.meta && sky.meta.gapDays) || 14;
/* 游戏口径：周四 00:00 PT 来、隔周周一 00:00 PT 走。
   日历的 DTEND 是不含式，所以「最后可玩日」= 开始日 + visitDays - 1，
   DTEND 自动落到离场那一刻（周一 00:00）。 */
const tsEvts = [];
for (const t of sky.traveling || []) {
  if (!t.d) continue;
  const lastDay = addDays(t.d, visitDays - 1);
  const depart = addDays(t.d, visitDays);
  if (lastDay < cutoff) continue;
  tsEvts.push(allDayEvent({
    uid: `ts-${t.g}-${t.d}`,
    name: `🧳 复刻先祖：${t.n}`,
    start: t.d, end: lastDay,
    desc: `旅行先祖 ${t.n} 到访：${t.d} 到 → ${depart} 00:00 走（Sky 时间）`,
    alarm: '-PT12H',
  }));
}

/* 数据里最后一次到访之后，按 14 天周期推算未来 6 次的日期窗口
   （与站内 js/sky-data.js 的 nextTravelingStart 同一口径；
   先祖是谁要等官方公布，日程里明确标注「推算」） */
const tsList = sky.traveling || [];
if (tsList.length) {
  const last = tsList[tsList.length - 1];
  let next = addDays(last.d, gapDays);
  const today = todayPT();
  while (next < today) next = addDays(next, gapDays);
  for (let i = 0; i < 6; i++) {
    const lastDay = addDays(next, visitDays - 1);
    const depart = addDays(next, visitDays);
    tsEvts.push(allDayEvent({
      uid: `ts-projected-${next}`,
      name: '🧳 复刻先祖到访（推算）',
      start: next, end: lastDay,
      desc: `按 ${gapDays} 天周期推算的到访窗口：${next} 到 → ${depart} 00:00 走（Sky 时间），具体先祖以官方公布为准`,
      alarm: '-PT12H',
    }));
    next = addDays(next, gapDays);
  }
}

/* 落石：依赖落石模块（features/shards/），缺失则跳过 */
const shardEvts = [];
const shardModulePath = join(ROOT, 'features/shards/shard-module.js');
if (existsSync(shardModulePath)) {
  const { getShardInfo } = await import(shardModulePath);
  const now = new Date();
  for (let i = 0; i < SHARD_DAYS; i++) {
    const day = new Date(now.getTime() + i * 86400000);
    const info = getShardInfo(day);
    if (!info.hasShard) continue;
    info.occurrences.forEach((occ, idx) => {
      const kind = info.isRed ? '🔴 红石' : '⚫ 黑石';
      const bj = (d) => d.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
      shardEvts.push(timedEvent({
        uid: `shard-${info.laDate}-${idx}`,
        name: `${kind} · ${info.realmZh} ${info.mapZh}`,
        start: occ.start, end: occ.end,
        desc: `落地 ${bj(occ.land)}（北京时间）${info.isRed ? `，奖励 ${info.rewardAC} 根升华烛` : ''}。出现 ${bj(occ.start)} → 结束 ${bj(occ.end)}（北京时间）`,
        alarm: '-PT30M',
      }));
    });
  }
} else {
  console.warn('⚠ 未找到 features/shards/shard-module.js，跳过 shards.ics（先集成落石包再重跑）');
}

mkdirSync(OUT_DIR, { recursive: true });
const feeds = {
  'seasons.ics': ['光遇 · 季节', seasonEvts],
  'events.ics': ['光遇 · 活动', eventEvts],
  'traveling.ics': ['光遇 · 复刻先祖', tsEvts],
  'shards.ics': ['光遇 · 落石', shardEvts],
  'all.ics': ['光遇 · 全部', [...seasonEvts, ...eventEvts, ...tsEvts, ...shardEvts]],
};
for (const [file, [name, evts]] of Object.entries(feeds)) {
  writeFileSync(join(OUT_DIR, file), calendar(name, evts), 'utf8');
  console.log(`${file}: ${evts.length} 个事件`);
}
console.log(`窗口：${cutoff} 起（PT 今天 ${todayPT()}，落石未来 ${SHARD_DAYS} 天）`);