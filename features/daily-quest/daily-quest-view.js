// daily-quest-view.js — 每日任务：国际服（今/明各 4 条）+ 国服（今天 4 条）
//
// 国际服：Sky小真寻 开放接口 https://yingling3.cn/querySkyTasks
//   接口无 CORS 头（GET 200，OPTIONS 404），浏览器直连必被拦 → 直连→代理→缓存→站内快照
// 国服：skydaily.nankki.com 开放接口（光遇国服每日任务，无需密钥、Access-Control-Allow-Origin: *）
//   /v1/daily/tasks 今日四条；/v1/daily 今日完整数据（含任务/天气/日历）；限约 30 次/分钟/IP
//   浏览器可直连 → 缓存 → 站内快照
//
// 样式本模块自带注入，类名 dq- 前缀；不新增 css 文件，不进 SW 壳。

const INTL_API = 'https://yingling3.cn/querySkyTasks';
// 优先源：skydata（VoidCipher3/skydata）—— raw.githubusercontent 带 CORS，直连可取，含今/明各 4 条
// 三个镜像都指向同一份文件：自家的 Pages（最新）→ jsDelivr（带 CORS，可能缓存半天）→ raw
const INTL_SKYDATA = [
  'https://voidcipher3.github.io/skydata/data.json',
  'https://cdn.jsdelivr.net/gh/VoidCipher3/skydata@main/data.json',
  'https://raw.githubusercontent.com/VoidCipher3/skydata/main/data.json',
];
const SKYDATA_LANG = { zh: 'cn', 'zh-TW': 'tw', en: 'en', ja: 'cn', ko: 'en' };
const INTL_PROXIES = [
  (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
  (u) => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u),
];
const CN_SOURCES = [
  'https://skydaily.nankki.com/v1/daily/tasks',
  'https://skydaily.nankki.com/v1/daily',
];
const INTL_SNAPSHOT = new URL('./daily-snapshot.json', import.meta.url).href;
const CN_SNAPSHOT = new URL('./cn-snapshot.json', import.meta.url).href;
const INTL_CACHE_KEY = 'sgb.dailyQuest.v1';
const CN_CACHE_KEY = 'sgb.dailyQuest.cn.v1';
const FETCH_TIMEOUT_MS = 5000;
const LANGS = ['zh', 'ja', 'en', 'zh-TW', 'ko'];

let LANG = 'zh';

