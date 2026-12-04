/* ================================================================
   event-shop-view.js — 活动与商店（Events & Shops）

   一站式查看历次官方活动的开放记录，以及每次开放里实际卖的东西：
     活动（events）→ 单次开放（event-instances）→ 商店（shops）
       → 内购条目（iaps）→ 具体物品（items，含实机图标）

   数据源：assets/data/event-shops.json（由 SkyGame-Data MIT 数据整理，
   2026-11-30 生成；只保留被商店引用到的 IAP 与物品，约 109KB，懒加载）

   ── 为什么单独做这个工具 ────────────────────────────────
   calendar 只给「事件什么时候开」，不回答「这次开了哪些商店、卖什么、
   多少钱」。这份索引把三层关系摊平成一张可点的表，用来回溯「上次
   花憩节卖的是什么披风」「某个帽子最后一次上架是哪一年」。

   ── 日期口径 ──────────────────────────────────────────
   全部是 Sky 日（America/Los_Angeles 的 YYYY-MM-DD），与 js/sky-data.js
   的 todaySky() 同一口径，所以「进行中 / 即将开始」直接按字符串比大小，
   不做时区换算。
   ================================================================ */

import { escapeHtml } from '../../js/i18n.js';
import { todaySky } from '../../js/sky-data.js';

const DATA_URL = 'assets/data/event-shops.json';
/** 活动代币票券图标（assets/iconpack/tickets/ 下的 18 张 webp + manifest.json） */
const TICKETS_URL = 'assets/iconpack/tickets/manifest.json';
const TICKET_NAME_ZH = {
  'Anniversary ticket Ray': '周年庆票券',
  'Aurora ticket Ray': '极光票券',
  'Bloom ticket': '花憩节票券',
  'Camping ticket': '露营票券',
  'Cinnamoroll ticket': '玉桂狗票券',
  'Color ticket Ray': '色彩票券',
  'Days of Nature ticket': '自然节票券',
  'Days of Treasure Ticket': '宝藏票券',
  'Feast ticket Ray': '宴会票券',
  'Firework festival ticket Ray': '烟花节票券',
  'Fortune ticket': '福运票券',
  'Love ticket': '爱之票券',
  'Moonlight ticket': '月光票券',
  'music ticket Ray': '音乐票券',
  'SkyFest ticket Ray': '天空节票券',
  'Style ticket Ray': '时尚票券',
  'Sunlight ticket Ray': '阳光票券',
  'Tournament ticket': '锦标赛票券',
};
const WESERV = 'https://images.weserv.nl/?url=';
const ICON_HOST = 'static.wikia.nocookie.net/';

/** 把数据里的相对图标路径拼成走代理的实机图 URL（wikia 直连会被 503） */
function ico(path, width = 96) {
  if (!path) return '';
  return `${WESERV}${ICON_HOST}${path}/revision/latest/scale-to-width-down/${width}`;
}

/** 活动头图统一走代理并缩到卡片尺寸（原图 1920×1080、单张 850KB，直连会拖死首屏） */
function thumbUrl(url) {
  if (!url) return '';
  return `${WESERV}${url.replace(/^https?:\/\//, '')}&w=120&h=120&fit=cover`;
}

let container = null;
let data = null;
let tickets = null;
let loadError = false;
const state = {
  tab: 'now',
  open: new Set(),
};

