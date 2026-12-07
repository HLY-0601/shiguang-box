// shop-view.js — 官方商店（thatskyshop.com）模块视图。
// 导出 mount(container) / unmount()。
// 运行时直读 Shopify 公开 feed（CORS: *），localStorage 缓存先行渲染、后台刷新；
// 抓取全失败且无缓存时回退到同目录 shop-snapshot.json（构建时快照）。
// 状态只存 localStorage（key: sgb.shop.cache.v1），不 import 站点内部文件（语言探测除外，见 resolveSiteLang）。

import {
  FEED_URL,
  normalizeProducts,
  formatPrice,
  sortProducts,
  filterProducts,
  diffProducts,
  productUrl,
} from './shop-data.js';

const CACHE_KEY = 'sgb.shop.cache.v1';
const FETCH_TIMEOUT_MS = 10000;
const LANGS = ['zh', 'ja', 'en'];

// 界面语言：默认 'zh'；mount 后尝试读站点 i18n 的当前语言并跟随（适配点在 resolveSiteLang）。
let LANG = 'zh';

const STR = {
  zh: {
    title: '官方商店', subtitle: 'thatgamecompany 官方周边店 · 价格为美元原价，本站不售货',
    searchPh: '搜索商品名 / 标签', allTypes: '全部类型', onlyAvail: '只看有货',
    sortNewest: '最新上架', sortPriceAsc: '价格从低到高', sortPriceDesc: '价格从高到低', sortName: '名称',
    updatedAt: '数据更新于', countSuffix: '件商品', soldOut: '售罄', newBadge: '新品',
    priceDown: '降价', priceUp: '涨价', viewShop: '去官方店看',
    loading: '正在加载商品…', loadFailed: '商品加载失败，请检查网络后重试。',
    snapshotNote: '当前显示的是离线快照，可能不是最新数据。', cacheStaleNote: '刷新失败，正在显示上次缓存。',
    empty: '没有符合条件的商品。', fromPrice: '起',
  },
  ja: {
    title: '公式ショップ', subtitle: 'thatgamecompany 公式グッズストア · 価格は USD 表記、本サイトでは販売していません',
    searchPh: '商品名・タグで検索', allTypes: 'すべてのタイプ', onlyAvail: '在庫ありのみ',
    sortNewest: '新着順', sortPriceAsc: '価格の安い順', sortPriceDesc: '価格の高い順', sortName: '名前順',
    updatedAt: 'データ更新', countSuffix: '件', soldOut: '売り切れ', newBadge: 'NEW',
    priceDown: '値下げ', priceUp: '値上げ', viewShop: '公式ストアで見る',
    loading: '読み込み中…', loadFailed: '読み込みに失敗しました。ネットワークを確認して再試行してください。',
    snapshotNote: 'オフラインスナップショットを表示中です（最新ではない可能性があります）。', cacheStaleNote: '更新に失敗したため、前回のキャッシュを表示しています。',
    empty: '条件に合う商品がありません。', fromPrice: '〜',
  },
  en: {
    title: 'Official Shop', subtitle: 'thatgamecompany official merch store · Prices in USD; nothing is sold on this site',
    searchPh: 'Search name / tag', allTypes: 'All types', onlyAvail: 'In stock only',
    sortNewest: 'Newest', sortPriceAsc: 'Price: low to high', sortPriceDesc: 'Price: high to low', sortName: 'Name',
    updatedAt: 'Data updated', countSuffix: 'items', soldOut: 'Sold out', newBadge: 'NEW',
    priceDown: 'Price drop', priceUp: 'Price up', viewShop: 'View in official store',
    loading: 'Loading products…', loadFailed: 'Failed to load products. Check your connection and retry.',
    snapshotNote: 'Showing an offline snapshot; data may be out of date.', cacheStaleNote: 'Refresh failed; showing the last cached data.',
    empty: 'No products match your filters.', fromPrice: 'from',
  },
};

const LOCALES = { zh: 'zh-CN', ja: 'ja-JP', en: 'en-US' };
const t = () => STR[LANG] || STR.zh;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// 尝试读取站点 i18n 的当前语言（features/shop/ 相对站点根的 js/i18n.js）。
// 适配点：若站点的 i18n 导出名不同，只需改这一处。读不到回退 'zh'。
async function resolveSiteLang() {
  try {
    const m = await import('../../js/i18n.js');
    const l = m && (m.CURRENT_LANG || (typeof m.getLang === 'function' ? m.getLang() : null));
    if (l && LANGS.includes(l)) return l;
  } catch { /* 站点 i18n 不可读时保持默认 */ }
  return 'zh';
}

function loadCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (obj && Array.isArray(obj.products) && obj.products.length) {
      return { fetchedAt: obj.fetchedAt || 0, products: obj.products };
    }
  } catch { /* 缓存损坏时当无缓存 */ }
  return null;
}

function saveCache(products) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), products }));
  } catch { /* 存储空间不足等：静默放弃缓存 */ }
}

async function fetchJson(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function fetchFeed(signal) {
  const raw = await fetchJson(FEED_URL, signal);
  return normalizeProducts(raw);
}

async function fetchSnapshot(signal) {
  const raw = await fetchJson(new URL('./shop-snapshot.json', import.meta.url).href, signal);
  return Array.isArray(raw) ? raw : (raw && Array.isArray(raw.products) ? raw.products : []);
}

const STYLE = `
.shop-root{font-family:inherit;color:inherit}
.shop-head{margin:4px 0 10px}
.shop-title{font-size:20px;font-weight:700;margin:0}
.shop-sub{font-size:12px;opacity:.65;margin-top:2px}
.shop-status{font-size:12px;opacity:.75;margin:6px 0}
.shop-note{font-size:12px;color:var(--hub-accent,#26428B);margin:4px 0}
.shop-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}
.shop-controls input[type=search]{flex:1 1 160px;padding:7px 10px;border:1px solid rgba(128,128,128,.4);border-radius:8px;background:transparent;color:inherit;font-size:14px}
.shop-controls select{padding:7px 8px;border:1px solid rgba(128,128,128,.4);border-radius:8px;background:transparent;color:inherit;font-size:14px}
.shop-check{display:flex;align-items:center;gap:5px;font-size:14px;cursor:pointer;user-select:none}
.shop-check input{width:17px;height:17px;accent-color:var(--hub-accent,#26428B)}
.shop-count{font-size:13px;opacity:.75;margin:6px 0}
.shop-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
@media(min-width:640px){.shop-grid{grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}}
.shop-card{border:1px solid rgba(128,128,128,.25);border-radius:12px;overflow:hidden;display:flex;flex-direction:column;background:rgba(128,128,128,.04)}
.shop-imgwrap{position:relative;aspect-ratio:1/1;background:rgba(128,128,128,.08)}
.shop-imgwrap img{width:100%;height:100%;object-fit:cover;display:block}
.shop-badges{position:absolute;top:6px;left:6px;display:flex;flex-direction:column;gap:4px;align-items:flex-start}
.shop-badge{font-size:11px;font-weight:700;padding:2px 7px;border-radius:999px;background:var(--hub-accent,#26428B);color:#fff}
.shop-badge-down{background:#1e7d46}
.shop-badge-up{background:#b3541e}
.shop-soldout{position:absolute;inset:auto 0 0 0;background:rgba(0,0,0,.55);color:#fff;font-size:12px;text-align:center;padding:4px 0}
.shop-body{padding:9px 10px 11px;display:flex;flex-direction:column;gap:4px;flex:1}
.shop-name{font-size:14px;font-weight:600;line-height:1.35}
.shop-type{font-size:12px;opacity:.6}
.shop-price{font-size:15px;font-weight:700;color:var(--hub-accent,#26428B)}
.shop-price s{font-weight:400;opacity:.55;font-size:13px;margin-left:5px}
.shop-link{margin-top:auto;display:inline-block;text-align:center;padding:7px 10px;border-radius:8px;border:1px solid var(--hub-accent,#26428B);color:var(--hub-accent,#26428B);text-decoration:none;font-size:13px;font-weight:600}
.shop-empty,.shop-error{padding:28px 10px;text-align:center;opacity:.75;font-size:14px}
`;

let state = null;

function freshState(container) {
  return {
    container,
    products: [],
    fetchedAt: 0,
    source: 'live', // live | cache | snapshot
    staleNote: false,
    badges: { newIds: new Set(), priceMap: new Map() },
    filters: { query: '', type: '', onlyAvailable: false, sort: 'newest' },
    abort: null,
    mounted: true,
  };
}

function fmtTime(ms) {
  if (!ms) return '';
  try { return new Date(ms).toLocaleString(LOCALES[LANG] || 'zh-CN'); } catch { return new Date(ms).toLocaleString(); }
}

function minVariant(p) {
  if (!p.variants.length) return null;
  return p.variants.find((v) => v.available && v.price === p.minPrice)
    || p.variants.find((v) => v.price === p.minPrice)
    || p.variants[0];
}

function cardHtml(p) {
  const T = t();
  const badges = [];
  if (state.badges.newIds.has(p.id)) badges.push(`<span class="shop-badge">${esc(T.newBadge)}</span>`);
  const ch = state.badges.priceMap.get(p.id);
  if (ch) {
    const pct = ch.from ? Math.abs(Math.round(((ch.to - ch.from) / ch.from) * 100)) : 0;
    if (ch.to < ch.from) badges.push(`<span class="shop-badge shop-badge-down">${esc(T.priceDown)} ${pct}%</span>`);
    else if (ch.to > ch.from) badges.push(`<span class="shop-badge shop-badge-up">${esc(T.priceUp)} ${pct}%</span>`);
  }
  const mv = minVariant(p);
  const compare = mv && mv.compareAt && mv.compareAt > mv.price ? `<s>${esc(formatPrice(mv.compareAt))}</s>` : '';
  const multi = p.variants.length > 1 ? ` <span style="font-size:12px;opacity:.6">${esc(T.fromPrice)}</span>` : '';
  return `<article class="shop-card">
    <div class="shop-imgwrap">
      ${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy">` : ''}
      ${badges.length ? `<div class="shop-badges">${badges.join('')}</div>` : ''}
      ${p.anyAvailable ? '' : `<div class="shop-soldout">${esc(T.soldOut)}</div>`}
    </div>
    <div class="shop-body">
      <div class="shop-name">${esc(p.title)}</div>
      <div class="shop-type">${esc(p.type)}</div>
      <div class="shop-price">${esc(formatPrice(p.minPrice))}${compare}${multi}</div>
      <a class="shop-link" href="${esc(productUrl(p))}" target="_blank" rel="noopener">${esc(T.viewShop)}</a>
    </div>
  </article>`;
}

function render() {
  if (!state || !state.mounted) return;
  const T = t();
  const c = state.container;
  const types = [...new Set(state.products.map((p) => p.type).filter(Boolean))].sort();
  const visible = sortProducts(
    filterProducts(state.products, state.filters),
    state.filters.sort,
  );
  const note = state.source === 'snapshot'
    ? `<div class="shop-note">${esc(T.snapshotNote)}</div>`
    : (state.staleNote ? `<div class="shop-note">${esc(T.cacheStaleNote)}</div>` : '');
  c.innerHTML = `<div class="shop-root">
    <style>${STYLE}</style>
    <div class="shop-head">
      <h2 class="shop-title">${esc(T.title)}</h2>
      <div class="shop-sub">${esc(T.subtitle)}</div>
      <div class="shop-status">${esc(T.updatedAt)} ${esc(fmtTime(state.fetchedAt))}</div>
      ${note}
    </div>
    <div class="shop-controls">
      <input type="search" data-role="query" placeholder="${esc(T.searchPh)}" value="${esc(state.filters.query)}">
      <select data-role="type">
        <option value="">${esc(T.allTypes)}</option>
        ${types.map((ty) => `<option value="${esc(ty)}"${state.filters.type === ty ? ' selected' : ''}>${esc(ty)}</option>`).join('')}
      </select>
      <label class="shop-check"><input type="checkbox" data-role="avail"${state.filters.onlyAvailable ? ' checked' : ''}>${esc(T.onlyAvail)}</label>
      <select data-role="sort">
        <option value="newest"${state.filters.sort === 'newest' ? ' selected' : ''}>${esc(T.sortNewest)}</option>
        <option value="price-asc"${state.filters.sort === 'price-asc' ? ' selected' : ''}>${esc(T.sortPriceAsc)}</option>
        <option value="price-desc"${state.filters.sort === 'price-desc' ? ' selected' : ''}>${esc(T.sortPriceDesc)}</option>
        <option value="name"${state.filters.sort === 'name' ? ' selected' : ''}>${esc(T.sortName)}</option>
      </select>
    </div>
    <div class="shop-count">${visible.length} ${esc(T.countSuffix)}</div>
    ${visible.length
      ? `<div class="shop-grid">${visible.map(cardHtml).join('')}</div>`
      : `<div class="shop-empty">${esc(state.products.length ? T.empty : T.loading)}</div>`}
  </div>`;
  bindControls();
}

function renderError() {
  if (!state || !state.mounted) return;
  state.container.innerHTML = `<div class="shop-root"><style>${STYLE}</style><div class="shop-error">${esc(t().loadFailed)}</div></div>`;
}

function bindControls() {
  const c = state.container;
  const q = c.querySelector('[data-role=query]');
  if (q) q.addEventListener('input', () => {
    state.filters.query = q.value;
    renderGridOnly();
  });
  const ty = c.querySelector('[data-role=type]');
  if (ty) ty.addEventListener('change', () => { state.filters.type = ty.value; renderGridOnly(); });
  const av = c.querySelector('[data-role=avail]');
  if (av) av.addEventListener('change', () => { state.filters.onlyAvailable = av.checked; renderGridOnly(); });
  const so = c.querySelector('[data-role=sort]');
  if (so) so.addEventListener('change', () => { state.filters.sort = so.value; renderGridOnly(); });
}

// 只刷新计数与网格，避免搜索框在输入时丢焦点。
function renderGridOnly() {
  if (!state || !state.mounted) return;
  const T = t();
  const c = state.container;
  const visible = sortProducts(filterProducts(state.products, state.filters), state.filters.sort);
  const count = c.querySelector('.shop-count');
  if (count) count.textContent = `${visible.length} ${T.countSuffix}`;
  const grid = c.querySelector('.shop-grid');
  const empty = c.querySelector('.shop-empty');
  const html = visible.length
    ? `<div class="shop-grid">${visible.map(cardHtml).join('')}</div>`
    : `<div class="shop-empty">${esc(T.empty)}</div>`;
  if (grid) grid.outerHTML = html;
  else if (empty) empty.outerHTML = html;
}

async function refresh() {
  const ctrl = new AbortController();
  state.abort = ctrl;
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const fresh = await fetchFeed(ctrl.signal);
    if (!state.mounted) return;
    const prev = loadCache();
    if (prev && prev.products.length) {
      const d = diffProducts(prev.products, fresh);
      state.badges = {
        newIds: new Set(d.added),
        priceMap: new Map(d.priceChanged.map((x) => [x.id, x])),
      };
    }
    state.products = fresh;
    state.fetchedAt = Date.now();
    state.source = 'live';
    state.staleNote = false;
    saveCache(fresh);
    render();
  } catch {
    if (!state.mounted) return;
    if (state.products.length) {
      // 已有缓存/快照在屏上：保留展示，仅提示刷新失败。
      state.staleNote = state.source === 'live' || state.source === 'cache';
      if (state.staleNote) render();
      return;
    }
    // 无缓存可用：回退构建快照（用独立的超时控制，避免被 feed 的超时连带 abort）。
    const snapCtrl = new AbortController();
    const snapTimer = setTimeout(() => snapCtrl.abort(), FETCH_TIMEOUT_MS);
    try {
      const snap = await fetchSnapshot(snapCtrl.signal);
      if (!state.mounted) return;
      if (snap.length) {
        state.products = snap;
        state.fetchedAt = 0;
        state.source = 'snapshot';
        render();
        return;
      }
    } catch { /* 快照也读不到则落到错误态 */ } finally {
      clearTimeout(snapTimer);
    }
    if (state.mounted) renderError();
  } finally {
    clearTimeout(timer);
  }
}

export function mount(container) {
  unmount();
  state = freshState(container);
  const cache = loadCache();
  if (cache) {
    state.products = cache.products;
    state.fetchedAt = cache.fetchedAt;
    state.source = 'cache';
    render();
  } else {
    container.innerHTML = `<div class="shop-root"><style>${STYLE}</style><div class="shop-empty">${esc(t().loading)}</div></div>`;
  }
  refresh();
  resolveSiteLang().then((l) => {
    if (state && state.mounted && l !== LANG) { LANG = l; render(); }
  });
}

export function unmount() {
  if (state) {
    state.mounted = false;
    if (state.abort) { try { state.abort.abort(); } catch { /* ignore */ } }
    if (state.container) state.container.innerHTML = '';
    state = null;
  }
}
