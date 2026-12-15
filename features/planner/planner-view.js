/* ================================================================
   planner-view.js — 光遇规划器（#/planner）
   数据：skygame-data 1.5.3（Silverfeelin/SkyGame-Data，MIT）
   功能：先祖计算器（240位全先祖，skydata原版）/ 衣柜图鉴 / 花费计算 / 进度备份
   ================================================================ */
import { escapeHtml } from '../../js/i18n.js';
import {
  load, save, hasItem, hasNode, toggleItem, toggleNode, unlockPath, markItemsOwned,
  counts, reset, exportJson, importJson, download,
} from './planner-state.js';
import { EVENT_SCHEDULE, WEEKLY_EVENTS, nextOccurrence, nextWeekly, isoWeekday } from './data/schedule.js';

let root = null;
let token = 0;
let DATA = null;
let itemMap = new Map();
let spiritMap = new Map();
let travelBySpirit = new Map();
let tab = 'spirits';
let filter = 'all';
let closetCat = 'Outfit';
let openSpirit = null;
let openTreeKey = null;   // 先祖详情里选的是哪棵树（null＝本季树）
let calcSet = new Set();
let calcSeason = null;
let seasonIcon = new Map();
let wbFilter = { status: 'all', seasons: [] };
let wbView = 'grid';
let wbPicked = new Set();
let wbPickMode = false;
let wbPop = null;
let wbOutfitSet = null;
let wbPopPick = false;

const T = (zh, en) => zh;

const TYPE_LABEL = {
  Regular: '常驻', Season: '季节', Guide: '向导', Elder: '长老', Event: '活动', Special: '特殊',
};

const CAT_LABEL = {
  Outfit: '服装', OutfitShoes: '服装+鞋', Shoes: '鞋', Mask: '面具', 'FaceAccessory': '面部饰品',
  Hair: '发型', HairAccessory: '发饰', HeadAccessory: '头饰', Necklace: '项链', Cape: '斗篷',
  Prop: '道具', Held: '手持', Furniture: '家具', Music: '乐器', Emote: '动作', Stance: '姿势',
};

const STYLE_ID = 'planner-styles';
function injectStyle() {
  if (!document.getElementById(STYLE_ID)) {
    const l = document.createElement('link');
    l.id = STYLE_ID; l.rel = 'stylesheet';
    l.href = new URL('../../css/planner.css', import.meta.url).href;
    document.head.appendChild(l);
  }
  if (!document.getElementById('planner-wardrobe-styles')) {
    const l2 = document.createElement('link');
    l2.id = 'planner-wardrobe-styles'; l2.rel = 'stylesheet';
    l2.href = new URL('../../css/planner-wardrobe.css', import.meta.url).href;
    document.head.appendChild(l2);
  }
  if (!document.getElementById('planner-seasons-styles')) {
    const l3 = document.createElement('link');
    l3.id = 'planner-seasons-styles'; l3.rel = 'stylesheet';
    l3.href = new URL('../../css/planner-seasons.css', import.meta.url).href;
    document.head.appendChild(l3);
  }
}

async function loadData() {
  if (DATA) return DATA;
  const [items, trees, spirits, traveling, seasons, names, icons, sources, layouts, sprites] = await Promise.all([
    import('./data/items.js'),
    import('./data/trees.js'),
    import('./data/spirits.js'),
    import('./data/traveling.js'),
    import('./data/seasons.js'),
    import('./data/names.js'),
    import('./data/icons.js'),
    import('./data/sources.js'),
    import('./data/layouts.js'),
    import('./data/sprites.js'),
  ]);
  DATA = {
    items: items.CLOSET_ITEMS,
    trees: trees.SPIRIT_TREES,
    spirits: spirits.SPIRITS,
    traveling: traveling.TRAVELING,
    seasons: seasons.SEASONS,
    names: names.ITEM_NAMES,
    icons: icons.ITEM_ICONS,
    seasonOf: sources.ITEM_SEASON,
    layouts: layouts.TREE_LAYOUT,
    sprites: sprites.ITEM_SPRITE,
    seasonSprite: sprites.SEASON_SPRITE,
    spiritSprite: sprites.SPIRIT_SPRITE,
    spiritSpriteRows: sprites.SPIRIT_SPRITE_ROWS,
    seasonSpriteRows: sprites.SEASON_SPRITE_ROWS,
  };
  seasonIcon = new Map(DATA.seasons.map(x => [x.g, x.i]));
  itemMap = new Map(DATA.items.map(i => [i.g, i]));
  spiritMap = new Map(DATA.spirits.map(s => [s.g, s]));
  travelBySpirit = new Map();
  DATA.traveling.forEach(t => {
    if (!travelBySpirit.has(t.s)) travelBySpirit.set(t.s, []);
    travelBySpirit.get(t.s).push(t);
  });
  return DATA;
}

export function mount(container, sub) {
  injectStyle();
  root = container;
  const my = ++token;
  container.innerHTML = `<div class="pl-wrap"><div class="pl-loading"><span class="pl-spin"></span>正在读取光遇数据…</div></div>`;
  loadData().then(() => {
    if (my !== token || !root) return;
    if (sub === 'closet') tab = 'closet';
    else if (sub === 'calc') tab = 'calc';
    else if (sub === 'backup') tab = 'backup';
    render();
  }).catch(err => {
    if (my !== token || !root) return;
    root.innerHTML = `<div class="pl-wrap"><p class="pl-err">数据加载失败：${escapeHtml(String(err && err.message || err))}</p></div>`;
  });
}

export function unmount() { token++; root = null; }

export function title() { return '规划器'; }

function el() { return root && root.querySelector('.pl-wrap'); }

const flatCache = new Map();
/** 把两种树形态（嵌套 root / 分层 layers）统一成 [{g,i,cost,t,prev}] */
function flatTree(tree) {
  if (!tree) return [];
  if (flatCache.has(tree)) return flatCache.get(tree);
  const out = [];
  if (tree.layers) {
    let prev = [];
    tree.layers.forEach(layer => {
      layer.forEach(n => out.push({ g: n.g, i: n.i, cost: n.cost, t: n.t, prev: prev.slice() }));
      prev = prev.concat(layer.map(n => n.g));
    });
  } else if (tree.root) {
    const walk = (n, prev) => {
      out.push({ g: n.g, i: n.i, cost: n.cost, t: n.t, prev });
      const now = prev.concat(n.g);
      (n.k || []).forEach(k => walk(k, now));
    };
    walk(tree.root, []);
  }
  flatCache.set(tree, out);
  return out;
}
const spiritFlat = s => (s && s.tree ? flatTree(DATA.trees[s.tree]) : []);

function costOf(node) {
  const c = node.cost || {};
  const parts = [];
  if (c.c) parts.push(`<span class="pl-c c">${c.c} 蜡烛</span>`);
  if (c.ac) parts.push(`<span class="pl-c ac">${c.ac} 升华</span>`);
  if (c.sc) parts.push(`<span class="pl-c ec">${c.sc} 季节蜡烛</span>`);
  if (c.ec) parts.push(`<span class="pl-c sc">${c.ec} 活动蜡烛</span>`);
  if (c.h) parts.push(`<span class="pl-c h">${c.h} 爱心</span>`);
  return parts.join('');
}

function itemName(g) {
  const it = itemMap.get(g);
  if (it) return it.n;
  const n = DATA && DATA.names ? DATA.names[g] : null;
  return n || g;
}
const IMG_BASE = new URL('./img/', import.meta.url).href;
function imgUrl(x) {
  if (!x) return '';
  const v = String(x);
  if (v.startsWith('http')) return v;
  // 站内相对路径（如 assets/season-gathering/xxx.webp）直接按站点根解析
  if (v.startsWith('assets/')) return new URL('../../' + v, import.meta.url).href;
  // 只认打包进来的 hash 文件名，避免把原始 wikia 文件名当本地路径
  return /\.webp$/.test(v) ? IMG_BASE + v : '';
}

const REAL_TYPES = new Set(['Cape','Hair','Mask','Outfit','OutfitShoes','Shoes','HairAccessory',
  'FaceAccessory','Necklace','HeadAccessory','Prop','Held','Music','Furniture','PlaceableProp','Stance']);
function nodeIcon(g) {
  if (!g) return '';
  const it = itemMap.get(g);
  if (it && it.i) return it.i;
  return (DATA && DATA.icons && DATA.icons[g]) || '';
}

/* ---------------- 渲染 ---------------- */

function updateStat() {
  const r = el();
  const s = r && r.querySelector('.pl-stat');
  if (!s) return;
  const c = counts();
  s.textContent = `已解锁 ${c.items} 件 · ${c.nodes} 个节点`;
}