/* ── 日期工具 ── */
function toUTC(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
function daysBetween(fromIso, toIso) {
  return Math.round((toUTC(toIso) - toUTC(fromIso)) / 86400000);
}
function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${y}.${m}.${d}`;
}

/* ── 数据索引 ── */
async function loadData() {
  const res = await fetch(DATA_URL);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const raw = await res.json();

  const shopByGuid = new Map(raw.shops.map(s => [s.g, s]));
  const iapByGuid = new Map(raw.iaps.map(i => [i.g, i]));
  const itemByGuid = new Map(raw.items.map(i => [i.g, i]));
  const eventByGuid = new Map(raw.events.map(e => [e.g, e]));

  const instances = raw.instances.map(inst => {
    const ev = eventByGuid.get(inst.e) || null;
    const shops = (inst.sh || []).map(g => {
      const s = shopByGuid.get(g);
      if (!s) return null;
      const iaps = (s.i || []).map(ig => {
        const iap = iapByGuid.get(ig);
        if (!iap) return null;
        const items = (iap.i || []).map(itg => itemByGuid.get(itg)).filter(Boolean);
        const named = items.find(it => it.n && it.t !== 'Special') || items[0] || null;
        return {
          name: iap.n,
          price: iap.p,
          items: items.map(it => ({ name: it.n, icon: ico(it.ic) })),
          lead: named ? { name: named.n, icon: ico(named.ic), type: named.t } : null,
        };
      }).filter(Boolean);
      return { type: s.t, name: s.n, iaps };
    }).filter(Boolean);

    return {
      guid: inst.g,
      name: inst.n || (ev ? ev.n : '—'),
      eventGuid: inst.e,
      eventName: ev ? ev.n : '',
      eventImage: ev && ev.img ? ev.img : '',
      start: inst.d,
      end: inst.end,
      shops,
      entryCount: shops.reduce((n, s) => n + s.iaps.length, 0),
    };
  });

  const events = raw.events.map(ev => ({
    guid: ev.g,
    name: ev.n,
    short: ev.s || '',
    image: ev.img || '',
    recurring: !!ev.r,
    instances: (ev.i || [])
      .map(g => instances.find(i => i.guid === g))
      .filter(Boolean)
      .sort((a, b) => a.start.localeCompare(b.start)),
  }));

  return { events, instances };
}

/* ── 分类 ── */
function classify(today) {
  const now = [];
  const soon = [];
  const past = [];
  for (const inst of data.instances) {
    if (inst.start <= today && inst.end >= today) now.push(inst);
    else if (inst.start > today) soon.push(inst);
    else past.push(inst);
  }
  now.sort((a, b) => a.end.localeCompare(b.end));
  soon.sort((a, b) => a.start.localeCompare(b.start));
  past.sort((a, b) => b.start.localeCompare(a.start));
  return { now, soon, past };
}

/* ── 渲染：一张开放卡 ── */
const SHOP_TYPE_LABEL = { Store: '商店', Object: '陈列人偶', Spirit: '先祖' };
/** 数据源里没有实机图的物品，按品类画线稿 */
const TYPE_ICON = {
  Cape: '<path d="M6 6h12l2.2 12.2a1 1 0 0 1-1 1.2H4.8a1 1 0 0 1-1-1.2L6 6z"/><path d="M9.4 6a2.6 2.6 0 0 1 5.2 0"/>',
  Hair: '<path d="M5 15.5c0-4.6 3.1-8.5 7-8.5s7 3.9 7 8.5"/><path d="M8.6 15.5v3.2"/><path d="M15.4 15.5v3.2"/>',
  Mask: '<path d="M12 4.6c4.1 0 6.2 2.4 6.2 5.7 0 3.8-2.8 6.9-6.2 6.9s-6.2-3.1-6.2-6.9c0-3.3 2.1-5.7 6.2-5.7z"/><circle cx="9.4" cy="10.6" r=".9"/><circle cx="14.6" cy="10.6" r=".9"/>',
  Special: '<path d="M4 9.6h16V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9.6z"/><path d="M3 6.4h18v3.2H3z"/><path d="M12 6.4V20"/>',
};
const FALLBACK_ICON = '<path d="M12 4.6l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.9 7.2 19.5l.9-5.4-3.9-3.8 5.4-.8z"/>';

function typeIcon(type) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${TYPE_ICON[type] || FALLBACK_ICON}</svg>`;
}