const STR = {
  zh: {
    title: '每日任务', sub: '国际服今明各 4 条 · 国服今天 4 条',
    intl: '国际服', cn: '国服', today: '今天', tomorrow: '明天',
    updated: '更新于', src: '数据源', refresh: '刷新',
    srcDirect: '直连', srcProxy: '代理', srcCache: '上次缓存', srcSnapshot: '站内快照',
    loading: '正在取任务…', empty: '没有拿到任务。',
    failedIntl: '国际服取数失败（接口跨域被拦且无缓存），下面是站内快照。',
    stale: '这份数据不是今天的。',
    staleCn: '国服接口返回的不是今天的日期，显示的是上一份。',
    noteIntl: '国际服接口由 Sky小真寻（yingling3.cn）提供，未开启跨域，本站按「直连→代理→站内快照」回退。',
    noteCn: '国服任务来自 skydaily.nankki.com 开放接口（游戏内「小精灵」数据，北京时间），本站只读。',
    idLabel: '任务 ID', candles: '大蜡烛 / 季蜡',
    history: '历史查询', historyQuery: '查询', historyLoading: '正在查…',
    historyEmpty: '该日无记录。', historyFail: '历史数据取不到，请稍后再试。',
    abnormal: '⚠ 数据异常：大蜡烛轮替预测为{p}，API 返回为{a}，两者不一致，请以游戏内为准。',
  },
  ja: {
    title: 'デイリータスク', sub: 'グローバル版は今日と明日の4件 · 中国版は今日の4件',
    intl: 'グローバル版', cn: '中国版', today: '今日', tomorrow: '明日',
    updated: '更新', src: 'データ元', refresh: '更新',
    srcDirect: '直結', srcProxy: 'プロキシ', srcCache: '前回キャッシュ', srcSnapshot: 'サイト内スナップショット',
    loading: '取得中…', empty: 'タスクが取得できませんでした。',
    failedIntl: 'グローバル版の取得に失敗（CORS 未対応・キャッシュ無し）。サイト内スナップショットを表示中。',
    stale: 'このデータは今日のものではありません。',
    staleCn: '中国版の日付が今日ではありません。',
    noteIntl: 'グローバル版 API: Sky小真寻（yingling3.cn）。CORS 未対応のため直結→プロキシ→スナップショットの順で回退。',
    noteCn: '中国版: skydaily.nankki.com の公開 API（北京時間）。読み取りのみ。',
    idLabel: 'タスク ID', candles: '大キャンドル / 季節キャンドル',
    history: '履歴検索', historyQuery: '検索', historyLoading: '検索中…',
    historyEmpty: 'その日の記録はありません。', historyFail: '履歴データを取得できませんでした。',
    abnormal: '⚠ データ異常：大キャンドルのローテーション予測は{p}、API は{a}で一致しません。ゲーム内を優先してください。',
  },
  en: {
    title: 'Daily Quests', sub: 'Global: 4 for today and tomorrow · China: 4 for today',
    intl: 'Global', cn: 'China', today: 'Today', tomorrow: 'Tomorrow',
    updated: 'Updated', src: 'Source', refresh: 'Refresh',
    srcDirect: 'direct', srcProxy: 'proxy', srcCache: 'cached', srcSnapshot: 'site snapshot',
    loading: 'Loading quests…', empty: 'No quests available.',
    failedIntl: 'Global fetch failed (no CORS, no cache). Showing the bundled snapshot.',
    stale: 'This data is not from today.',
    staleCn: 'The China API returned a date that is not today.',
    noteIntl: 'Global API by Sky小真寻 (yingling3.cn); no CORS header, so this page falls back direct → proxy → snapshot.',
    noteCn: 'China quests from the public skydaily.nankki.com API (Beijing time, read-only).',
    idLabel: 'Quest ID', candles: 'Treasure / Seasonal Candles',
    history: 'History', historyQuery: 'Look up', historyLoading: 'Loading…',
    historyEmpty: 'No record for that date.', historyFail: 'Could not load the archive. Try again later.',
    abnormal: '⚠ Data mismatch: treasure-candle rotation predicts {p}, but the API says {a}. Trust the game.',
  },
};
STR['zh-TW'] = STR.zh;
STR.ko = {
  ...STR.en,
  title: '일일 퀘스트', sub: '글로벌: 오늘·내일 각 4개 · 중국: 오늘 4개',
  intl: '글로벌', cn: '중국', today: '오늘', tomorrow: '내일',
  updated: '업데이트', src: '출처', refresh: '새로고침',
  loading: '불러오는 중…', empty: '퀘스트를 가져오지 못했습니다.', candles: '보물 / 시즌 양초', history: '기록 조회', historyQuery: '조회',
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
.dq-sec{margin:18px 0 0}
.dq-sechead{display:flex;align-items:center;gap:8px;margin:0 0 10px}
.dq-secname{font-size:15px;font-weight:700;color:var(--hub-text,#1f2328)}
.dq-secflag{border:1px solid var(--hub-sep,#e5e7eb);border-radius:999px;padding:1px 8px;font-size:11px;
  color:var(--hub-text-3,#6b7280);background:var(--hub-card,#fff)}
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
.dq-status{margin:8px 0 0;font-size:12.5px;color:var(--hub-text-3,#6b7280);display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.dq-badge{border:1px solid currentColor;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:700}
.dq-warn{margin:8px 0 0;padding:9px 12px;border-left:3px solid var(--red-d,#ef4444);border-radius:8px;
  background:rgba(239,68,68,.06);font-size:12.5px;color:var(--hub-text-2,#4b5563);line-height:1.5}
.dq-note{margin:6px 0 0;font-size:12px;color:var(--hub-text-3,#9aa3af);line-height:1.6}
.dq-candles{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:10px 0 12px;border-top:1px dashed var(--hub-sep,#e5e7eb);margin-top:2px}
.dq-candles-label{font-size:11.5px;font-weight:700;color:var(--hub-text-3,#6b7280);margin-right:2px}
.dq-candle-chip{font-size:12px;font-weight:600;padding:3px 9px;border-radius:999px;
  background:rgba(245,158,11,.12);color:#b45309;border:1px solid rgba(245,158,11,.35)}
[data-theme="dark"] .dq-candle-chip{color:#fbbf24;background:rgba(245,158,11,.16)}
.dq-hist{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px}
.dq-dateinput{border:1px solid var(--hub-sep,#e5e7eb);background:var(--hub-card,#fff);color:var(--hub-text,#1f2328);border-radius:10px;padding:7px 10px;font-size:13px}
.dq-empty{padding:20px 0;font-size:13px;color:var(--hub-text-3,#6b7280);text-align:center}
`;

let container = null;
let state = { intl: null, cn: null, historyDate: '', history: null, historyBusy: false };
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
  } catch { /* 读不到就默认中文 */ }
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

function readCache(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const o = JSON.parse(raw);
    return o && o.task_list && o.task_list.length ? o : null;
  } catch { return null; }
}

function writeCache(key, payload) {
  try { localStorage.setItem(key, JSON.stringify(payload)); } catch { /* 存不下就算了 */ }
}

// 静态 JSON（GitHub Pages / jsDelivr）不能带自定义请求头：会触发预检，对方不回 CORS 头就整个失败
async function getJson(url, withAccept = true) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const opt = { cache: 'no-store', signal: ctrl.signal };
    if (withAccept) opt.headers = { Accept: 'application/json' };
    const res = await fetch(url, opt);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}

/* ── 大蜡烛轮替预测 vs API：与 skydata quest.html 同一锚点/顺序 ── */
const ROTATION_ANCHOR = Date.UTC(2026, 6, 23);
const ROTATION_REALMS = ['Forest', 'Valley', 'Wasteland', 'Vault', 'Prairie'];
const REALM_NAMES = {
  Prairie: { zh: '云野', ja: '草原', en: 'Prairie' },
  Forest: { zh: '雨林', ja: '雨林', en: 'Forest' },
  Valley: { zh: '霞谷', ja: '峡谷', en: 'Valley' },
  Wasteland: { zh: '暮土', ja: '捨てられた地', en: 'Wasteland' },
  Vault: { zh: '禁阁', ja: '書庫', en: 'Vault' },
  Isle: { zh: '晨岛', ja: '孤島', en: 'Isle' },
};
const REALM_ALIASES = [
  ['云野', 'Prairie'], ['雲野', 'Prairie'], ['Prairie', 'Prairie'],
  ['雨林', 'Forest'], ['Forest', 'Forest'],
  ['霞谷', 'Valley'], ['Valley', 'Valley'],
  ['暮土', 'Wasteland'], ['Wasteland', 'Wasteland'],
  ['禁阁', 'Vault'], ['禁閣', 'Vault'], ['Vault', 'Vault'],
  ['晨岛', 'Isle'], ['晨島', 'Isle'], ['Isle', 'Isle'],
];
function realmName(key) {
  const row = REALM_NAMES[key];
  if (!row) return key;
  return row[LANG] || row.en;
}
function checkAbnormal(json) {
  try {
    const pack = json && (json.cn || json.tw);
    const date = String((pack && pack.date_today) || '').slice(0, 10);
    const first = pack && Array.isArray(pack.candles_today) ? String(pack.candles_today[0] || '') : '';
    if (!date || !first) return null;
    const hit = REALM_ALIASES.find(([name]) => first.includes(name));
    if (!hit) return null;
    const diff = Math.round((Date.parse(date + 'T00:00:00Z') - ROTATION_ANCHOR) / 86400000);
    const predicted = ROTATION_REALMS[((diff % 5) + 5) % 5];
    return hit[1] !== predicted ? { predicted, api: hit[1] } : null;
  } catch { return null; }
}

/* ── 历史查询：skydata archive/YYYY-MM.json ── */
function archiveUrls(ym) {
  return [
    `https://voidcipher3.github.io/skydata/archive/${ym}.json`,
    `https://cdn.jsdelivr.net/gh/VoidCipher3/skydata@main/archive/${ym}.json`,
    `https://raw.githubusercontent.com/VoidCipher3/skydata/main/archive/${ym}.json`,
  ];
}
async function fetchHistory(date) {
  const ym = date.slice(0, 7);
  for (const url of archiveUrls(ym)) {
    try {
      const json = await getJson(url, false);
      const day = json && json[date];
      if (!day) return { date, quests: [], candles: [] };
      const lk = SKYDATA_LANG[LANG] || 'cn';
      const quests = Array.isArray(day[lk]) ? day[lk] : (Array.isArray(day.en) ? day.en : []);
      const candles = Array.isArray(day['candles_' + lk]) ? day['candles_' + lk]
        : (Array.isArray(day.candles_en) ? day.candles_en : []);
      return { date, quests: quests.map(String), candles: candles.map(String) };
    } catch { /* 下一镜像 */ }
  }
  return null;
}

/* ── skydata 的 data.json：{ updated_at, cn/tw/en: { date_today, date_tomorrow, quests_today[4], quests_tomorrow[4] } } ── */
function normalizeSkydata(json, langKey) {
  const pack = json && (json[langKey] || json.cn);
  const today = String((pack && pack.date_today) || '').slice(0, 10);
  const tomorrow = String((pack && pack.date_tomorrow) || '').slice(0, 10);
  if (!today || !tomorrow) throw new Error('no date');
  const list = [];
  for (const [date, arr] of [[today, pack.quests_today], [tomorrow, pack.quests_tomorrow]]) {
    if (!Array.isArray(arr) || !arr.length) throw new Error('no quests');
    arr.forEach((txt) => list.push({ date, quest_id: '', quest_cn: String(txt) }));
  }
  const upd = String(json.updated_at || '').replace(' (GMT+8)', '').trim(); // "2026-12-09 16:01:02"
  const fetchedAt = upd ? upd.replace(' ', 'T') + '+08:00' : null;
  const candles = {};
  if (Array.isArray(pack.candles_today) && pack.candles_today.length) candles[today] = pack.candles_today.map(String);
  if (Array.isArray(pack.candles_tomorrow) && pack.candles_tomorrow.length) candles[tomorrow] = pack.candles_tomorrow.map(String);
  return { fetchedAt, noStale: true, days: [today, tomorrow], candles, abnormal: checkAbnormal(json), task_list: list };
}

/* ── 国际服：skydata（CORS 直连）→ yingling3 直连 → 代理 ── */
async function fetchIntlLive() {
  const attempts = [
    ...INTL_SKYDATA.map((url) => ({ kind: 'skydata', url })),
    { kind: 'api', url: INTL_API },
    ...INTL_PROXIES.map((make) => ({ kind: 'api', url: make(INTL_API) })),
  ];
  for (const a of attempts) {
    try {
      const json = await getJson(a.url, a.kind !== 'skydata');
      let payload;
      if (a.kind === 'skydata') {
        payload = { ...normalizeSkydata(json, SKYDATA_LANG[LANG] || 'cn'), source: 'skydata' };
      } else {
        const list = json && json.data && json.data.task_list;
        if (!Array.isArray(list) || !list.length) throw new Error('bad shape');
        payload = { fetchedAt: new Date().toISOString(), source: 'direct', task_list: list };
      }
      writeCache(INTL_CACHE_KEY, payload);
      return payload;
    } catch { /* 下一档 */ }
  }
  return null;
}

/* ── 国服：raw.githubusercontent / Pages 都带 CORS，直连即可 ── */
function normalizeCn(json) {
  const date = String((json && json.date) || '').slice(0, 10);
  const raw = json && json.data;
  const tasks = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.tasks) ? raw.tasks : (Array.isArray(json && json.tasks) ? json.tasks : []));
  const list = tasks
    .filter((x) => x && (x.text || x.number))
    .sort((a, b) => (a.number || 0) - (b.number || 0))
    .map((x, i) => ({ date, text: String(x.text || ''), number: x.number || i + 1 }));
  if (!list.length) throw new Error('no cn tasks');
  const fetchedAt = (json && json.meta && json.meta.fetched_at) || (json && json.updatedAt) || null;
  return { date, fetchedAt, task_list: list };
}

async function fetchCnLive() {
  for (const url of CN_SOURCES) {
    try {
      const json = await getJson(url);
      const payload = { ...normalizeCn(json), source: 'direct' };
      writeCache(CN_CACHE_KEY, payload);
      return payload;
    } catch { /* 下一个源 */ }
  }
  return null;
}

async function loadOffline() {
  const out = { intl: null, cn: null };
  const ci = readCache(INTL_CACHE_KEY);
  if (ci) out.intl = { ...ci, source: 'cache' };
  else {
    try {
      const o = await (await fetch(INTL_SNAPSHOT, { cache: 'no-store' })).json();
      const list = Array.isArray(o.task_list) ? o.task_list : (o.data && o.data.task_list) || [];
      if (list.length) out.intl = { fetchedAt: o.fetched_at || null, source: 'snapshot', task_list: list };
    } catch { /* 无快照 */ }
  }
  const cc = readCache(CN_CACHE_KEY);
  if (cc) out.cn = { ...cc, source: 'cache' };
  else {
    try {
      const o = await (await fetch(CN_SNAPSHOT, { cache: 'no-store' })).json();
      if (Array.isArray(o.task_list) && o.task_list.length) out.cn = { fetchedAt: o.fetched_at || null, source: 'snapshot', date: o.date, task_list: o.task_list };
    } catch { /* 无快照 */ }
  }
  return out;
}

function rowsHtml(rows, withId) {
  return rows.map((r, i) => `
    <div class="dq-row">
      <div class="dq-n">${r.number || i + 1}</div>
      <div class="dq-body">
        <div class="dq-cn">${esc(r.cn || r.text || '')}</div>
        ${withId && r.id ? `<div class="dq-id">${esc(t().idLabel)}: ${esc(r.id)}</div>` : ''}
      </div>
    </div>`).join('');
}

function intlSection() {
  const st = state.intl;
  if (!st || !st.task_list || !st.task_list.length) return '';
  const rows = st.task_list
    .filter((r) => r && r.date)
    .map((r) => ({ date: String(r.date).slice(0, 10), id: String(r.quest_id || ''), cn: String(r.quest_cn || r.quest_id || '') }));
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  const byDate = dates.reduce((acc, d) => { acc[d] = rows.filter((r) => r.date === d); return acc; }, {});
  const today = todayStr(0), tomorrow = todayStr(1);
  // 有 days 的源（skydata）以它自报的「今/明」为准：它的日期跟着游戏日走，不跟本地时区
  const dayList = Array.isArray(st.days) && st.days.length === 2 ? st.days : null;
  const d1 = dayList ? dayList[0] : (byDate[today] ? today : (dates[0] || ''));
  const d2 = dayList ? dayList[1] : (byDate[tomorrow] ? tomorrow : (dates[1] || ''));
  const isToday = dayList ? true : (d1 === today);
  const stale = !dayList && !st.noStale && d1 && d1 !== today;

  const bits = [];
  if (st.fetchedAt) bits.push(`${esc(t().updated)} ${esc(fmtTime(st.fetchedAt))}`);
  const warn = st.source === 'none' ? t().failedIntl : (stale ? t().stale : '');

  const md = (k) => k.slice(5).replace('-', '/');
  const candlesHtml = (key) => {
    const arr = st.candles && Array.isArray(st.candles[key]) ? st.candles[key] : [];
    if (!arr.length) return '';
    return `<div class="dq-candles"><span class="dq-candles-label">${esc(t().candles)}</span>${arr.map((c) => `<span class="dq-candle-chip">${esc(c)}</span>`).join('')}</div>`;
  };
  const card = (key, tag, isToday) => !key ? '' : `
    <div class="dq-card${isToday ? ' dq-card--today' : ''}">
      <div class="dq-cardhead"><span class="dq-date">${esc(md(key))}</span><span class="dq-tag">${esc(tag)}</span></div>
      ${rowsHtml(byDate[key] || [], true)}
      ${candlesHtml(key)}
    </div>`;

  return `<div class="dq-sec">
    <div class="dq-sechead"><span class="dq-secname">${esc(t().intl)}</span><span class="dq-secflag">Global</span></div>
    <div class="dq-grid">
      ${card(d1, t().today, isToday) || `<div class="dq-card"><div class="dq-empty">${esc(t().empty)}</div></div>`}
      ${card(d2, t().tomorrow, false)}
    </div>
    ${st.abnormal ? `<div class="dq-warn">${esc(t().abnormal.replace('{p}', realmName(st.abnormal.predicted)).replace('{a}', realmName(st.abnormal.api)))}</div>` : ''}
    ${warn ? `<div class="dq-warn">${esc(warn)}</div>` : ''}
    <div class="dq-status">${bits.join('')}</div>
  </div>`;
}

function historySection() {
  const h = state.history;
  const date = state.historyDate || todayStr(-1);
  let body = '';
  if (state.historyBusy) body = `<div class="dq-empty">${esc(t().historyLoading)}</div>`;
  else if (h && h.error) body = `<div class="dq-warn">${esc(t().historyFail)}</div>`;
  else if (h && !h.quests.length) body = `<div class="dq-empty">${esc(t().historyEmpty)}</div>`;
  else if (h) {
    body = `<div class="dq-card">
      <div class="dq-cardhead"><span class="dq-date">${esc(h.date.slice(5).replace('-', '/'))}</span><span class="dq-tag">${esc(h.date)}</span></div>
      ${rowsHtml(h.quests.map((q) => ({ text: q })), false)}
      ${h.candles.length ? `<div class="dq-candles"><span class="dq-candles-label">${esc(t().candles)}</span>${h.candles.map((c) => `<span class="dq-candle-chip">${esc(c)}</span>`).join('')}</div>` : ''}
    </div>`;
  }
  return `<div class="dq-sec">
    <div class="dq-sechead"><span class="dq-secname">${esc(t().history)}</span><span class="dq-secflag">skydata archive</span></div>
    <div class="dq-hist">
      <input class="dq-dateinput" id="dqHistDate" type="date" value="${esc(date)}" max="${esc(todayStr(0))}">
      <button class="dq-btn" id="dqHistBtn"${state.historyBusy ? ' disabled' : ''}>${esc(t().historyQuery)}</button>
    </div>
    ${body}
  </div>`;
}

function cnSection() {
  const st = state.cn;
  if (!st || !st.task_list || !st.task_list.length) return '';
  const date = String(st.date || (st.task_list[0] && st.task_list[0].date) || '').slice(0, 10);
  const isToday = date === todayStr(0);
  const bits = [];
  if (st.fetchedAt) bits.push(`${esc(t().updated)} ${esc(fmtTime(st.fetchedAt))}`);
  const warn = isToday ? '' : t().staleCn;

  return `<div class="dq-sec">
    <div class="dq-sechead"><span class="dq-secname">${esc(t().cn)}</span><span class="dq-secflag">China</span></div>
    <div class="dq-card${isToday ? ' dq-card--today' : ''}" style="max-width:100%">
      <div class="dq-cardhead">
        <span class="dq-date">${esc(date ? date.slice(5).replace('-', '/') : '--/--')}</span>
        <span class="dq-tag">${esc(isToday ? t().today : date)}</span>
      </div>
      ${rowsHtml(st.task_list, false)}
    </div>
    ${warn ? `<div class="dq-warn">${esc(warn)}</div>` : ''}
    <div class="dq-status">${bits.join('')}</div>
  </div>`;
}

function render() {
  if (!container) return;
  const hasData = (state.intl && state.intl.task_list && state.intl.task_list.length) || (state.cn && state.cn.task_list && state.cn.task_list.length);

  container.innerHTML = `<div class="dq-root"><style>${STYLE}</style>
    <div class="dq-head">
      <div>
        <h1 class="dq-title">${esc(t().title)}</h1>
        <p class="dq-sub">${esc(t().sub)}</p>
      </div>
      <div class="dq-actions"><button class="dq-btn" id="dqRefresh"${busy && !hasData ? ' disabled' : ''}>${esc(t().refresh)}</button></div>
    </div>
    ${intlSection()}
    ${cnSection()}
    ${historySection()}
    ${hasData ? '' : `<div class="dq-card"><div class="dq-empty">${esc(t().loading)}</div></div>`}
  </div>`;

  const btn = container.querySelector('#dqRefresh');
  if (btn) btn.addEventListener('click', () => reload());
  const hBtn = container.querySelector('#dqHistBtn');
  const hInput = container.querySelector('#dqHistDate');
  if (hBtn && hInput) hBtn.addEventListener('click', async () => {
    const date = hInput.value;
    if (!date || state.historyBusy) return;
    state.historyDate = date;
    state.historyBusy = true;
    render();
    const res = await fetchHistory(date);
    state.history = res || { date, quests: [], candles: [], error: true };
    state.historyBusy = false;
    render();
  });
}

async function reload() {
  if (busy) return;
  busy = true;
  render();
  // 两服各自独立更新，谁先回来先换谁，不互相等
  const pIntl = fetchIntlLive().then((d) => {
    if (d) { state.intl = d; render(); }
    else if (!state.intl) { state.intl = { fetchedAt: null, source: 'none', task_list: [] }; }
  });
  const pCn = fetchCnLive().then((d) => {
    if (d) { state.cn = d; render(); }
    else if (!state.cn) { state.cn = { fetchedAt: null, source: 'none', date: '', task_list: [] }; }
  });
  try { await Promise.all([pIntl, pCn]); } finally { busy = false; render(); }
}

export async function mount(cont) {
  container = cont;
  LANG = await resolveSiteLang();
  state = await loadOffline();   // 先把缓存/快照画出来
  render();
  reload();                      // 再在后台换实时
}

export function unmount() {
  container = null;
  state = { intl: null, cn: null, historyDate: '', history: null, historyBusy: false };
  busy = false;
}