function render() {
  const r = el();
  if (!r) return;
  const c = counts();
  r.innerHTML = `
    <header class="pl-head">
      <div class="pl-title-row">
        <h1 class="pl-h1">规划器</h1>
        <span class="pl-stat">已解锁 ${c.items} 件 · ${c.nodes} 个节点</span>
      </div>
      <nav class="pl-tabs">
        ${tabBtn('today', '今日')}
        ${tabBtn('spirits', '先祖计算器')}
        ${tabBtn('seasons', '四季')}
        ${tabBtn('closet', '衣柜图鉴')}
        ${tabBtn('calc', '花费计算')}
        ${tabBtn('backup', '进度备份')}
      </nav>
    </header>
    <div class="pl-body"></div>`;
  clearTodayTimer();
  r.querySelectorAll('.pl-tab').forEach(b => b.addEventListener('click', () => {
    tab = b.dataset.tab; openSpirit = null; render();
  }));
  if (tab === 'today') renderToday();
  else if (tab === 'spirits') renderSpiritCalc();
  else if (tab === 'seasons') renderSeasons();
  else if (tab === 'closet') renderCloset();
  else if (tab === 'calc') renderCalc();
  else renderBackup();
}

/* 先祖计算器：直接替代原复刻先祖页，嵌入 season-calc 的 skydata 原版（240位全先祖） */
let spiritCalcResize = null;
function fitSpiritCalcFrame(frame) {
  if (!frame || !frame.isConnected) return;
  const top = frame.getBoundingClientRect().top;
  frame.style.height = Math.max(420, window.innerHeight - top - 76) + 'px';
}
function renderSpiritCalc() {
  const body = el().querySelector('.pl-body');
  body.innerHTML = `<iframe src="features/season-calc/skydata/spirit.html" title="先祖计算器"
    style="width:100%;height:calc(100dvh - 230px);min-height:420px;border:0;display:block;border-radius:12px;background:#fff"></iframe>`;
  const frame = body.querySelector('iframe');
  requestAnimationFrame(() => fitSpiritCalcFrame(frame));
  setTimeout(() => fitSpiritCalcFrame(frame), 1300);
  if (spiritCalcResize) window.removeEventListener('resize', spiritCalcResize);
  spiritCalcResize = () => fitSpiritCalcFrame(frame);
  window.addEventListener('resize', spiritCalcResize);
}

function tabBtn(id, label) {
  return `<button class="pl-tab${tab === id ? ' is-on' : ''}" data-tab="${id}">${label}</button>`;
}

/* 先祖の顔アイコンも1枚のスプライトから */
function spiritFace(guid) {
  const e = DATA.spiritSprite && DATA.spiritSprite[guid];
  if (!e) return '';
  const [col, row] = e;
  const rows = DATA.spiritSpriteRows || 1;
  const url = new URL('./img/sprite/spirits.webp', import.meta.url).href;
  const x = col * (100 / 11);
  const y = rows > 1 ? row * (100 / (rows - 1)) : 0;
  return `<i class="pl-face" style="background-image:url('${url}');background-position:${x.toFixed(2)}% ${y.toFixed(2)}%"></i>`;
}

/* 季節バッジも1枚のスプライトから */
function seasonBadge(guid) {
  const e = DATA.seasonSprite && DATA.seasonSprite[guid];
  if (!e) return '';
  const [col, row] = e;
  const rows = DATA.seasonSpriteRows || 1;
  const url = new URL('./img/sprite/seasons.webp', import.meta.url).href;
  const x = col * (100 / 11);
  const y = rows > 1 ? row * (100 / (rows - 1)) : 0;
  return `<i class="sz-badge-art" style="background-image:url('${url}');background-position:${x.toFixed(2)}% ${y.toFixed(2)}%"></i>`;
}

/* スプライトに無い新シーズン（例：Gathering）は単体アイコンをそのまま使う */
function seasonBadgeImg(x) {
  const u = imgUrl(x);
  return u ? `<img class="sz-badge-img" src="${u}" alt="">` : '';
}
function seasonBadgeOr(x, guid) { return seasonBadge(guid) || seasonBadgeImg(x); }

/* アイコンはスプライト1枚から切り出す（1カテゴリ＝1リクエストで済む） */
function spriteStyle(guid) {
  const e = DATA.sprites && DATA.sprites[guid];
  if (!e) {
    // スプライト未収録（例：新シーズンの單体アイコン）は単体画像で表示する
    const it = itemMap.get(guid);
    const u = it && it.i ? imgUrl(it.i) : '';
    return u ? `<i class="wb-art" style="background-image:url('${u}');background-size:contain;background-position:center"></i>` : '';
  }
  const [file, col, row, rows] = e;
  const url = new URL('./img/sprite/' + file, import.meta.url).href;
  const x = col * (100 / 11);
  const y = rows > 1 ? row * (100 / (rows - 1)) : 0;
  return `<i class="wb-art" style="background-image:url('${url}');background-position:${x.toFixed(2)}% ${y.toFixed(2)}%"></i>`;
}

/* 大量アイコンを一度に投げると GitHub Pages が 503 を返すので、少しずつ流し込む */
const imgQueue = { timer: null, list: [] };

function pumpImages(scope, size = 6, delay = 110) {
  const imgs = [...scope.querySelectorAll('img[data-src]')];
  const bgs = [...scope.querySelectorAll('[data-bg]')];
  let i = 0;
  const step = () => {
    imgs.slice(i, i + size).forEach(im => {
      const src = im.getAttribute('data-src');
      if (src) { im.src = src; im.removeAttribute('data-src'); }
    });
    bgs.slice(i, i + size).forEach(bx => {
      const bg = bx.getAttribute('data-bg');
      if (bg) { bx.style.setProperty('--sz-img', `url('${bg}')`); bx.removeAttribute('data-bg'); }
    });
    i += size;
    if (i < imgs.length || i < bgs.length) imgQueue.timer = setTimeout(step, delay);
  };
  if (imgQueue.timer) clearTimeout(imgQueue.timer);
  step();
}

/* ---------------- 今日 ---------------- */

const HOUR = 3600e3;
const DAY_MS = 86400e3;
let todayTimer = null;

function clearTodayTimer() {
  if (todayTimer) { clearInterval(todayTimer); todayTimer = null; }
}

/* 每日重置：UTC 00:00 */
function nextUtcMidnight(now = Date.now()) {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0);
}

/* 伊甸重置：每周日 UTC 00:00 */
function nextEdenReset(now = Date.now()) {
  const d = new Date(now);
  let ahead = (7 - d.getUTCDay()) % 7;
  if (ahead === 0) ahead = 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + ahead, 0, 0, 0);
}

/* 限时事件：相位取自游戏事件表（base_time + when），每 2 小时一轮 */
function fmtSpan(ms) {
  if (ms <= 0) return '00:00:00';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = n => String(n).padStart(2, '0');
  return d > 0 ? `${d}天 ${p(h)}:${p(m)}:${p(sec)}` : `${p(h)}:${p(m)}:${p(sec)}`;
}

