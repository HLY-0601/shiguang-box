/* ================================================================
   timeline-view.js — 时间线（#/timeline）

   2019 年至今的全部季节、年度活动、复刻先祖，一条轴倒序铺开。
   数据来自 timeline-data.js（站内既有两份快照合并，零新增数据源）。

   筛选：全部 / 季节 / 活动 / 复刻先祖 + 名称搜索 + 只看未结束
   分组：按开始年份倒序，年份头 sticky
   状态：进行中 / 即将到来 / 已结束（Sky 时间 PT 判定）
   ================================================================ */
import { escapeHtml } from '../../js/i18n.js';
import { loadTimeline } from './timeline-data.js';

let container = null;
let DATA = null;
let filter = 'all';
let query = '';
let onlyOpen = false;
let runToken = 0;

const TYPE_LABEL = { season: '季节', event: '活动', ts: '复刻' };
const PHASE_LABEL = { active: '进行中', upcoming: '即将到来', past: '已结束' };

const STYLE = `
.tl-wrap { max-width: 760px; margin: 0 auto; padding: 22px 18px 72px; }
.tl-title { font-size: 21px; font-weight: 700; margin: 0 0 4px; }
.tl-sub { font-size: 12.5px; color: var(--hub-text-2); margin: 0 0 16px; line-height: 1.6; }
.tl-sub b { color: var(--hub-text); font-variant-numeric: tabular-nums; }

.tl-seg { display: flex; gap: 4px; padding: 3px; border-radius: 11px; background: var(--hub-accent-bg); margin-bottom: 10px; overflow-x: auto; }
.tl-seg-btn { flex: 1 0 auto; appearance: none; border: 0; background: transparent; color: var(--hub-text-2);
  font: inherit; font-size: 12.5px; padding: 8px 10px; border-radius: 9px; cursor: pointer; white-space: nowrap; }
.tl-seg-btn.is-on { background: var(--hub-card); color: var(--hub-text); font-weight: 600; box-shadow: 0 1px 2px rgba(0,0,0,.06); }
.tl-seg-btn em { font-style: normal; color: var(--hub-text-3); margin-left: 4px; font-variant-numeric: tabular-nums; }

.tl-tools { display: flex; gap: 8px; align-items: center; margin-bottom: 18px; }
.tl-search { flex: 1; position: relative; }
.tl-search input { width: 100%; box-sizing: border-box; font: inherit; font-size: 13px; padding: 9px 12px;
  border-radius: 10px; border: 1px solid var(--hub-sep); background: var(--hub-card); color: var(--hub-text); }
.tl-search input:focus { outline: none; border-color: var(--hub-accent, #4b7bec); }
.tl-toggle { appearance: none; border: 1px solid var(--hub-sep); background: var(--hub-card); color: var(--hub-text-2);
  font: inherit; font-size: 12.5px; padding: 9px 12px; border-radius: 10px; cursor: pointer; white-space: nowrap; }
.tl-toggle.is-on { border-color: var(--hub-accent, #4b7bec); color: var(--hub-text); font-weight: 600; }

.tl-year { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 10px;
  padding: 10px 0 8px; margin: 0; font-size: 13px; font-weight: 800; letter-spacing: .06em;
  color: var(--hub-text); background: var(--hub-bg, var(--hub-card)); backdrop-filter: blur(6px); }
.tl-year span { font-variant-numeric: tabular-nums; }
.tl-year i { flex: 1; height: 1px; background: var(--hub-sep); font-style: normal; }

.tl-list { position: relative; display: flex; flex-direction: column; }
.tl-list::before { content: ''; position: absolute; left: 5px; top: 6px; bottom: 6px; width: 1px; background: var(--hub-sep); }

.tl-row { position: relative; display: flex; gap: 12px; padding: 9px 0 9px 0; }
.tl-dot { position: relative; z-index: 1; flex: 0 0 auto; width: 11px; height: 11px; margin-top: 5px;
  border-radius: 50%; background: var(--hub-card); border: 2px solid var(--hub-text-3); box-sizing: border-box; }
.tl-row--season .tl-dot { border-color: #d8a33a; }
.tl-row--event .tl-dot { border-color: #5a8dee; }
.tl-row--ts .tl-dot { border-color: var(--hub-text-3); }
.tl-row--active .tl-dot { background: #34c759; border-color: #34c759; box-shadow: 0 0 0 4px rgba(52,199,89,.18); }

.tl-main { min-width: 0; flex: 1; }
.tl-top { display: flex; align-items: baseline; gap: 7px; flex-wrap: wrap; }
.tl-name { font-size: 13.5px; font-weight: 620; color: var(--hub-text); line-height: 1.45; }
.tl-row--ts .tl-name { font-weight: 500; }
.tl-type { font-size: 10px; padding: 1px 5px; border-radius: 5px; color: var(--hub-text-3);
  border: 1px solid var(--hub-sep); white-space: nowrap; }
.tl-badge { font-size: 10.5px; font-weight: 700; padding: 1.5px 7px; border-radius: 7px; white-space: nowrap; }
.tl-badge.is-active { color: #fff; background: #34c759; }
.tl-badge.is-upcoming { color: #fff; background: #5a8dee; }
.tl-badge.is-past { color: var(--hub-text-3); background: var(--hub-accent-bg); }

.tl-meta { font-size: 11.5px; color: var(--hub-text-3); margin-top: 2px; line-height: 1.5;
  font-variant-numeric: tabular-nums; }
.tl-meta em { font-style: normal; color: var(--hub-text-2); }
.tl-subname { font-size: 11.5px; color: var(--hub-text-3); }

.tl-empty { text-align: center; color: var(--hub-text-3); font-size: 13px; padding: 40px 0; }
.tl-foot { margin-top: 22px; font-size: 11.5px; color: var(--hub-text-3); line-height: 1.7; }
.tl-ics { margin-top: 22px; border: 1px solid var(--hub-sep); border-radius: var(--hub-r, 12px); background: var(--hub-card); padding: 14px 16px; }
.tl-ics-h { font-size: 13px; font-weight: 700; margin: 0 0 6px; color: var(--hub-text); }
.tl-ics-p { font-size: 11.5px; color: var(--hub-text-3); margin: 0 0 10px; line-height: 1.6; }
.tl-ics-links { display: flex; flex-wrap: wrap; gap: 6px; }
.tl-ics-links a { font-size: 12px; text-decoration: none; padding: 6px 10px; border-radius: 8px;
  border: 1px solid var(--hub-sep); color: var(--hub-text-2); background: var(--hub-accent-bg); }
.tl-ics-links a:hover { color: var(--hub-text); border-color: var(--hub-accent, #4b7bec); }
.tl-ics-links a.is-main { color: var(--hub-text); font-weight: 600; }
`;

