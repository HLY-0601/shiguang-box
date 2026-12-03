/* ================================================================
   outfit-catalog-view.js — 服饰图鉴（#/outfit-catalog）

   数据源：that-sky-project/that-sky-outfit-preview（通过 jsDelivr CDN）
   （1335 件服饰，10 类），图标热链同仓库。
   ================================================================ */
import { escapeHtml, CURRENT_LANG } from '../../js/i18n.js';

const CDN = 'https://cdn.jsdelivr.net/gh/that-sky-project/that-sky-outfit-preview@98defc1f9378b752b83b9b1ae098f84d4926f266';
const DATA_URL = CDN + '/data/outfitdefs.min.json';
const ICON_BASE = CDN + '/icons/';
const TIMEOUT_MS = 10000;

const L = CURRENT_LANG;
const T = {
  zh: { title: '服饰图鉴', subtitle: '1335 件服饰 · 数据来源 that-sky-project/outfit-preview', search: '搜索服饰…', loading: '加载中…', empty: '没有匹配的服饰', catAll: '全部' },
  ja: { title: '衣装図鑑', subtitle: '全1335点・データ提供元 that-sky-project/outfit-preview', search: '衣装を検索…', loading: '読み込み中…', empty: '該当する衣装がありません', catAll: 'すべて' },
  en: { title: 'Outfit Catalog', subtitle: '1335 items · data from that-sky-project/outfit-preview', search: 'Search outfits…', loading: 'Loading…', empty: 'No outfits match', catAll: 'All' },
}[L] || { zh: { title: '服饰图鉴', subtitle: '1335 件服饰', search: '搜索…', loading: '加载中…', empty: '无结果', catAll: '全部' } };

let container = null;
let data = null;
let activeCat = '';
let query = '';

const STYLE_ID = 'outfit-catalog-styles';
function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const link = document.createElement('link');
  link.id = STYLE_ID;
  link.rel = 'stylesheet';
  link.href = new URL('../../css/outfit-catalog.css', import.meta.url).href;
  document.head.appendChild(link);
}