function fmtClock(ms) {
  const d = new Date(ms);
  const p = n => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function fmtUtcClock(ms) {
  const d = new Date(ms);
  const p = n => String(n).padStart(2, '0');
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

/* 当天在季节内的那个 */
function currentSeason() {
  const now = Date.now();
  return DATA.seasons.find(s => {
    const a = Date.parse(`${s.d}T00:00:00Z`);
    const b = Date.parse(`${s.e}T23:59:59Z`);
    return a <= now && now <= b;
  }) || null;
}

/* UTC 时间戳 → 「今天 16:00」/「12-14 16:00」（按 UTC+8） */
function fmtCst(ms) {
  const d = new Date(ms + 8 * 3600e3);
  const now = new Date(Date.now() + 8 * 3600e3);
  const hm = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  const day = d.toISOString().slice(0, 10);
  if (day === now.toISOString().slice(0, 10)) return `今天 ${hm}`;
  if (day === new Date(now.getTime() + 864e5).toISOString().slice(0, 10)) return `明天 ${hm}`;
  return `${day.slice(5)} ${hm}`;
}

/* 复刻先祖：周四 16:00（UTC+8）来、周一 16:00 走，两周一轮 */
function nextTraveling() {
  if (!DATA.traveling.length) return null;
  const now = Date.now();
  const cycle = 14 * DAY_MS;
  const stay = 4 * DAY_MS;
  const list = DATA.traveling.slice().sort((a, b) => (a.d < b.d ? 1 : -1));
  // 周四 16:00（UTC+8）= 08:00Z 来，周一 16:00 走
  const starts = list.map(t => ({ t, ms: Date.parse(`${t.d}T08:00:00Z`) })).filter(x => !Number.isNaN(x.ms));

  // 正在复刻中（周四到周一这四天）
  const on = starts.find(x => x.ms <= now && now < x.ms + stay);
  const spiritOf = x => DATA.spirits.find(v => v.g === x.t.s);

  if (on) return { ongoing: true, start: on.ms, end: on.ms + stay, target: on.ms + stay, spirit: spiritOf(on) };

  // 下一次：从最后一期起按 14 天往后推
  const first = starts[0];
  if (!first) return null;
  let next = first.ms;
  while (next <= now) next += cycle;
  const rt = { ...first.t, d: new Date(next).toISOString().slice(0, 10) };
  return { ongoing: false, start: next, end: next + stay, target: next, spirit: spiritOf(first), nextEntry: rt };
}

function renderToday() {
  clearTodayTimer();
  const body = el().querySelector('.pl-body');
  const season = currentSeason();
  const tv = nextTraveling();
  const seasonEnd = season ? Date.parse(`${season.e}T23:59:59Z`) : null;

  body.innerHTML = `
    <section class="td">
      <div class="td-clocks">
        <div class="td-clock">
          <span class="td-clock-k">本地时间</span>
          <b class="td-clock-v" data-clk="local">--:--:--</b>
        </div>
        <div class="td-clock">
          <span class="td-clock-k">游戏时间 · UTC</span>
          <b class="td-clock-v" data-clk="utc">--:--:--</b>
        </div>
      </div>

      <div class="td-grid">
        <article class="td-card is-main">
          <span class="td-k">每日重置</span>
          <b class="td-v" data-cd="daily">--:--:--</b>
          <span class="td-sub">每日任务、大蜡烛、季蜡刷新</span>
        </article>
        <article class="td-card">
          <span class="td-k">伊甸重置</span>
          <b class="td-v" data-cd="eden">--</b>
          <span class="td-sub">每周日 00:00 UTC</span>
        </article>
        <article class="td-card">
          <span class="td-k">本季剩余</span>
          <b class="td-v" data-cd="season">--</b>
          <span class="td-sub">${season ? `${escapeHtml(season.n)} · 至 ${escapeHtml(season.e)}` : '没有进行中的季节'}</span>
        </article>
        <article class="td-card">
          <span class="td-k">复刻先祖</span>
          <b class="td-v" data-cd="travel">--</b>
          <span class="td-sub">${tv ? (tv.ongoing
            ? `进行中 · ${tv.spirit && tv.spirit.n ? escapeHtml(tv.spirit.n) : ''} · ${fmtCst(tv.end)} 走`
            : `下次 ${new Date(tv.start).toISOString().slice(0, 10)}${tv.spirit && tv.spirit.n ? ` · ${escapeHtml(tv.spirit.n)}（预估）` : ''} · 两周一轮`) : '暂无记录'}</span>
        </article>
      </div>

      <h2 class="td-h2">限时事件</h2>
      <div class="td-events">
${EVENT_SCHEDULE.map(e => `        <article class="td-event">
          <span class="td-event-name">${escapeHtml(e.n)}</span>
          <b class="td-v" data-cd="${e.k}">--</b>
          <span class="td-sub" data-at="${e.k}">${escapeHtml(e.note)}</span>
        </article>`).join('\n')}
${WEEKLY_EVENTS.map(w => `        <article class="td-event">
          <span class="td-event-name">${escapeHtml(w.n)}</span>
          <b class="td-v" data-cd="${w.k}">--</b>
          <span class="td-sub">${escapeHtml(w.note)}</span>
        </article>`).join('\n')}
      </div>
      <p class="td-note">时点对齐 <a href="https://sky-clock.netlify.app/" target="_blank" rel="noreferrer">Sky Clock</a> 的事件表：间歇泉偶数小时 :05、奶奶 :35、圣岛龟 :50，滑冰场周五~周日奇数小时整点；巢穴日落每小时 :40，极光音乐会偶数小时 :10，烟花节周一每 4 小时一次。全部按 UTC 计。</p>
    </section>`;

  const tick = () => {
    const now = Date.now();
    const loc = body.querySelector('[data-clk="local"]');
    const utc = body.querySelector('[data-clk="utc"]');
    if (loc) loc.textContent = fmtClock(now);
    if (utc) utc.textContent = fmtUtcClock(now);
    const set = (k, ms) => {
      body.querySelectorAll(`[data-cd="${k}"]`).forEach(x => { x.textContent = fmtSpan(ms); });
    };
    set('daily', nextUtcMidnight(now) - now);
    set('eden', nextEdenReset(now) - now);
    for (const e of EVENT_SCHEDULE) {
      const at = nextOccurrence(e, now);
      set(e.k, at - now);
      const sub = body.querySelector(`[data-at="${e.k}"]`);
      if (!sub) continue;
      const d = new Date(at);
      const hh = String(d.getUTCHours()).padStart(2, '0');
      const mm = String(d.getUTCMinutes()).padStart(2, '0');
      const sameDay = d.toISOString().slice(0, 10) === new Date(now).toISOString().slice(0, 10);
      if (!e.days) {
        sub.textContent = `下一场 ${hh}:${mm}${sameDay ? '' : ' 明天'} UTC · ${e.note}`;
      } else if (e.days.includes(isoWeekday(now))) {
        sub.textContent = `下一场 ${hh}:${mm} UTC · ${e.note}`;
      } else {
        const wd = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'][isoWeekday(at)];
        sub.textContent = `今天没有 · 下次 ${wd} ${hh}:${mm} UTC`;
      }
    }
    for (const w of WEEKLY_EVENTS) {
      const at = nextWeekly(w, now);
      set(w.k, at - now);
    }
    if (seasonEnd) set('season', seasonEnd - now);
    if (tv) set('travel', tv.target - now);
  };
  tick();
  todayTimer = setInterval(tick, 1000);

  if (tv && tv.spirit) {
    body.querySelectorAll('.td-card')[3].addEventListener('click', () => {
      openSpirit = tv.spirit.g; tab = 'spirits'; render();
    });
  }
}

/* ---------------- 四季 ---------------- */

function seasonQuarter(s) {
  const m = parseInt((s.d || '').slice(5, 7), 10);
  return m ? Math.floor((m - 1) / 3) + 1 : null;
}

function renderSeasons() {
  const body = el().querySelector('.pl-body');
  // 開幕の季節から順に並べる（古い→新しい）
  const ordered = DATA.seasons.slice().sort((a, b) => {
    if (!a.d) return 1;               // 日期还没公布的新赛季放最后
    if (!b.d) return -1;
    return a.d < b.d ? -1 : a.d > b.d ? 1 : 0;
  });
  const dated = ordered.filter(s => s.d);
  const undated = ordered.filter(s => !s.d);
  const years = [...new Set(dated.map(s => s.y || 0))].sort((a, b) => a - b);
  const free = s => DATA.spirits.filter(x => (s.sp || []).includes(x.g) && DATA.trees[x.tree]);
  const prog = s => {
    let total = 0, got = 0;
    free(s).forEach(x => { const f = flatTree(DATA.trees[x.tree]); total += f.length; got += f.filter(n => hasNode(n.g)).length; });
    return { total, got };
  };

  body.innerHTML = `
    <section class="sz">
      <p class="sz-lead">浏览《光遇》的每一个赛季——过去、现在和即将到来的。打开一个赛季，即可查看其精灵树、外观和进度。</p>

      <div class="sz-jump">
        <h2 class="sz-jump-title">跳转至本季</h2>
        <div class="sz-jump-grid">
          ${ordered.map((s, i) => `<button class="sz-jump-cell" data-go="${s.g}" title="${escapeHtml(s.n)}">
            ${seasonBadgeOr(s.i, s.g)}
            <span class="sz-jump-n">${i + 1}</span>
          </button>`).join('')}
        </div>
      </div>

      ${years.map(y => `
        <h2 class="sz-year">${y}</h2>
        <div class="sz-cards">
          ${dated.filter(s => (s.y || 0) === y).map(s => {
            const no = ordered.indexOf(s) + 1;
            const q = seasonQuarter(s);
            const p = prog(s);
            const pct = p.total ? Math.round(p.got / p.total * 100) : 0;
            const cov = s.cov ? imgUrl(s.cov) : null;
            const bg = cov || imgUrl(s.i) || '';
            return `<article class="sz-card${cov ? ' has-cover' : ''}" data-g="${s.g}" id="sz-${s.g}"${bg ? ` data-bg="${escapeHtml(bg)}"` : ''}>
              <div class="sz-cover">
                <span class="sz-badge">${seasonBadgeOr(s.i, s.g)}</span>
              </div>
              <div class="sz-meta">
                <span class="sz-kicker">第${no}季${s.y ? ` · ${s.y}年第${['一','二','三','四'][q - 1] || '一'}季度` : ''}</span>
                <h3 class="sz-name">${escapeHtml(s.n)}</h3>
                <span class="sz-date">${s.d ? `${escapeHtml(s.d)} → ${escapeHtml(s.e || '')}` : '日期未公布 · 官方还没发'}</span>
                <span class="sz-bar"><i style="width:${pct}%"></i></span>
                <span class="sz-prog">${p.got} / ${p.total} 节点 · ${free(s).length} 先祖</span>
              </div>
            </article>`;
          }).join('')}
        </div>`).join('')}
      ${undated.length ? `
        <h2 class="sz-year">测试中·待公布</h2>
        <div class="sz-cards">
          ${undated.map(s => {
            const no = ordered.indexOf(s) + 1;
            const cover = s.cov ? imgUrl(s.cov) : '';
            return `<article class="sz-card${cover ? ' has-cover' : ''}" data-g="${s.g}" id="sz-${s.g}"${cover ? ` data-bg="${escapeHtml(cover)}"` : ` data-bg="${escapeHtml(imgUrl(s.i) || '')}"`}>
              <div class="sz-cover"><span class="sz-badge">${seasonBadgeOr(s.i, s.g)}</span></div>
              <div class="sz-meta">
                <span class="sz-kicker">第${no}季 · ${s.beta ? '测试中' : '新赛季'}</span>
                <h3 class="sz-name">${escapeHtml(s.n)}</h3>
                <span class="sz-date">${s.beta ? `测试服已开测（Beta ${escapeHtml(s.beta)}）· 正式日期未公布` : '日期未公布 · 官方还没发'}</span>
                <span class="sz-prog">${s.beta ? '先祖与兑换树整理中' : '先祖与兑换树待公开'}</span>
              </div>
            </article>`;
          }).join('')}
        </div>` : ''}
    </section>`;

  pumpImages(body, 4, 160);
  body.querySelectorAll('.sz-jump-cell').forEach(b => b.addEventListener('click', () => {
    const t = body.querySelector(`#sz-${b.dataset.go}`);
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  body.querySelectorAll('.sz-card').forEach(c => c.addEventListener('click', () => {
    openSpirit = null; tab = 'spirits';
    const first = free({ sp: (DATA.seasons.find(x => x.g === c.dataset.g) || {}).sp || [] })[0];
    if (first) openSpirit = first.g;
    render();
  }));
}

/* ---------------- 先祖 ---------------- */

function renderSpirits() {
  const body = el().querySelector('.pl-body');
  if (openSpirit) return renderTree(body, openSpirit);

  const chips = [
    ['all', '全部'], ['Regular', '常驻'], ['Season', '季节'], ['Guide', '向导'], ['Elder', '长老'],
    ['traveling', '有过复刻'],
  ];
  const list = DATA.spirits.filter(s => {
    // 兑换树の無い精霊（IAPショップ・イベントスタッフ等）は載せない
    if (!(s.tree && DATA.trees[s.tree]) && !s.chart) return false;
    if (filter === 'all') return true;
    if (filter === 'traveling') return travelBySpirit.has(s.g);
    return s.t === filter;
  });

  body.innerHTML = `
    <div class="pl-chips">${chips.map(([k, v]) =>
      `<button class="pl-chip${filter === k ? ' is-on' : ''}" data-f="${k}">${v}</button>`).join('')}</div>
    <div class="pl-chips pl-bulk">
      <button class="pl-chip pl-chip-bulk" data-bulk="all">一键全选这 ${list.length} 位</button>
      <button class="pl-chip" data-bulk="none">取消全选</button>
    </div>
    <div class="pl-grid pl-spirits">
      ${list.map(s => {
        const tree = s.tree ? DATA.trees[s.tree] : null;
        if (s.chart && !tree) {
          const tr0 = travelBySpirit.get(s.g);
          return `<button class="pl-spirit" data-g="${s.g}">
            <span class="pl-simg">${imgUrl(s.img) ? `<img src="${imgUrl(s.img)}" alt="${escapeHtml(s.n)}" loading="lazy">` : '<span class="pl-noimg"></span>'}</span>
            <span class="pl-sname">${escapeHtml(s.n || s.g)}</span>
            <span class="pl-smeta">${TYPE_LABEL[s.t] || s.t || ''} · 汇聚季</span>
            <span class="pl-bar"><i style="width:0%"></i></span>
            <span class="pl-prog">攻略图 · 节点待录入</span>
          </button>`;
        }
        const total = tree ? countNodes(tree) : 0;
        const got = tree ? countOwned(tree) : 0;
        const pct = total ? Math.round(got / total * 100) : 0;
        const tr = travelBySpirit.get(s.g);
        return `<button class="pl-spirit" data-g="${s.g}">
          <span class="pl-simg">${imgUrl(s.img) ? `<img src="${imgUrl(s.img)}" alt="${escapeHtml(s.n)}" loading="lazy">` : (spiritFace(s.g) || '<span class="pl-noimg"></span>')}</span>
          <span class="pl-sname">${escapeHtml(s.n || s.g)}</span>
          <span class="pl-smeta">${TYPE_LABEL[s.t] || s.t || ''}${tr ? ` · 复刻 ${tr.length} 次` : ''}</span>
          <span class="pl-bar"><i style="width:${pct}%"></i></span>
          <span class="pl-prog">${got}/${total}</span>
        </button>`;
      }).join('')}
    </div>`;

  pumpImages(body);
  body.querySelectorAll('.pl-chip[data-f]').forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.f; renderSpirits();
  }));
  // 一键全选 / 取消全选：作用于当前筛选出来的先祖（每棵树的整条路径都点上）
  body.querySelectorAll('[data-bulk]').forEach(b => b.addEventListener('click', () => {
    const guids = list.map(s => DATA.trees[s.tree]).filter(Boolean)
      .flatMap(tree => flatTree(tree).map(n => n.g));
    if (b.dataset.bulk === 'all') {
      list.forEach(s => { const t = DATA.trees[s.tree]; if (t) unlockPath(flatTree(t).map(n => n.g)); });
    } else {
      guids.forEach(g => { if (hasNode(g)) toggleNode(g); });
    }
    renderSpirits(); updateStat();
  }));
  body.querySelectorAll('.pl-spirit').forEach(b => b.addEventListener('click', () => {
    openSpirit = b.dataset.g; openTreeKey = null; renderSpirits();
  }));
}

function countNodes(tree) { return flatTree(tree).length; }
function countOwned(tree) { return flatTree(tree).filter(n => hasNode(n.g)).length; }

function renderTree(body, spiritGuid) {
  const s = spiritMap.get(spiritGuid);
  if (s && s.chart && !(s.tree && DATA.trees[s.tree])) {
    body.innerHTML = `
      <div class="pl-tree-head">
        <button class="pl-back" data-act="back">← 返回</button>
        <div class="pl-tree-title"><strong>${escapeHtml(s.n)}</strong><span>${TYPE_LABEL[s.t] || ''} · Season of Gathering</span></div>
      </div>
      <div class="tr-chart"><img src="${s.chart}" alt="${escapeHtml(s.n)} 兑换树"></div>`;
    body.querySelector('[data-act="back"]').addEventListener('click', () => { openSpirit = null; openTreeKey = null; renderSpirits(); });
    return;
  }
  const tr = travelBySpirit.get(spiritGuid);
  const baseKey = s && s.tree;
  const travels = (tr || []).slice().sort((a, b) => (a.d < b.d ? 1 : -1));
  const pick = openTreeKey && DATA.layouts[openTreeKey] ? openTreeKey : baseKey;
  const lay = pick ? DATA.layouts[pick] : null;
  const treeObj = pick ? DATA.trees[pick] : null;
  const pickDate = travels.find(t => t.t === pick);
  const treeGuids = treeObj ? flatTree(treeObj).map(n => n.g) : [];
  const ownedCount = treeGuids.filter(g => hasNode(g)).length;
  const bulkBar = treeGuids.length ? `
      <div class="tr-bulk">
        <button class="pl-chip${ownedCount === treeGuids.length ? ' is-on' : ''}" data-bulk="all">一键全选整棵（${ownedCount}/${treeGuids.length}）</button>
        <button class="pl-chip" data-bulk="none">取消全选</button>
      </div>` : '';
  const treeChips = travels.length ? `
      <div class="pl-tree-switch">
        <button class="pl-chip${pick === baseKey ? ' is-on' : ''}" data-tree="${baseKey}">本季树</button>
        ${travels.slice(0, 3).map(t => `<button class="pl-chip${pick === t.t ? ' is-on' : ''}" data-tree="${t.t}">复刻树 ${escapeHtml(t.d)}</button>`).join('')}
      </div>` : '';
  body.innerHTML = `
    <div class="pl-tree-head">
      <button class="pl-back" data-act="back">← 返回</button>
      <div class="pl-tree-title">
        <strong>${escapeHtml(s ? s.n : spiritGuid)}</strong>
        <span>${TYPE_LABEL[s && s.t] || ''}${tr ? ` · 复刻 ${tr.length} 次` : ''}${pickDate ? ` · 复刻 ${escapeHtml(pickDate.d)}` : ''}</span>
      </div>
    </div>
    ${treeChips}
    ${bulkBar}
    ${lay ? treeGrid(lay, layoutLevels(lay)) : '<p class="pl-empty">这棵树没有数据</p>'}`;

  body.querySelector('[data-act="back"]').addEventListener('click', () => {
    openSpirit = null; openTreeKey = null; renderSpirits();
  });
  body.querySelectorAll('[data-bulk]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.bulk === 'all') unlockPath(treeGuids);
    else treeGuids.forEach(g => { if (hasNode(g)) toggleNode(g); });
    renderSpirits(); updateStat();
  }));
  body.querySelectorAll('[data-tree]').forEach(b => b.addEventListener('click', () => {
    openTreeKey = b.dataset.tree === baseKey ? null : b.dataset.tree;
    renderSpirits();
  }));
  const trEl = body.querySelector('.tr');
  if (trEl) { trEl.dataset.treeReady = '1'; }
  body.querySelectorAll('.tr-node').forEach(b => b.addEventListener('click', () => {
    const g = b.dataset.g;
    if (hasNode(g)) toggleNode(g);
    else unlockPath((b.dataset.prev || '').split(',').filter(Boolean).concat(g));
    renderSpirits(); updateStat();
  }));
  body.querySelectorAll('.pl-add-item').forEach(b => b.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    calcSet.add(b.dataset.g); renderSpirits();
  }));
}

