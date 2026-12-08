// daily-quest-view.js — 国际服每日任务（今天 / 明天各 4 条）
// 数据源：Sky小真寻 开放接口 https://yingling3.cn/querySkyTasks（只读，返回今天+明天共 8 条）
//
// 取数顺序（谁先通用谁，任一步成功就停）：
//   1. 直连接口（对面一旦开了 Access-Control-Allow-Origin 就自动走这条）
//   2. 公共代理（allorigins / codetabs）
//   3. localStorage 上次成功的数据（sgb.dailyQuest.v1）
//   4. 同目录 daily-snapshot.json（GitHub Action 每 30 分钟刷新一次的站内快照）
// 接口实测（2026-12-08）：GET 200、application/json，但没有 CORS 头、OPTIONS 直接 404，
// 所以浏览器里直连必被拦——这是对面服务器的限制，不是本模块的问题。
//
// 样式本模块自带注入，类名统一 dq- 前缀；不新增 css 文件，不进 SW 壳。

const API_URL = 'https://yingling3.cn/querySkyTasks';
const SNAPSHOT_URL = new URL('./daily-snapshot.json', import.meta.url).href;
const PROXIES = [
  (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
  (u) => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u),
];
const CACHE_KEY = 'sgb.dailyQuest.v1';
const FETCH_TIMEOUT_MS = 5000;
const LANGS = ['zh', 'ja', 'en', 'zh-TW', 'ko'];

let LANG = 'zh';

const STR = {
  zh: {
    title: '国际服每日任务', sub: '今天与明天各 4 条，重置后自动换新',
    today: '今天', tomorrow: '明天', updated: '更新于', src: '数据源',
    srcDirect: '直连', srcProxy: '代理', srcCache: '上次缓存', srcSnapshot: '站内快照',
    refresh: '刷新', loading: '正在取任务…', empty: '接口没有返回任务。',
    failed: '取数失败（接口跨域被拦且无缓存）。显示的是站内快照，可能不是最新。',
    stale: '这条数据不是今天的，接口没更新时会出现这种情况。',
    note: '接口由 Sky小真寻 提供（yingling3.cn），本站只读转发，不存账号信息。',
    noteNoCors: '该接口未开启跨域，浏览器直连会被拦；本站按「直连→代理→站内快照」顺序回退。',
    idLabel: '任务 ID',
  },
  ja: {
    title: 'グローバル版デイリータスク', sub: '今日と明日の4件ずつ、リセットで自動更新',
    today: '今日', tomorrow: '明日', updated: '更新', src: 'データ元',
    srcDirect: '直結', srcProxy: 'プロキシ', srcCache: '前回キャッシュ', srcSnapshot: 'サイト内スナップショット',
    refresh: '更新', loading: '取得中…', empty: 'タスクが返ってきませんでした。',
    failed: '取得失敗（CORS 未開放かつキャッシュ無し）。サイト内スナップショットを表示中。',
    stale: 'このデータは今日のものではありません。',
    note: 'API 提供: Sky小真寻（yingling3.cn）。当サイトは読み取りのみ。',
    noteNoCors: 'この API は CORS 非対応のため、ブラウザ直結は遮断されます（直結→プロキシ→スナップショットの順でフォールバック）。',
    idLabel: 'タスク ID',
  },
  en: {
    title: 'Global Daily Quests', sub: 'Four quests for today and tomorrow, refreshed on reset',
    today: 'Today', tomorrow: 'Tomorrow', updated: 'Updated', src: 'Source',
    srcDirect: 'direct', srcProxy: 'proxy', srcCache: 'cached', srcSnapshot: 'site snapshot',
    refresh: 'Refresh', loading: 'Loading quests…', empty: 'The API returned no quests.',
    failed: 'Fetch failed (no CORS and no cache). Showing the bundled snapshot instead.',
    stale: 'This data is not from today.',
    note: 'API by Sky小真寻 (yingling3.cn); read-only, no account data stored here.',
    noteNoCors: 'The API sends no CORS header, so a browser cannot fetch it directly; this page falls back direct → proxy → snapshot.',
    idLabel: 'Quest ID',
  },
};

STR['zh-TW'] = STR.zh;
STR.ko = {
  ...STR.en,
  title: '글로벌 일일 퀘스트', sub: '오늘과 내일 각 4개, 리셋 시 자동 갱신',
  today: '오늘', tomorrow: '내일', updated: '업데이트', src: '출처',
  refresh: '새로고침', loading: '불러오는 중…', empty: 'API가 퀘스트를 반환하지 않았습니다.',
};