function injectStyle() {
  if (document.getElementById('timeline-styles')) return;
  const s = document.createElement('style');
  s.id = 'timeline-styles';
  s.textContent = STYLE;
  document.head.appendChild(s);
}

function md(iso) {
  const [, m, d] = iso.split('-').map(Number);
  return `${m}/${d}`;
}

function spanText(e) {
  const sameYear = e.start.slice(0, 4) === e.end.slice(0, 4);
  const left = e.start;
  const right = sameYear ? md(e.end) : e.end;
  if (e.depart) return `${left} → ${right} 走`;
  return e.start === e.end ? left : `${left} → ${right}`;
}

function relText(e) {
  if (e.phase === 'active') {
    if (e.rel === 0) return e.depart ? '今天走' : '今天结束';
    return e.depart ? `还剩 ${e.rel} 天走` : `还剩 ${e.rel} 天`;
  }
  if (e.phase === 'upcoming') {
    return e.rel === 0 ? '今天开始' : `${e.rel} 天后开始`;
  }
  return e.rel === 0 ? '今天结束' : `${e.rel} 天前结束`;
}

function rowHtml(e) {
  const sub = e.sub && e.sub !== e.name ? `<span class="tl-subname">· ${escapeHtml(e.sub)}</span>` : '';
  return `<div class="tl-row tl-row--${e.type} tl-row--${e.phase}">
    <span class="tl-dot"></span>
    <div class="tl-main">
      <div class="tl-top">
        <span class="tl-name">${escapeHtml(e.name)}</span>
        <span class="tl-type">${TYPE_LABEL[e.type]}</span>
        <span class="tl-badge is-${e.phase}">${PHASE_LABEL[e.phase]}</span>
        ${sub}
      </div>
      <div class="tl-meta">${spanText(e)} · <em>${e.days} 天</em> · ${relText(e)}</div>
    </div>
  </div>`;
}

function filtered() {
  const q = query.trim().toLowerCase();
  return DATA.entries.filter((e) => {
    if (filter !== 'all' && e.type !== filter) return false;
    if (onlyOpen && e.phase === 'past') return false;
    if (q && !(`${e.name} ${e.sub}`).toLowerCase().includes(q)) return false;
    return true;
  });
}