const TREE_CELL = { w: 112, h: 92, box: 56 };

/* 动作节点等级：按连线从根往下数，季节里 1 级已拿，树上从 2 级起 */
function layoutLevels(lay) {
  const m = new Map();
  const parentOf = new Map();
  lay.e.forEach(([x1, y1, x2, y2]) => {
    const p = lay.n.find(n => n.x === x1 && n.y === y1);
    const c = lay.n.find(n => n.x === x2 && n.y === y2);
    if (p && c) parentOf.set(c.g, p);
  });
  lay.n.forEach(n => {
    if (n.t !== 'Emote') return;
    let lv = 0, cur = n;
    while (cur) { if (cur.t === 'Emote') lv += 1; cur = parentOf.get(cur.g); }
    m.set(n.g, lv + 1);
  });
  return m;
}

function emoteLevelMap(tree) {
  const m = new Map();
  if (!tree) return m;
  const walk = (n, lv) => {
    if (!n) return;
    const next = n.t === 'Emote' ? lv + 1 : lv;
    if (n.t === 'Emote') m.set(n.g, next + 1);
    (n.k || []).forEach(c => walk(c, next));
  };
  walk(tree.root || tree, 0);
  return m;
}

function treeGrid(lay, levels) {
  const cols = Math.max(...lay.n.map(n => n.x)) + 1;
  const rows = lay.r || (Math.max(...lay.n.map(n => n.y)) + 1);
  // 和游戏里一致：动作在树根（屏幕底部），越往上越贵
  lay = { ...lay, n: lay.n.map(n => ({ ...n, y: rows - 1 - n.y })),
    e: lay.e.map(([x1, y1, x2, y2]) => [x1, rows - 1 - y1, x2, rows - 1 - y2]) };
  const { w: CW, h: CH, box: BOX } = TREE_CELL;
  const PAD = 30, PADY = 30;
  const W = cols * CW + PAD * 2;
  const H = rows * CH + PADY + 6;

  // 父链 + 动作等级（从根一路数第几个 Emote）
  const prevOf = new Map();
  const parentOf = new Map();
  lay.e.forEach(([x1, y1, x2, y2]) => {
    const parent = lay.n.find(n => n.x === x1 && n.y === y1);
    const child = lay.n.find(n => n.x === x2 && n.y === y2);
    if (!parent || !child) return;
    parentOf.set(child.g, parent);
    prevOf.set(child.g, (prevOf.get(parent.g) || []).concat(parent.g));
  });
  const levelOf = g => (levels && levels.get(g)) || 0;

  const total = { c: 0, h: 0, ac: 0 };
  lay.n.forEach(n => { const c = n.cost || {}; total.c += c.c || 0; total.h += c.h || 0; total.ac += c.ac || 0; });

  const costIcons = (c) => [
    c.sc ? `<span class="tcg sc"><svg><use href="#i-star-candle"></use></svg>${c.sc}</span>` : '',
    c.c ? `<span class="tcg"><svg><use href="#i-candle"></use></svg>${c.c}</span>` : '',
    c.ac ? `<span class="tcg ac"><svg><use href="#i-flame"></use></svg>${c.ac}</span>` : '',
    c.h ? `<span class="tcg h"><svg><use href="#i-heart"></use></svg>${c.h}</span>` : '',
  ].join('');

  const nodes = lay.n.map(n => {
    const got = hasNode(n.g);
    const icon = nodeIcon(n.i);
    const c = n.cost || {};
    const lv = n.t === 'Emote' ? (n.lv || levelOf(n.g)) : 0;
    const left = PAD + n.x * CW + (CW - BOX) / 2;
    const top = PADY + n.y * CH;
    return `<button class="tr-node${got ? ' is-got' : ''}" data-g="${escapeHtml(n.g)}" data-prev="${(prevOf.get(n.g) || []).join(',')}"
      style="left:${left}px;top:${top}px" data-x="${n.x}" data-y="${n.y}">
      ${lv ? `<span class="tr-lv">${lv}级</span>` : ''}
      <span class="tr-art">${icon ? `<img loading="lazy" src="${escapeHtml(imgUrl(icon))}" alt="">` : ''}</span>
      ${Object.keys(c).length ? `<span class="tr-cost">${costIcons(c)}</span>` : ''}
      <span class="tr-name">${escapeHtml(n.n || (n.i ? itemName(n.i) : '节点'))}</span>
    </button>`;
  }).join('');

  const sum = [
    total.c ? `<span class="tcg"><svg><use href="#i-candle"></use></svg>${total.c}</span>` : '',
    total.h ? `<span class="tcg h"><svg><use href="#i-heart"></use></svg>${total.h}</span>` : '',
    total.ac ? `<span class="tcg ac"><svg><use href="#i-flame"></use></svg>${total.ac}</span>` : '',
  ].join('');

  const edgePaths = lay.e.map(([x1, y1, x2, y2]) => {
    const ax = PAD + x1 * CW + CW / 2, bx = PAD + x2 * CW + CW / 2;
    const aTop = PADY + y1 * CH, aBottom = aTop + BOX;
    const bTop = PADY + y2 * CH, bBottom = bTop + BOX;
    return bTop < aTop
      ? `<path d="M${ax} ${aTop - 4} L${bx} ${bBottom + 3}" />`
      : `<path d="M${ax} ${aBottom + 3} L${bx} ${bTop - 4}" />`;
  }).join('');

  return `<div class="tr-wrap">
    <div class="tr" style="width:${W}px;height:${H}px">
      <svg class="tr-lines" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${edgePaths}</svg>
      ${nodes}
    </div>
    ${sum ? `<div class="tr-sum">总计 ${sum}</div>` : ''}
  </div>`;
}