const STYLE = `
.dq-root{max-width:860px;margin:0 auto;padding:8px 4px 40px}
.dq-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:4px 0 14px}
.dq-title{margin:0;font-size:22px;font-weight:700;color:var(--hub-text,#1f2328)}
.dq-sub{margin:4px 0 0;font-size:13px;color:var(--hub-text-3,#6b7280)}
.dq-actions{display:flex;align-items:center;gap:8px}
.dq-btn{border:1px solid var(--hub-sep,#e5e7eb);background:var(--hub-card,#fff);color:var(--hub-text,#1f2328);
  border-radius:10px;padding:7px 14px;font-size:13px;cursor:pointer;transition:.15s}
.dq-btn:hover{border-color:var(--hub-accent,#3b82f6);color:var(--hub-accent,#3b82f6)}
.dq-btn:disabled{opacity:.55;cursor:default}
.dq-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
@media(max-width:640px){.dq-grid{grid-template-columns:1fr}}
.dq-card{background:var(--hub-card,#fff);border:1px solid var(--hub-sep,#e5e7eb);border-radius:14px;
  padding:14px 16px 6px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.dq-card--today{border-color:var(--hub-accent,#3b82f6);box-shadow:0 0 0 1px var(--hub-accent,#3b82f6) inset}
.dq-cardhead{display:flex;align-items:baseline;gap:8px;margin-bottom:6px}
.dq-date{font-size:19px;font-weight:700;color:var(--hub-text,#1f2328)}
.dq-tag{font-size:11px;letter-spacing:.08em;font-weight:700;padding:2px 7px;border-radius:6px;
  background:var(--hub-accent-bg,rgba(59,130,246,.12));color:var(--hub-accent,#3b82f6)}
.dq-row{display:flex;gap:10px;align-items:flex-start;padding:11px 0;border-top:1px solid var(--hub-sep,#f1f3f5)}
.dq-row:first-of-type{border-top:0}
.dq-n{flex:0 0 22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;
  background:var(--hub-accent-bg,rgba(59,130,246,.12));color:var(--hub-accent,#3b82f6)}
.dq-body{min-width:0}
.dq-cn{font-size:14.5px;line-height:1.45;color:var(--hub-text,#1f2328);word-break:break-word}
.dq-id{margin-top:3px;font-size:11.5px;color:var(--hub-text-3,#9aa3af);font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.dq-status{margin:12px 0 0;font-size:12.5px;color:var(--hub-text-3,#6b7280);display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.dq-badge{border:1px solid currentColor;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:700}
.dq-warn{margin:10px 0 0;padding:9px 12px;border-left:3px solid var(--red-d,#ef4444);border-radius:8px;
  background:rgba(239,68,68,.06);font-size:12.5px;color:var(--hub-text-2,#4b5563);line-height:1.5}
.dq-note{margin:16px 0 0;font-size:12px;color:var(--hub-text-3,#9aa3af);line-height:1.6}
.dq-empty{padding:20px 0;font-size:13px;color:var(--hub-text-3,#6b7280);text-align:center}
`;

let container = null;
let state = null; // { fetchedAt, source, task_list }
let busy = false;

const t = () => STR[LANG] || STR.zh;

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function resolveSiteLang() {
  try {
    const m = await import('../../js/i18n.js');
    const l = m && (m.CURRENT_LANG || (typeof m.getLang === 'function' ? m.getLang() : null));
    if (l && LANGS.includes(l)) return l;
  } catch { /* 读不到就保持默认 */ }
  return 'zh';
}

function todayStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function fmtTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

function loadCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || !Array.isArray(o.task_list) || !o.task_list.length) return null;
    return o;
  } catch { return null; }
}

function saveCache(payload) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(payload)); } catch { /* 满了就算了 */ }
}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    if (!json || !Array.isArray(json.data && json.data.task_list)) throw new Error('bad shape');
    if (!json.data.task_list.length) throw new Error('empty');
    return json.data.task_list;
  } finally {
    clearTimeout(timer);
  }
}

function normalize(list) {
  const rows = list
    .filter((r) => r && r.date && (r.quest_cn || r.quest_id))
    .map((r) => ({ date: String(r.date).slice(0, 10), id: String(r.quest_id || ''), cn: String(r.quest_cn || r.quest_id || '') }));
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  return { dates, byDate: dates.reduce((acc, d) => { acc[d] = rows.filter((r) => r.date === d); return acc; }, {}) };
}

// 实时取数：直连 → 代理（任一步成功即返回；全失败返回 null）
async function fetchLive() {
  const attempts = [
    { source: 'direct', url: API_URL },
    ...PROXIES.map((make) => ({ source: 'proxy', url: make(API_URL) })),
  ];
  for (const a of attempts) {
    try {
      const list = await fetchJson(a.url);
      const payload = { fetchedAt: new Date().toISOString(), source: a.source, task_list: list };
      saveCache(payload);
      return payload;
    } catch { /* 下一档 */ }
  }
  return null;
}