async function fetchData() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(DATA_URL, { signal: ctrl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function cdnIconUrl(it) {
  if (it.iconFile) return ICON_BASE + encodeURIComponent(it.iconFile);
  const icon = it.icon;
  if (!icon || icon === 'UiWip') return '';
  return ICON_BASE + encodeURIComponent(icon + '_100.png');
}

// 自托管图标：assets/sky-icons/CharSkyKid_xxx.png，与 item.name 一一对应
const LOCAL_ICON_BASE = 'assets/sky-icons/';
let localIcons = null;
async function loadLocalIcons() {
  if (localIcons) return localIcons;
  try {
    const files = await fetch(LOCAL_ICON_BASE + 'manifest.json', { cache: 'force-cache' }).then(r => r.json());
    localIcons = new Set(files);
  } catch {
    localIcons = new Set();
  }
  return localIcons;
}
function localIconUrl(it) {
  if (!localIcons || !it.name) return '';
  const f = it.name + '.png';
  return localIcons.has(f) ? LOCAL_ICON_BASE + encodeURIComponent(f) : '';
}

// 空白/通用占位图标：CDN 上对应的是纯白图或通用菜单图标，不是该服饰的专属图标
const BLANK_ICONS = new Set([
  'UiMenuSpellVoid', 'UiMenuBuffBoat', 'UiSocialJoinDragonDance',
  'UiMenuSpellWater', 'UiMenuSpellEarth', 'UiMenuSpellWind',
  'UiMenuSpellFire', 'UiMenuSpellMind',
]);

// 占位 / 无图标 / 圆圈占位条目：不进入图鉴列表
function isPlaceholder(it) {
  const icon = it.icon || '';
  if (it.none) return true;                 // 标记为“无”的占位项
  if (!icon) return true;                   // 没有任何图标
  if (icon === 'UiWip') return true;       // WIP 圆圈占位
  if (/None|Default/.test(icon)) return true; // None / 默认圆圈占位
  if (BLANK_ICONS.has(icon)) return true;   // 空白或通用占位图标
  return false;
}

// 展示名去掉与分类重复的槽位前缀：Wing AP11Scarf 01 -> AP11Scarf 01
const SLOT_PREFIX = new Set(['Body', 'Wing', 'Prop', 'Hair', 'Mask', 'Hat', 'Horn', 'Neck', 'Foot', 'Feet', 'Face', 'Shoes', 'Outfit']);
function displayLabel(it) {
  const s = it.label || it.name || '—';
  const sp = s.indexOf(' ');
  if (sp > 0 && SLOT_PREFIX.has(s.slice(0, sp))) return s.slice(sp + 1);
  return s;
}

// 图标加载失败时：先退到 CDN，再退到灰块，绝不显示浏览器破图
function bindIconFallback() {
  container.querySelectorAll('img.oc-icon').forEach(img => {
    img.addEventListener('error', () => {
      const cdn = img.dataset.cdn;
      if (cdn) {
        img.dataset.cdn = '';
        img.src = cdn;
      } else {
        const d = document.createElement('div');
        d.className = 'oc-icon oc-icon-empty';
        img.replaceWith(d);
      }
    });
  });
}

function render() {
  if (!container) return;
  if (!data) {
    container.innerHTML = `<div class="oc-wrap"><div class="oc-loading">${escapeHtml(T.loading)}</div></div>`;
    return;
  }

  const slots = (data.slots || []).map(s => ({ ...s, items: (s.items || []).filter(it => !isPlaceholder(it)) }));
  const total = slots.reduce((n, s) => n + s.items.length, 0);
  const q = query.trim().toLowerCase();

  const chips = [`<button class="oc-chip ${activeCat === '' ? 'active' : ''}" data-cat="">${escapeHtml(T.catAll)}</button>`]
    .concat(slots.map(s =>
      `<button class="oc-chip ${activeCat === s.key ? 'active' : ''}" data-cat="${escapeHtml(s.key)}">${escapeHtml(s.label)} <span class="oc-chip-n">${s.items.length}</span></button>`
    )).join('');

  const visible = [];
  for (const s of slots) {
    if (activeCat && s.key !== activeCat) continue;
    for (const it of s.items) {
      if (q) {
        const hay = [it.label, it.name, it.season || ''].join(' ').toLowerCase();
        if (!hay.includes(q)) continue;
      }
      visible.push({ ...it, slotLabel: s.label, slotKey: s.key });
    }
  }

  const grid = visible.map(it => {
    const local = localIconUrl(it);
    const cdn = cdnIconUrl(it);
    const season = it.season ? `<span class="oc-season">${escapeHtml(it.season)}</span>` : '';
    const iconHtml = local
      ? `<img class="oc-icon" src="${local}" data-cdn="${escapeHtml(cdn)}" alt="" loading="lazy">`
      : (cdn
        ? `<img class="oc-icon" src="${cdn}" data-cdn="" alt="" loading="lazy">`
        : `<div class="oc-icon oc-icon-empty"></div>`);
    return `<div class="oc-cell">
      <div class="oc-icon-wrap">${iconHtml}</div>
      <div class="oc-label" title="${escapeHtml(it.name || '')}">${escapeHtml(displayLabel(it))}</div>
      <div class="oc-meta"><span class="oc-slot">${escapeHtml(it.slotLabel)}</span>${season}</div>
    </div>`;
  }).join('');

  container.innerHTML = `
    <div class="oc-wrap">
      <h1 class="oc-title">${escapeHtml(T.title)}</h1>
      <p class="oc-sub">${escapeHtml(T.subtitle.replace('1335', String(total)))}</p>
      <input id="ocSearch" class="oc-search" type="search" placeholder="${escapeHtml(T.search)}" value="${escapeHtml(query)}" autocomplete="off">
      <div class="oc-chips">${chips}</div>
      <div class="oc-count">${visible.length} / ${total}</div>
      <div class="oc-grid">${grid || `<div class="oc-empty">${escapeHtml(T.empty)}</div>`}</div>
    </div>`;

  container.querySelectorAll('[data-cat]').forEach(btn => {
    btn.onclick = () => { activeCat = btn.dataset.cat; render(); };
  });
  bindIconFallback();
  const search = container.querySelector('#ocSearch');
  if (search) {
    search.oninput = () => { query = search.value; render(); const s = container.querySelector('#ocSearch'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } };
  }
}

export async function mount(containerEl) {
  injectStyles();
  container = containerEl;
  activeCat = '';
  query = '';
  render();
  try {
    const [d] = await Promise.all([fetchData(), loadLocalIcons()]);
    data = d;
  } catch {
    data = null;
  }
  render();
}

export function unmount() {
  container = null;
  data = null;
}