function drawEdges(container, lay) {
  const svg = container.querySelector('.tr-lines');
  if (!svg) return;
  const { w: CW, h: CH, box: BOX } = TREE_CELL;
  const PAD = 30, PADY = 30;
  const at = (x, y) => ({ cx: PAD + x * CW + CW / 2, top: PADY + y * CH, bottom: PADY + y * CH + BOX });
  const rows = lay.r || (Math.max(...lay.n.map(n => n.y)) + 1);
  const fy = y => rows - 1 - y;
  svg.innerHTML = lay.e.map(([x1, y1, x2, y2]) => {
    const a = at(x1, fy(y1)), b = at(x2, fy(y2));
    // 子节点在上：从父节点顶边连到子节点底边；子节点在下则相反
    return b.cx === a.cx && b.top < a.top
      ? `<path d="M${a.cx} ${a.top - 4} L${b.cx} ${b.bottom + 3}" />`
      : `<path d="M${a.cx} ${a.bottom + 3} L${b.cx} ${b.top - 4}" />`;
  }).join('');
}

function renderLayers(tree) {
  return `<div class="pl-layers">${tree.layers.map((layer, li) => `
    <div class="pl-layer">
      <span class="pl-layer-no">第 ${li + 1} 层</span>
      <div class="pl-layer-row">
        ${layer.map(n => {
          const got = hasNode(n.g);
          const real = REAL_TYPES.has(n.t || '');
          return `<div class="pl-lnode${got ? ' is-got' : ''}" data-g="${n.g}">
            ${nodeIcon(n.i) ? `<img class="pl-ln-img" loading="lazy" src="${escapeHtml(imgUrl(nodeIcon(n.i)))}" alt="">` : ''}
            <span class="pl-ln-name">${escapeHtml(n.n || (n.i ? itemName(n.i) : '节点'))}</span>
            <span class="pl-ln-cost">${costOf(n) || '<em>免费</em>'}</span>
            ${real ? `<button class="pl-add-item" data-g="${n.i}">+</button>` : ''}
          </div>`;
        }).join('')}
      </div>
    </div>`).join('')}</div>`;
}