function listHtml() {
  const list = filtered();
  if (!list.length) return '<p class="tl-empty">没有符合条件的记录</p>';
  const out = [];
  let year = '';
  let open = false;
  for (const e of list) {
    const y = e.start.slice(0, 4);
    if (y !== year) {
      if (open) out.push('</div>');
      year = y;
      out.push(`<h2 class="tl-year"><span>${y}</span><i></i></h2><div class="tl-list">`);
      open = true;
    }
    out.push(rowHtml(e));
  }
  if (open) out.push('</div>');
  return out.join('');
}

function counts() {
  const c = DATA ? DATA.counts : { season: 0, event: 0, ts: 0, total: 0 };
  return c;
}

function segHtml() {
  const c = counts();
  const items = [
    ['all', '全部', c.total],
    ['season', '季节', c.season],
    ['event', '活动', c.event],
    ['ts', '复刻先祖', c.ts],
  ];
  return items.map(([k, label, n]) => `<button class="tl-seg-btn${filter === k ? ' is-on' : ''}" data-f="${k}">${label}<em>${n}</em></button>`).join('');
}

function shellHtml() {
  const c = counts();
  return `
  <div class="tl-wrap">
    <h1 class="tl-title">时间线</h1>
    <p class="tl-sub">2019 年至今的全部季节、年度活动与复刻先祖，按开始日倒序铺开，共 <b>${c.total}</b> 条。日期为游戏时间（洛杉矶），与规划器同一口径。</p>
    <div class="tl-seg">${segHtml()}</div>
    <div class="tl-tools">
      <div class="tl-search"><input type="search" placeholder="搜名称，例如 Pearl / Feast" value="${escapeHtml(query)}"></div>
      <button class="tl-toggle${onlyOpen ? ' is-on' : ''}" data-open="1">只看未结束</button>
    </div>
    <div class="tl-body">${DATA ? listHtml() : '<p class="tl-empty">载入中…</p>'}</div>
    <section class="tl-ics">
      <h2 class="tl-ics-h">订阅到手机日历</h2>
      <p class="tl-ics-p">把下面任一地址加进日历的「订阅」里，季节 / 活动 / 复刻先祖 / 落石会自动同步（每 6 小时刷新一次）。iOS 用「添加日历订阅」，安卓用 Google 日历的「通过网址添加」。</p>
      <div class="tl-ics-links">
        <a class="is-main" href="calendar/all.ics">全部</a>
        <a href="calendar/seasons.ics">季节</a>
        <a href="calendar/events.ics">活动</a>
        <a href="calendar/traveling.ics">复刻先祖</a>
        <a href="calendar/shards.ics">落石</a>
      </div>
    </section>
    <p class="tl-foot">数据来自本站已在用的 SkyGame-Data 快照（季节 / 复刻先祖）与活动商店索引（年度活动），不额外抓取第三方资料；两份 JSON 重新生成后本页自动更新。<br>
    复刻先祖按游戏内口径：周四 00:00 游戏时间（PT）来、隔周周一 00:00 走，共 4 天；时间线里的「走」就是离场那天的日期。</p>
  </div>`;
}

function bind() {
  container.querySelectorAll('.tl-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      filter = btn.dataset.f;
      renderBody();
    });
  });
  const input = container.querySelector('.tl-search input');
  if (input) {
    input.addEventListener('input', () => {
      query = input.value;
      renderBody();
    });
  }
  const tg = container.querySelector('.tl-toggle');
  if (tg) {
    tg.addEventListener('click', () => {
      onlyOpen = !onlyOpen;
      tg.classList.toggle('is-on', onlyOpen);
      renderBody();
    });
  }
}

function renderBody() {
  if (!container) return;
  container.querySelectorAll('.tl-seg-btn').forEach((btn) => {
    btn.classList.toggle('is-on', btn.dataset.f === filter);
  });
  const body = container.querySelector('.tl-body');
  if (body) body.innerHTML = DATA ? listHtml() : '<p class="tl-empty">载入中…</p>';
}

export async function mount(cont) {
  container = cont;
  filter = 'all';
  query = '';
  onlyOpen = false;
  const my = ++runToken;
  injectStyle();
  if (!DATA) {
    cont.innerHTML = shellHtml();
    bind();
    const data = await loadTimeline();
    if (my !== runToken || container !== cont) return;
    DATA = data;
    cont.innerHTML = shellHtml();
    bind();
    if (!data) {
      const body = cont.querySelector('.tl-body');
      if (body) body.innerHTML = '<p class="tl-empty">数据没读到，刷新试试</p>';
    }
  } else {
    cont.innerHTML = shellHtml();
    bind();
  }
}

export function unmount() {
  runToken++;
  container = null;
}