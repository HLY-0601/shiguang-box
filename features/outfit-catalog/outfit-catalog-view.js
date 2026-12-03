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
  if (it.iconFile) {
    const f = String(it.iconFile);
    if (/^(https?:)?\/\//.test(f) || f.startsWith('/') || f.startsWith('assets/')) return f;
    return ICON_BASE + encodeURIComponent(f);
  }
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

// 珍珠季（Season of Pearl）补充数据：上游 outfit-preview 只做到「致亲爱的梵高」季，没有珍珠季。
// 数据直接取本站物品管理里 event=遥かなる真珠の季節 的条目（名称/图片与物品管理一致）。
const PEARL_EXTRA = [{"slot":"wing","name":"Pearl Ultimate Cape","label":"遥远珍珠终极斗篷","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/9/90/Pearl-Ultimate-Cape-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"wing","name":"Wrestling Sailor Cape","label":"力大无穷的船员斗篷","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/e/ef/Wrestling-Sailor-Cape-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"wing","name":"Cuddly Rolling Child Cape","label":"翻滚幼童斗篷","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/a/a6/Cuddly-Rolling-Child-Cape-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"wing","name":"Showy Merchant Cape","label":"爱炫耀的商人斗篷","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/d/df/Showy-Merchant-Cape-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"body","name":"Old Angler Outfit","label":"老渔夫服装","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/b/b6/Old-Angler-Outfit-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"body","name":"Cuddly Rolling Child Outfit","label":"翻滚幼童服装","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/5/59/Cuddly-Rolling-Child-Outfit-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"body","name":"Showy Merchant Outfit","label":"爱炫耀的商人服装","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/0/0a/Showy-Merchant-Outfit-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"body","name":"Wrestling Sailor Outfit","label":"力大无穷的船员服装","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/6/6d/Wrestling-Sailor-Outfit-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"mask","name":"Old Angler Mask","label":"老渔夫面具","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/4/47/Old-Angler-Mask-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"mask","name":"Cuddly Rolling Child Mask","label":"翻滚幼童面具","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/0/00/Cuddly-Rolling-Child-Mask-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"neck","name":"Pearl Ultimate Pendant","label":"遥远珍珠吊坠","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/6/6e/Season-of-Pearl-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"hair","name":"Showy Merchant Hair","label":"爱炫耀的商人发型","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/c/c2/Showy-Merchant-Hair-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"hair","name":"Wrestling Sailor Hair","label":"力大无穷的船员发型","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/d/dc/Wrestling-Sailor-Hair-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"hair","name":"Cuddly Rolling Child Hair","label":"翻滚幼童发型","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/5/55/Cuddly-Rolling-Child-Hair-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"hat","name":"Pearl Ultimate Hair Accessory","label":"遥远珍珠终极发饰","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/8/8e/Pearl-Ultimate-Hair-Accessory-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"hat","name":"Old Angler Hair Accessory","label":"老渔夫发饰","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/7/73/Old-Angler-Hair-Accessory-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"prop","name":"Bottled Ship Prop","label":"瓶中船","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/6/67/Pearl-Bottled-Ship-Prop-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"prop","name":"Pearl Ultimate Couch Prop","label":"珍珠终极沙发","img":"https://images.weserv.nl/?url=static.wikia.nocookie.net/sky-children-of-the-light/images/4/49/Pearl-Ultimate-Prop-icon.png/revision/latest/scale-to-width-down/256"},{"slot":"prop","name":"The Pearl","label":"珍珠","img":"/shiguang-box/assets/fashion-day/the-pearl.png"}];

function mergeExtra(slots) {
  const byKey = new Map(slots.map(s => [s.key, s]));
  for (const e of PEARL_EXTRA) {
    const s = byKey.get(e.slot);
    if (!s) continue;
    s.items.push({ name: e.name, label: e.label, iconFile: e.img, season: 'pearl_26', seasonLabel: '珍珠季', __extra: true });
  }
  return slots;
}

// 手动排除的条目（来源数据里有、但站上不要）
const EXCLUDED = new Set(['CharSkyKid_Neck_ShoulderButterfly']);

// 只过滤「无」类型占位项
function isPlaceholder(it) {
  if (EXCLUDED.has(it.name || '')) return true;
  if (it.none === true) return true;
  if (/_None$/.test(it.name || '')) return true;
  return false;
}

// 没有图的一律不显示（不留「暂无图」占位块）
function hasIcon(it) {
  if (it.__extra) return true;                 // 珍珠季补入项，img 是绝对地址
  if (!localIcons || localIcons.size === 0) return true; // manifest 没加载成功就不做删减
  return localIconUrl(it) !== '';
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

  const slots = mergeExtra((data.slots || []).map(s => ({ ...s, items: (s.items || []).filter(it => !isPlaceholder(it) && hasIcon(it)) })));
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
        const hay = [it.label, it.name, it.season || '', it.seasonLabel || ''].join(' ').toLowerCase();
        if (!hay.includes(q)) continue;
      }
      visible.push({ ...it, slotLabel: s.label, slotKey: s.key });
    }
  }

  const grid = visible.map(it => {
    const local = localIconUrl(it);
    const cdn = cdnIconUrl(it);
    const seasonTag = it.seasonLabel || it.season;
    const season = seasonTag ? `<span class="oc-season">${escapeHtml(seasonTag)}</span>` : '';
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