function treeHtml(node, depth, path) {
  const here = path.concat(node.g);
  const checked = hasNode(node.g);
  const hasKids = node.k && node.k.length;
  const item = node.i && node.i !== 'PLACEHOLDER';
  const real = item && REAL_TYPES.has(node.t || '');
  const tag = node.t && !real ? `<em class="pl-ntag">${escapeHtml(node.t)}</em>` : '';
  return `<div class="pl-node${checked ? ' is-got' : ''}${depth > 0 ? ' has-line' : ''}" style="--d:${depth}">
    <label class="pl-node-row">
      <input type="checkbox" class="pl-node-cb" data-path='${JSON.stringify(here)}' ${checked ? 'checked' : ''}>
      ${item && nodeIcon(node.i) ? `<img class="pl-node-img" loading="eager" src="${escapeHtml(imgUrl(nodeIcon(node.i)))}" alt="">` : '<span class="pl-node-img"></span>'}
      <span class="pl-node-name">${escapeHtml(item ? itemName(node.i) : '节点')}${tag}</span>
      <span class="pl-node-cost">${costOf(node)}</span>
      ${real ? `<button class="pl-add-item" data-g="${node.i}" title="加入计算">+</button>` : ''}
    </label>
    ${hasKids ? node.k.map(k => treeHtml(k, depth + 1, here)).join('') : ''}
  </div>`;
}

/* ---------------- 衣柜 ---------------- */

const WB_ORDER = [
  ['Hair','发型','i-person'], ['HairAccessory','发饰','i-hanger'], ['HeadAccessory','头饰','i-crown'],
  ['Mask','面具','i-masks'], ['FaceAccessory','面饰','i-person'], ['Necklace','项链','i-heart'],
  ['Outfit','衣服','i-hanger'], ['Shoes','鞋子','i-hanger'], ['OutfitShoes','连体服','i-hanger'],
  ['Cape','斗篷','i-hanger'], ['Music','乐器','i-music-note'], ['Held','手持物','i-candle'],
  ['Prop','道具','i-gem'], ['Furniture','家具','i-building'], ['Emote','动作','i-person'],
  ['Stance','站姿','i-person'], ['Call','叫声','i-bell'], ['Spell','魔法','i-gem'],
];

const WB_STATUS = [['all', '全部'], ['owned', '已拥有'], ['missing', '未拥有']];

function wbFilterCount() {
  return (wbFilter.status !== 'all' ? 1 : 0) + wbFilter.seasons.length;
}

function closetList() {
  let list = DATA.items.filter(i => i.t === closetCat);
  if (wbFilter.status === 'owned') list = list.filter(i => hasItem(i.g));
  else if (wbFilter.status === 'missing') list = list.filter(i => !hasItem(i.g));
  // 「全选」把该类所有季节都点上了 == 没筛季节：不能把没打季节标签的物件（基础款、
  // 活动款、商店款）顺手丢掉，否则全选之后反而少一批（衣服 74 变 36 就是这么来的）
  const catSeasons = new Set(DATA.items.filter(i => i.t === closetCat)
    .map(i => DATA.seasonOf[i.g]).filter(Boolean));
  const coversAll = wbFilter.seasons.length && catSeasons.size &&
    [...catSeasons].every(g => wbFilter.seasons.includes(g));
  if (wbFilter.seasons.length && !coversAll) {
    const set = new Set(wbFilter.seasons);
    list = list.filter(i => set.has(DATA.seasonOf[i.g]));
  }
  return list;
}

function seasonShort(guid) {
  const s = guid ? DATA.seasons.find(x => x.g === guid) : null;
  return s ? (s.sn || s.n || '') : '';
}

function filterPopHtml(seasonPools) {
  return `
    <div class="wb-pop-backdrop" data-act="popclose"></div>
    <div class="wb-pop">
      <div class="wb-pop-sec">
        <span class="wb-pop-t">状态</span>
        <div class="wb-chips">${WB_STATUS.map(([k, v]) =>
          `<button class="wb-chip${wbFilter.status === k ? ' is-on' : ''}" data-st="${k}">${v}</button>`).join('')}</div>
      </div>
      <div class="wb-pop-sec">
        <span class="wb-pop-t">季节</span>
        <div class="wb-chips wb-chips-season">${seasonPools.length ? `
          <button class="wb-chip wb-chip-all" data-act="seaall">全选 ${seasonPools.length}</button>
          <button class="wb-chip wb-chip-all" data-act="seanone">清空</button>` : ''}${seasonPools.length ? seasonPools.map(g => {
          const s = DATA.seasons.find(x => x.g === g) || {};
          const on = wbFilter.seasons.includes(g);
          return `<button class="wb-chip${on ? ' is-on' : ''}" data-sea="${escapeHtml(g)}">${escapeHtml(s.sn || s.n || '')}</button>`;
        }).join('') : '<span class="wb-pop-empty">这个分类没有季节归属</span>'}</div>
      </div>
      <div class="wb-pop-foot">
        <button class="wb-btn" data-act="popclear">清空</button>
        <button class="wb-btn is-primary" data-act="popclose">完成</button>
      </div>
    </div>`;
}

function outfitRoll() {
  const pickOne = t => {
    const pool = DATA.items.filter(i => i.t === t);
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  };
  const body = Math.random() < 0.5 ? pickOne('Outfit') : pickOne('OutfitShoes');
  return ['Hair', 'FaceAccessory'].map(pickOne).concat([body], ['Shoes', 'Cape'].map(pickOne)).filter(Boolean);
}

function outfitPopHtml() {
  if (!wbOutfitSet) wbOutfitSet = outfitRoll();
  return `
    <div class="wb-pop-backdrop" data-act="popclose"></div>
    <div class="wb-pop wb-pop-outfit">
      <span class="wb-pop-t">Find an outfit　随机凑一套</span>
      <div class="wb-outfit">
        ${wbOutfitSet.map(i => `
          <figure class="wb-outfit-item">
            ${spriteStyle(i.g)}
            <figcaption>${escapeHtml(i.n || i.g)}</figcaption>
            <span class="wb-outfit-tag">${escapeHtml(i.t)}</span>
          </figure>`).join('')}
      </div>
      <div class="wb-pop-foot">
        <button class="wb-btn" data-act="outfitroll">换一套</button>
        <button class="wb-btn is-primary" data-act="outfitmark">全部标记为已拥有</button>
      </div>
    </div>`;
}

function pickPopHtml() {
  const items = DATA.items.filter(i => wbPicked.has(i.g));
  const res = items.length ? collectCost([...wbPicked]) : { sum: { c: 0, h: 0 }, picked: [] };
  const sum = res.sum || { c: 0, h: 0 };
  const hasCost = (res.picked || []).length > 0;
  return `
    <div class="wb-pop-backdrop" data-act="popclose"></div>
    <div class="wb-pop wb-pop-pick">
      <span class="wb-pop-t">已挑 ${items.length} 件</span>
      <ul class="wb-picklist">${items.map(i => `
        <li><span>${escapeHtml(i.n || i.g)}</span><em>${escapeHtml(i.t)}</em></li>`).join('') || '<li class="wb-pop-empty">还没挑东西</li>'}</ul>
      <div class="wb-pickcost">${hasCost
        ? `合计还需要 <b>${sum.c || 0}</b> 白蜡烛${sum.h ? ` · <b>${sum.h}</b> 心` : ''}`
        : '这几件不在兑换树里，没有蜡烛成本'}</div>
      <div class="wb-pop-foot">
        <button class="wb-btn" data-act="pickclear">清空选择</button>
        <button class="wb-btn is-primary" data-act="popclose">关闭</button>
      </div>
    </div>`;
}