// 先有内容可看：缓存优先，其次站内快照
async function loadOffline() {
  const c = loadCache();
  if (c) return { ...c, source: 'cache' };
  try {
    const res = await fetch(SNAPSHOT_URL, { cache: 'no-store' });
    if (res.ok) {
      const o = await res.json();
      const list = Array.isArray(o.task_list) ? o.task_list : (o.data && o.data.task_list) || [];
      if (list.length) return { fetchedAt: o.fetched_at || o.fetchedAt || null, source: 'snapshot', task_list: list };
    }
  } catch { /* 读不到就空着 */ }
  return { fetchedAt: null, source: 'none', task_list: [] };
}

function srcLabel(s) {
  return { direct: t().srcDirect, proxy: t().srcProxy, cache: t().srcCache, snapshot: t().srcSnapshot }[s] || '';
}

function cardHtml(dateKey, tag, isToday) {
  const rows = (state.norm.byDate[dateKey] || []);
  const md = dateKey.slice(5).replace('-', '/');
  return `
    <div class="dq-card${isToday ? ' dq-card--today' : ''}">
      <div class="dq-cardhead"><span class="dq-date">${esc(md)}</span><span class="dq-tag">${esc(tag)}</span></div>
      ${rows.length ? rows.map((r, i) => `
        <div class="dq-row">
          <div class="dq-n">${i + 1}</div>
          <div class="dq-body">
            <div class="dq-cn">${esc(r.cn)}</div>
            <div class="dq-id">${esc(t().idLabel)}: ${esc(r.id)}</div>
          </div>
        </div>`).join('') : `<div class="dq-empty">${esc(t().empty)}</div>`}
    </div>`;
}

function render() {
  if (!container) return;
  const st = state;
  const norm = st ? normalize(st.task_list) : { dates: [], byDate: {} };
  if (st) st.norm = norm;

  const today = todayStr(0);
  const tomorrow = todayStr(1);
  const d1 = norm.byDate[today] ? today : (norm.dates[0] || '');
  const d2 = norm.byDate[tomorrow] ? tomorrow : (norm.dates[1] || '');
  const isStale = d1 && d1 !== today;

  const statusBits = [];
  if (st && st.fetchedAt) statusBits.push(`${esc(t().updated)} ${esc(fmtTime(st.fetchedAt))}`);
  if (st && srcLabel(st.source)) statusBits.push(`<span class="dq-badge">${esc(t().src)}: ${esc(srcLabel(st.source))}</span>`);

  const warn = st && st.source === 'none'
    ? `<div class="dq-warn">${esc(t().failed)}</div>`
    : (isStale ? `<div class="dq-warn">${esc(t().stale)}</div>` : '');

  container.innerHTML = `<div class="dq-root"><style>${STYLE}</style>
    <div class="dq-head">
      <div>
        <h1 class="dq-title">${esc(t().title)}</h1>
        <p class="dq-sub">${esc(t().sub)}</p>
      </div>
      <div class="dq-actions"><button class="dq-btn" id="dqRefresh"${busy && !(st && st.task_list && st.task_list.length) ? ' disabled' : ''}>${esc(t().refresh)}</button></div>
    </div>
    ${st ? `<div class="dq-grid">
      ${d1 ? cardHtml(d1, t().today, d1 === today) : `<div class="dq-card"><div class="dq-empty">${esc(t().loading)}</div></div>`}
      ${d2 ? cardHtml(d2, t().tomorrow, false) : ''}
    </div>` : `<div class="dq-card"><div class="dq-empty">${esc(t().loading)}</div></div>`}
    ${warn}
    <div class="dq-status">${statusBits.join('')}</div>
    <p class="dq-note">${esc(t().note)}<br>${esc(t().noteNoCors)}</p>
  </div>`;

  const btn = container.querySelector('#dqRefresh');
  if (btn) btn.addEventListener('click', () => reload());
}

async function reload() {
  if (busy) return;
  busy = true;
  render();
  try {
    const live = await fetchLive();
    if (live) state = live;            // 实时成功：换成实时数据
    else if (!state || state.source === 'cache') {
      state = await loadOffline();     // 实时没拿到：退回缓存/快照
      if (state.source === 'cache') state = { ...state, source: 'cache' };
    }
  } finally {
    busy = false;
    render();
  }
}

export async function mount(cont) {
  container = cont;
  LANG = await resolveSiteLang();
  state = await loadOffline();       // 先出内容，不等网络
  render();
  reload();                          // 再在后台换成实时数据
}

export function unmount() {
  container = null;
  state = null;
  busy = false;
}