function renderCard(inst, today) {
  const isOpen = state.open.has(inst.guid);
  const ongoing = inst.start <= today && inst.end >= today;
  const upcoming = inst.start > today;

  let status = '';
  if (ongoing) status = `还剩 ${daysBetween(today, inst.end)} 天`;
  else if (upcoming) status = `${daysBetween(today, inst.start)} 天后开始`;
  else status = `${inst.start.slice(0, 4)} 年`;

  const thumb = inst.eventImage
    ? `<span class="es-thumb" style="background-image:url('${escapeHtml(thumbUrl(inst.eventImage))}')"></span>`
    : `<span class="es-thumb es-thumb--none">${escapeHtml(inst.name.slice(0, 1))}</span>`;

  const shopsHtml = inst.shops.length
    ? inst.shops.map(shop => {
        const label = SHOP_TYPE_LABEL[shop.type] || shop.type || '商店';
        const head = shop.name
          ? `<div class="es-shop-h">${escapeHtml(label)} · ${escapeHtml(shop.name)}</div>`
          : `<div class="es-shop-h">${escapeHtml(label)}</div>`;
        if (!shop.iaps.length) {
          return `<div class="es-shop">${head}<div class="es-empty es-empty--sm">这里没有内购条目</div></div>`;
        }
        const items = shop.iaps.map(iap => {
          const lead = iap.lead;
          const img = lead && lead.icon
            ? `<img src="${escapeHtml(lead.icon)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
            : `<span class="es-ph">${typeIcon(lead ? lead.type : null)}</span>`;
          const sub = iap.items.length > 1
            ? `<div class="es-item-sub">含 ${iap.items.length} 件</div>`
            : '';
          return `<div class="es-item">
            ${img}
            <div class="es-item-txt">
              <div class="es-item-name">${escapeHtml(iap.name || (lead ? lead.name : '—'))}</div>
              ${sub}
            </div>
            <div class="es-item-price">$${iap.price.toFixed(2)}</div>
          </div>`;
        }).join('');
        return `<div class="es-shop">${head}<div class="es-grid">${items}</div></div>`;
      }).join('')
    : `<div class="es-empty">这次开放没有商店记录</div>`;

  return `
    <details class="es-card" data-guid="${escapeHtml(inst.guid)}"${isOpen ? ' open' : ''}>
      <summary>
        ${thumb}
        <span class="es-meta">
          <span class="es-name">${escapeHtml(inst.name)}</span>
          <span class="es-date">${fmtDate(inst.start)} – ${fmtDate(inst.end)}</span>
        </span>
        <span class="es-side">
          <span class="es-status">${escapeHtml(status)}</span>
          <span class="es-count">${inst.shops.length} 商店 · ${inst.entryCount} 件</span>
        </span>
        <span class="es-chev" aria-hidden="true"></span>
      </summary>
      <div class="es-body">${shopsHtml}</div>
    </details>`;
}

/* ── 活动代币票券（assets/iconpack/tickets/ 的 manifest） ── */
async function loadTickets() {
  try {
    const res = await fetch(TICKETS_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const list = await res.json();
    if (!Array.isArray(list)) throw new Error('bad manifest');
    return list
      .filter(t => t && t.file && t.kind === 'currency')
      .map(t => ({
        name: TICKET_NAME_ZH[t.name] || t.name || t.file,
        nameEn: t.name || '',
        src: `assets/iconpack/tickets/${t.file}`,
      }));
  } catch (e) {
    console.warn('[event-shop] 票券图标清单加载失败', e);
    return [];
  }
}

function ticketsHtml() {
  if (!tickets || !tickets.length) return '';
  const cells = tickets.map(t => `
    <figure class="es-ticket" title="${escapeHtml(t.nameEn || t.name)}">
      <img src="${t.src}" alt="" loading="lazy" decoding="async">
      <figcaption>${escapeHtml(t.name)}</figcaption>
    </figure>`).join('');
  return `
    <div class="es-tickets">
      <div class="es-tickets-h">活动代币票券<span class="es-tickets-n">${tickets.length}</span></div>
      <div class="es-tickets-grid">${cells}</div>
    </div>`;
}

/* ── 渲染：整页 ── */
function render() {
  if (!container) return;
  if (loadError) {
    container.innerHTML = `<div class="es-wrap"><h1 class="es-title">活动与商店</h1>
      <div class="es-empty">数据加载失败，请刷新重试。</div></div>`;
    return;
  }
  if (!data) {
    container.innerHTML = `<div class="es-wrap"><h1 class="es-title">活动与商店</h1>
      <div class="es-empty">载入中…</div></div>`;
    return;
  }

  const today = todaySky();
  const { now, soon, past } = classify(today);

  let title;
  let list;
  if (state.tab === 'now') {
    title = now.length ? '进行中' : '今天没有正在开放的活动';
    list = now.map(i => renderCard(i, today)).join('');
  } else if (state.tab === 'soon') {
    title = soon.length ? '即将开始' : '暂未排到后续活动';
    list = soon.map(i => renderCard(i, today)).join('');
  } else {
    title = '全部开放记录';
    list = [...now, ...soon, ...past].map(i => renderCard(i, today)).join('');
  }

  const tabs = [
    ['now', '进行中', now.length],
    ['soon', '即将开始', soon.length],
    ['all', '全部', data.instances.length],
  ].map(([key, label, n]) => `
    <button class="es-seg-btn${state.tab === key ? ' is-on' : ''}" data-tab="${key}" role="tab" aria-selected="${state.tab === key}">
      ${label}<span class="es-seg-n">${n}</span>
    </button>`).join('');

  container.innerHTML = `
    <style>
      .es-wrap { max-width: 760px; margin: 0 auto; padding: 22px 18px 64px; }
      .es-title { font-size: 21px; font-weight: 700; margin: 0 0 4px; letter-spacing: .01em; }
      .es-sub { font-size: 12.5px; color: var(--hub-text-2); margin: 0 0 18px; line-height: 1.6; }

      .es-seg { display: flex; gap: 4px; padding: 3px; border-radius: 11px;
        background: var(--hub-accent-bg); margin-bottom: 16px; }
      .es-seg-btn { flex: 1; appearance: none; border: 0; background: transparent; color: var(--hub-text-2);
        font: inherit; font-size: 13px; padding: 8px 6px; border-radius: 9px; cursor: pointer;
        display: flex; align-items: center; justify-content: center; gap: 5px; }
      .es-seg-btn.is-on { background: var(--hub-card); color: var(--hub-text); font-weight: 600;
        box-shadow: 0 1px 2px rgba(0,0,0,.06); }
      .es-seg-n { font-size: 11px; color: var(--hub-text-3); font-variant-numeric: tabular-nums; }
      .es-seg-btn.is-on .es-seg-n { color: var(--hub-accent-ink); }

      .es-h { font-size: 12.5px; color: var(--hub-text-2); margin: 0 0 8px 2px; }

      .es-card { border: 1px solid var(--hub-sep); border-radius: var(--hub-r);
        background: var(--hub-card); margin-bottom: 8px; overflow: hidden; }
      .es-card summary { list-style: none; cursor: pointer; display: flex; align-items: center; gap: 12px;
        padding: 11px 14px; }
      .es-card summary::-webkit-details-marker { display: none; }
      .es-thumb { width: 42px; height: 42px; border-radius: 9px; flex: 0 0 auto;
        background: var(--hub-accent-bg) center/cover no-repeat; }
      .es-thumb--none { background-image: none; display: flex; align-items: center;
        justify-content: center; font-size: 15px; color: var(--hub-text-2); font-weight: 600; }
      .es-meta { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
      .es-name { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .es-date { font-size: 11.5px; color: var(--hub-text-3); font-variant-numeric: tabular-nums; }
      .es-side { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; flex: 0 0 auto; }
      .es-status { font-size: 12px; color: var(--hub-accent-ink); font-weight: 600; }
      .es-count { font-size: 11px; color: var(--hub-text-3); }
      .es-chev { width: 7px; height: 7px; border-right: 1.6px solid var(--hub-text-3);
        border-bottom: 1.6px solid var(--hub-text-3); transform: rotate(45deg); margin-left: 2px;
        transition: transform .22s cubic-bezier(.22,.9,.34,1); flex: 0 0 auto; }
      .es-card[open] .es-chev { transform: rotate(225deg); }

      .es-body { padding: 2px 14px 14px; border-top: 1px solid var(--hub-sep); }
      .es-card[open] .es-body { animation: es-in .26s cubic-bezier(.22,.9,.34,1) both; }
      @keyframes es-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }

      .es-shop { margin-top: 12px; }
      .es-shop-h { font-size: 11.5px; color: var(--hub-text-2); letter-spacing: .02em; margin-bottom: 7px; }
      .es-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 6px; }
      .es-item { display: flex; align-items: center; gap: 9px; padding: 7px 9px;
        border: 1px solid var(--hub-sep); border-radius: var(--hub-r-sm); }
      .es-item img, .es-ph { width: 30px; height: 30px; border-radius: 6px; flex: 0 0 auto;
        object-fit: contain; background: var(--hub-accent-bg); }
      .es-ph { display: flex; align-items: center; justify-content: center; color: var(--hub-text-3); }
      .es-ph svg { width: 18px; height: 18px; fill: none; stroke: currentColor;
        stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
      .es-item-txt { min-width: 0; flex: 1; }
      .es-item-name { font-size: 12.5px; line-height: 1.35; overflow: hidden;
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
      .es-item-sub { font-size: 10.5px; color: var(--hub-text-3); margin-top: 1px; }
      .es-item-price { font-size: 12px; font-weight: 600; color: var(--hub-accent-ink);
        font-variant-numeric: tabular-nums; flex: 0 0 auto; }

      .es-tickets { margin: 0 0 16px; }
      .es-tickets-h { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--hub-text-2); margin: 0 0 8px 2px; }
      .es-tickets-n { font-size: 11px; color: var(--hub-text-3); font-variant-numeric: tabular-nums; }
      .es-tickets-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 6px; }
      .es-ticket { margin: 0; padding: 8px 6px 7px; border: 1px solid var(--hub-sep); border-radius: var(--hub-r-sm);
        background: var(--hub-card); display: flex; flex-direction: column; align-items: center; gap: 5px; }
      .es-ticket img { width: 34px; height: 34px; object-fit: contain; }
      .es-ticket figcaption { font-size: 11px; line-height: 1.3; color: var(--hub-text-2); text-align: center;
        overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
      .es-empty { padding: 26px 4px; text-align: center; font-size: 13px; color: var(--hub-text-3); }
      .es-empty--sm { padding: 8px 2px; text-align: left; font-size: 12px; }
      @media (max-width: 480px) {
        .es-grid { grid-template-columns: 1fr; }
        .es-side { display: none; }
      }
    </style>
    <div class="es-wrap">
      <h1 class="es-title">活动与商店</h1>
      <p class="es-sub">历次活动开放记录与当时的商店条目。价格是上架时的美元标价（各区间定价不同，仅供参考）。数据来自 SkyGame-Data（MIT）。</p>
      <div class="es-seg" role="tablist">${tabs}</div>
      ${ticketsHtml()}
      <div class="es-h">${escapeHtml(title)}</div>
      <div class="es-list">${list}</div>
    </div>`;

  bind();
}

/* ── 事件绑定 ── */
function bind() {
  if (!container) return;

  container.querySelectorAll('.es-seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      if (tab === state.tab) return;
      state.tab = tab;
      render();
    });
  });

  container.querySelectorAll('.es-card').forEach(el => {
    el.addEventListener('toggle', () => {
      const guid = el.dataset.guid;
      if (!guid) return;
      if (el.open) state.open.add(guid); else state.open.delete(guid);
    });
  });
}

/* ── 对外接口 ── */
export function mount(cont) {
  container = cont;
  state.tab = 'now';
  loadError = false;

  if (!tickets) {
    tickets = [];
    loadTickets().then(list => {
      if (!list || !list.length) return;
      tickets = list;
      render();
    });
  }

  if (data) { render(); return; }

  render();
  loadData()
    .then(d => { data = d; render(); })
    .catch(err => {
      console.error('[event-shop] 数据加载失败', err);
      loadError = true;
      render();
    });
}

export function unmount() {
  container = null;
}