let wbToastTimer = null;
function toastWb(msg) {
  let el = document.querySelector('.wb-toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'wb-toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('is-on');
  clearTimeout(wbToastTimer);
  wbToastTimer = setTimeout(() => el.classList.remove('is-on'), 1600);
}

function renderCloset() {
  const body = el().querySelector('.pl-body');
  const present = new Set(DATA.items.map(i => i.t));
  const cats = WB_ORDER.filter(([k]) => present.has(k));
  const meta = WB_ORDER.find(([k]) => k === closetCat) || ['Outfit', '衣服', 'i-grid'];
  const all = DATA.items.filter(i => i.t === closetCat);
  const total = all.length;
  const ownedAll = all.filter(i => hasItem(i.g)).length;
  const list = closetList();
  const seasonPools = [...new Set(all.map(i => DATA.seasonOf[i.g]).filter(Boolean))]
    .sort((a, b) => {
      const sa = DATA.seasons.find(x => x.g === a) || {};
      const sb = DATA.seasons.find(x => x.g === b) || {};
      return (sa.d || '').localeCompare(sb.d || '');
    });
  const flat = closetCat === 'Music' || closetCat === 'Spell';

  const gridHtml = `<div class="wb-grid">
    ${list.map(i => {
      const got = hasItem(i.g);
      const picked = wbPicked.has(i.g);
      return `<button class="wb-cell${got ? ' is-got' : ''}${flat ? ' is-flat' : ''}${picked ? ' is-picked' : ''}" data-g="${i.g}">
        ${spriteStyle(i.g)}
        ${i.lv ? `<span class="wb-lv">Lv${i.lv}</span>` : ''}
        ${wbPickMode ? `<span class="wb-pickdot">${picked ? '<svg><use href="#i-check"></use></svg>' : ''}</span>` : ''}
        <span class="wb-name">${escapeHtml(i.n || i.g)}</span>
      </button>`;
    }).join('')}
  </div>`;

  const tableHtml = `<div class="wb-tablewrap"><table class="wb-table">
    <thead><tr><th class="c-art"></th><th>名称</th><th>季节</th><th>类型</th><th class="c-state">状态</th></tr></thead>
    <tbody>${list.map(i => {
      const got = hasItem(i.g);
      return `<tr class="wb-tr${got ? ' is-got' : ''}" data-g="${i.g}">
        <td class="c-art">${spriteStyle(i.g)}</td>
        <td class="c-name">${escapeHtml(i.n || i.g)}${i.lv ? ` <em>Lv${i.lv}</em>` : ''}</td>
        <td class="c-season">${escapeHtml(seasonShort(DATA.seasonOf[i.g]) || '—')}</td>
        <td class="c-type">${escapeHtml(i.t)}</td>
        <td class="c-state">${got ? '已拥有' : '未拥有'}</td>
      </tr>`;
    }).join('')}</tbody>
  </table></div>`;

  const popHtml = wbPop === 'filter' ? filterPopHtml(seasonPools)
    : wbPop === 'outfit' ? outfitPopHtml()
    : wbPop === 'pick' ? pickPopHtml() : '';

  body.innerHTML = `
    <div class="wb-tabs">
      ${cats.map(([k, label]) => {
        const n = DATA.items.filter(i => i.t === k).length;
        return `<button class="wb-tab${closetCat === k ? ' is-on' : ''}" data-c="${k}">${label}<em>${n}</em></button>`;
      }).join('')}
    </div>
    <div class="wb${wbPickMode ? ' is-picking' : ''}">
      <header class="wb-head">
        <span class="wb-cat"><svg><use href="#${meta[2]}"></use></svg>${meta[1]}</span>
        <span class="wb-spacer"></span>
        <span class="wb-count">${ownedAll} / ${total} unlocked</span>
        <div class="wb-tools">
          <button class="wb-ico${wbView === 'grid' ? ' is-on' : ''}" data-act="view" data-v="grid" title="网格"><svg><use href="#i-grid"></use></svg></button>
          <button class="wb-ico${wbView === 'table' ? ' is-on' : ''}" data-act="view" data-v="table" title="表格"><svg><use href="#i-table"></use></svg></button>
          <button class="wb-filter${wbFilterCount() ? ' is-on' : ''}" data-act="filter">
            Filter${wbFilterCount() ? ` · ${wbFilterCount()}` : ''}
            <svg><use href="#i-chevron-down"></use></svg>
          </button>
        </div>
      </header>
      <div class="wb-actions">
        <button class="wb-btn${wbPickMode ? ' is-on' : ''}" data-act="pick"><svg><use href="#i-check"></use></svg>Pick items</button>
        <button class="wb-btn" data-act="outfit"><svg><use href="#i-hanger"></use></svg>Find an outfit</button>
        <button class="wb-btn" data-act="import"><svg><use href="#i-upload"></use></svg>Import a file</button>
        <span class="wb-actions-note">${list.length} / ${total} 件</span>
        <input type="file" id="wbImportFile" accept=".json,application/json" hidden>
      </div>
      ${wbView === 'grid' ? gridHtml : tableHtml}
      ${wbPickMode ? `<div class="wb-pickbar">
        <span>已选 <b>${wbPicked.size}</b> 件</span>
        <span class="wb-spacer"></span>
        <button class="wb-btn" data-act="pickall">全选这 ${list.length} 件</button>
        <button class="wb-btn" data-act="picknone">取消全选</button>
        <button class="wb-btn" data-act="pickown"${wbPicked.size ? '' : ' disabled'}>标记已拥有</button>
        <button class="wb-btn is-primary" data-act="picklist">查看清单</button>
      </div>` : ''}
      ${popHtml}
    </div>`;

  pumpImages(body);

  body.querySelectorAll('.wb-tab').forEach(b => b.addEventListener('click', () => {
    closetCat = b.dataset.c; wbPop = null; wbPicked = new Set();
    renderCloset();
  }));

  body.querySelectorAll('[data-act="view"]').forEach(b => b.addEventListener('click', () => {
    wbView = b.dataset.v; renderCloset();
  }));

  body.querySelector('[data-act="filter"]').addEventListener('click', () => {
    wbPop = wbPop === 'filter' ? null : 'filter';
    renderCloset();
  });

  body.querySelector('[data-act="pick"]').addEventListener('click', () => {
    wbPickMode = !wbPickMode; wbPop = null;
    if (!wbPickMode) wbPicked = new Set();
    renderCloset();
  });

  const pickAll = body.querySelector('[data-act="pickall"]');
  if (pickAll) pickAll.addEventListener('click', () => {
    wbPicked = new Set(list.map(i => i.g));
    renderCloset();
  });
  const pickNone = body.querySelector('[data-act="picknone"]');
  if (pickNone) pickNone.addEventListener('click', () => {
    wbPicked = new Set(); renderCloset();
  });
  // 选了之后批量标成「已拥有」：衣柜图鉴最常用的一步（新增一批 → 全选 → 标记已拥有）
  const pickOwn = body.querySelector('[data-act="pickown"]');
  if (pickOwn) pickOwn.addEventListener('click', () => {
    if (!wbPicked.size) return;
    const added = markItemsOwned([...wbPicked]);
    wbPicked = new Set();
    renderCloset();
    if (added) toastWb(`已标记 ${added} 件为已拥有`);
  });

  body.querySelector('[data-act="outfit"]').addEventListener('click', () => {
    wbPop = 'outfit'; wbOutfitSet = null; renderCloset();
  });

  body.querySelector('[data-act="import"]').addEventListener('click', () => {
    body.querySelector('#wbImportFile').click();
  });
  const fileInput = body.querySelector('#wbImportFile');
  if (fileInput) fileInput.addEventListener('change', async () => {
    const f = fileInput.files && fileInput.files[0];
    if (!f) return;
    try {
      const text = await f.text();
      importJson(text);
      updateStat();
      renderCloset();
    } catch (_) {
      alert('这个文件读不了，确认是「进度备份」里导出的 JSON。');
    }
  });

  body.querySelectorAll('[data-act="popclose"]').forEach(x => x.addEventListener('click', () => {
    wbPop = null; renderCloset();
  }));
  body.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => {
    wbFilter.status = b.dataset.st; renderCloset();
  }));
  const seaAll = body.querySelector('[data-act="seaall"]');
  if (seaAll) seaAll.addEventListener('click', () => {
    wbFilter.seasons = seasonPools.slice(); renderCloset();
  });
  const seaNone = body.querySelector('[data-act="seanone"]');
  if (seaNone) seaNone.addEventListener('click', () => {
    wbFilter.seasons = []; renderCloset();
  });
  body.querySelectorAll('[data-sea]').forEach(b => b.addEventListener('click', () => {
    const g = b.dataset.sea;
    const i = wbFilter.seasons.indexOf(g);
    if (i >= 0) wbFilter.seasons.splice(i, 1); else wbFilter.seasons.push(g);
    renderCloset();
  }));
  const clearBtn = body.querySelector('[data-act="popclear"]');
  if (clearBtn) clearBtn.addEventListener('click', () => {
    wbFilter = { status: 'all', seasons: [] }; renderCloset();
  });
  const rollBtn = body.querySelector('[data-act="outfitroll"]');
  if (rollBtn) rollBtn.addEventListener('click', () => { wbOutfitSet = null; renderCloset(); });
  const markBtn = body.querySelector('[data-act="outfitmark"]');
  if (markBtn) markBtn.addEventListener('click', () => {
    (wbOutfitSet || []).forEach(i => { if (!hasItem(i.g)) toggleItem(i.g); });
    updateStat(); wbPop = null; renderCloset();
  });
  const pickClear = body.querySelector('[data-act="pickclear"]');
  if (pickClear) pickClear.addEventListener('click', () => {
    wbPicked = new Set(); renderCloset();
  });

  const onCell = b => {
    const g = b.dataset.g;
    if (wbPickMode) {
      if (wbPicked.has(g)) wbPicked.delete(g); else wbPicked.add(g);
      renderCloset();
      return;
    }
    toggleItem(g);
    b.classList.toggle('is-got');
    updateStat();
    const cnt = body.querySelector('.wb-count');
    const now = DATA.items.filter(i => i.t === closetCat && hasItem(i.g)).length;
    if (cnt) cnt.textContent = `${now} / ${all.length} unlocked`;
  };
  body.querySelectorAll('.wb-cell, .wb-tr').forEach(b => b.addEventListener('click', () => {
    if (b.classList.contains('wb-tr')) {
      toggleItem(b.dataset.g);
      b.classList.toggle('is-got');
      const cell = b.querySelector('.c-state');
      if (cell) cell.textContent = b.classList.contains('is-got') ? '已拥有' : '未拥有';
      updateStat();
      const cnt = body.querySelector('.wb-count');
      const now = DATA.items.filter(i => i.t === closetCat && hasItem(i.g)).length;
      if (cnt) cnt.textContent = `${now} / ${all.length} unlocked`;
      return;
    }
    onCell(b);
  }));

  const pickBar = body.querySelector('.wb-pickbar');
  if (pickBar) {
    pickBar.querySelector('[data-act="picklist"]').addEventListener('click', () => {
      wbPop = 'pick'; renderCloset();
    });
  }
}

/* ---------------- 计算 ---------------- */

function collectCost(itemGuids) {
  // 一件物品要算"从根到它的整条路径"——中间节点也必须先买
  const need = new Set(itemGuids);
  const picked = new Map();
  for (const tree of Object.values(DATA.trees)) {
    for (const n of flatTree(tree)) {
      if (need.has(n.i) && !hasNode(n.g)) {
        n.prev.forEach(g => picked.set(g, null));
        picked.set(n.g, n);
      }
    }
  }
  // prev 里只有 guid，补回节点对象
  const all = new Map();
  for (const tree of Object.values(DATA.trees)) flatTree(tree).forEach(n => all.set(n.g, n));
  const nodes = [...picked.keys()].map(g => picked.get(g) || all.get(g)).filter(Boolean);
  const sum = { c: 0, ac: 0, ec: 0, sc: 0, h: 0 };
  nodes.forEach(n => {
    const c = n.cost || {};
    Object.keys(sum).forEach(k => { sum[k] += c[k] || 0; });
  });
  return { sum, picked: nodes };
}

/** 某季节毕业：把该季所有先祖的树全解锁，需要多少 */
function seasonCost(seasonGuid) {
  const season = DATA.seasons.find(x => x.g === seasonGuid);
  if (!season) return null;
  const spirits = DATA.spirits.filter(x => season.sp.includes(x.g));
  const sum = { c: 0, ac: 0, ec: 0, sc: 0, h: 0, nodes: 0, got: 0 };
  const seen = new Set();
  spirits.forEach(sp => {
    flatTree(DATA.trees[sp.tree]).forEach(n => {
      if (seen.has(n.g)) return;
      seen.add(n.g);
      sum.nodes++;
      if (hasNode(n.g)) { sum.got++; return; }
      const c = n.cost || {};
      ['c', 'ac', 'ec', 'sc', 'h'].forEach(k => { sum[k] += c[k] || 0; });
    });
  });
  return { season, spirits, sum };
}

function renderCalc() {
  const body = el().querySelector('.pl-body');
  const { sum, picked } = collectCost(calcSet);
  const seasons = [...DATA.seasons].sort((a, b) => (b.d || '').localeCompare(a.d || ''));
  if (calcSeason === null && seasons.length) calcSeason = seasons[0].g;
  const sc = calcSeason ? seasonCost(calcSeason) : null;

  body.innerHTML = `
    <div class="pl-calc">
      <div class="pl-calc-main">
        <h2 class="pl-h2">待解锁花费</h2>
        <p class="pl-note">已拥有的节点不计；一件物品会连带它前面必须买的节点一起算，共享节点只算一次。</p>
        <div class="pl-sum">
          <div><b>${sum.c}</b><span>普通蜡烛</span></div>
          <div><b>${sum.sc}</b><span>季节蜡烛</span></div>
          <div><b>${sum.ac}</b><span>升华蜡烛</span></div>
          <div><b>${sum.h}</b><span>爱心</span></div>
        </div>
        <div class="pl-picked">
          ${picked.length ? picked.map(n => `<span class="pl-pill">${escapeHtml(itemName(n.i))}${costOf(n)}</span>`).join('') : '<p class="pl-empty">从先祖树里点「+」把物品加进来</p>'}
        </div>
      </div>
      <aside class="pl-calc-side">
        <h3>已选物品</h3>
        ${[...calcSet].map(g => `<span class="pl-pill">${escapeHtml(itemName(g))}<button data-rm="${g}">×</button></span>`).join('') || '<p class="pl-empty">空</p>'}
        ${calcSet.size ? '<button class="pl-btn" data-act="clear">清空</button>' : ''}
      </aside>
    </div>

    <div class="pl-season">
      <h2 class="pl-h2">季节毕业计算</h2>
      <p class="pl-note">选一个季节，看把这季所有先祖的树全部解锁还差多少。</p>
      <div class="pl-season-row">
        <select class="pl-select" data-season>
          ${seasons.map(x => `<option value="${x.g}"${calcSeason === x.g ? ' selected' : ''}>${escapeHtml(x.sn || x.n)}${x.y ? ` · ${x.y}` : ''}</option>`).join('')}
        </select>
        ${sc ? `<span class="pl-season-meta">本季 ${sc.spirits.length} 位先祖，共 ${sc.sum.nodes} 个节点</span>` : ''}
      </div>
      ${sc ? `<div class="pl-sum pl-sum-5">
        <div><b>${sc.sum.sc}</b><span>季节蜡烛</span></div>
        <div><b>${sc.sum.c}</b><span>普通蜡烛</span></div>
        <div><b>${sc.sum.ac}</b><span>升华蜡烛</span></div>
        <div><b>${sc.sum.h}</b><span>爱心</span></div>
        <div><b>${sc.sum.got}/${sc.sum.nodes}</b><span>已解锁节点</span></div>
      </div>
      ` : ''}
    </div>`;

  body.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
    calcSet.delete(b.dataset.rm); renderCalc();
  }));
  const clear = body.querySelector('[data-act="clear"]');
  if (clear) clear.addEventListener('click', () => { calcSet.clear(); renderCalc(); });
  const sel = body.querySelector('[data-season]');
  if (sel) sel.addEventListener('change', () => { calcSeason = sel.value; renderCalc(); });
}

/* ---------------- 备份 ---------------- */

function renderBackup() {
  const body = el().querySelector('.pl-body');
  const c = counts();
  body.innerHTML = `
    <div class="pl-backup">
      <h2 class="pl-h2">进度备份</h2>
      <p class="pl-note">进度保存在这台设备的浏览器里。换设备或清缓存前，先导出。</p>
      <p class="pl-big">${c.items} 件物品 · ${c.nodes} 个先祖节点</p>
      <div class="pl-actions">
        <button class="pl-btn primary" data-act="export">导出 JSON</button>
        <label class="pl-btn">导入 JSON<input type="file" accept="application/json,.json" hidden data-act="import"></label>
        <button class="pl-btn danger" data-act="reset">清空进度</button>
      </div>
      <p class="pl-status"></p>
    </div>`;

  const status = body.querySelector('.pl-status');
  body.querySelector('[data-act="export"]').addEventListener('click', () => {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    download(`光遇规划-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.json`, exportJson());
    status.textContent = '已导出。';
  });
  body.querySelector('[data-act="import"]').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      const n = importJson(await f.text());
      status.textContent = `导入成功，新增 ${n} 条。`;
      render();
    } catch (err) {
      status.textContent = `导入失败：${err.message}`;
    }
    e.target.value = '';
  });
  body.querySelector('[data-act="reset"]').addEventListener('click', () => {
    if (!confirm('清空全部进度？导出的备份文件不受影响。')) return;
    reset(); render();
  });
}
