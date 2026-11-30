/* ================================================================
   nesting-view.js — 巣づくり工房の週替わり（#/item/nesting）

   巣づくり工房の品（大きい設置アイテム・小さい設置アイテムの「巣づくり工房」）を、
   常設・週ごと（13週で一巡）に分けて並べ、今が第何週か・次の入れ替わりまでを出す。
   週替わりの表は data/nesting-rotation.js（出典: Sky Planner）。
   所持の切り替えはカテゴリ画面と同じ getCategoryState()/saveCategoryState() に書く。
   ================================================================ */

import {
  getCategoryState, saveCategoryState, recordItemAcquire, removeItemAcquireRecord,
} from '../../js/state.js';
import { CURRENT_LANG, trItem, escapeHtml } from '../../js/i18n.js';
import { NESTING_PERMANENT, NESTING_ROTATIONS } from './data/nesting-rotation.js';
import { nestingWeekAt, nestingWeekStart as weekStartReal } from './nesting-week.js';
import { injectCategoryViewStyles } from './category-view.js';
import { checkAndUnlockTitles } from './titles-panel.js';
import { appendItemFooter } from './item-footer.js';

const T = (en, zh, ja) => (CURRENT_LANG === 'en' ? en : CURRENT_LANG === 'zh' ? zh : ja);
const CATS = ['large_placeable', 'small_placeable'];
const WORKSHOP_EVENT = '巣づくり工房';
const STYLE_ID = 'nesting-view-styles';

let containerEl = null;
let mountToken = 0;
let itemsByCat = new Map();   // catKey -> ITEMS[]
let itemById = new Map();     // `${cat}:${id}` -> item
let states = {};
let tickTimer = null;
let clickHandler = null;
let keyHandler = null;
let railHandler = null;

/* ── 表示用の書式 ── */
function fmtDate(d, withTime = true) {
  const en = CURRENT_LANG === 'en';
  const wd = (en ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : CURRENT_LANG === 'zh' ? ['日', '一', '二', '三', '四', '五', '六'] : ['日', '月', '火', '水', '木', '金', '土'])[d.getDay()];
  const time = withTime ? ` ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '';
  return `${d.getMonth() + 1}/${d.getDate()}(${wd})${time}`;
}
function fmtShort(d) { return `${d.getMonth() + 1}/${d.getDate()}`; }
function fmtLeft(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
  if (CURRENT_LANG === 'en') return d > 0 ? `${d}d ${h}h` : `${h}h ${mi}m`;
  if (CURRENT_LANG === 'zh') return d > 0 ? `${d}天 ${h}小时` : `${h}小时 ${mi}分`;
  return d > 0 ? `${d}日 ${h}時間` : `${h}時間 ${mi}分`;
}
function weekLabel(i) { return CURRENT_LANG === 'en' ? `Week ${i + 1}` : CURRENT_LANG === 'zh' ? `第${i + 1}周` : `第${i + 1}週`; }

const CUR = {
  c: { ja: 'キャンドル', zh: '蜡烛', en: 'Candles', icon: 'i-candle' },
  h: { ja: 'ハート', zh: '爱心', en: 'Hearts', icon: 'i-heart' },
  ac: { ja: '星のキャンドル', zh: '升华蜡烛', en: 'Ascended Candles', icon: 'i-star-candle' },
};
function priceOf(e) { const k = ['c', 'h', 'ac'].find(x => e[x] != null); return k ? { k, v: e[k] } : null; }
function curName(k) { const c = CUR[k]; return CURRENT_LANG === 'en' ? c.en : CURRENT_LANG === 'zh' ? c.zh : c.ja; }
function priceHtml(e) {
  const p = priceOf(e);
  if (!p) return '';
  return `<span class="nw-price nw-price-${p.k}" title="${escapeHtml(curName(p.k))}"><svg class="inline-icon" width="10" height="10" aria-hidden="true"><use href="#${CUR[p.k].icon}"/></svg>${p.v}</span>`;
}
/** 未所持の品の価格を通貨ごとに足す */
function remainHtml(list) {
  const sum = { c: 0, h: 0, ac: 0 };
  list.forEach(e => { if (isOwned(e)) return; const p = priceOf(e); if (p) sum[p.k] += p.v; });
  const parts = ['c', 'ac', 'h'].filter(k => sum[k] > 0).map(k => `${curName(k)} ${sum[k]}`);
  if (parts.length) return `${T('Left: ', '剩余 ', '残り ')}${parts.join(' ・ ')}`;
  return list.length && list.every(isOwned) ? (T('All owned', '全部已拥有', 'すべて所持')) : '';
}

/* ── 所持状態 ── */
function st(cat) { return states[cat] || (states[cat] = getCategoryState(cat)); }
function isOwned(e) { return !!st(e.cat).owned[e.id]; }
function itemOf(e) { return itemById.get(`${e.cat}:${e.id}`); }

async function loadItems() {
  if (itemsByCat.size) return;
  const lists = await Promise.all(CATS.map(c => import(`./data/items/${c}.js`).then(m => m.ITEMS || [])));
  CATS.forEach((c, i) => {
    itemsByCat.set(c, lists[i]);
    lists[i].forEach(it => itemById.set(`${c}:${it.id}`, it));
  });
}

/* ================================================================
   mount / unmount
   ================================================================ */
export async function mount(container) {
  const myToken = ++mountToken;
  injectCategoryViewStyles();
  injectStyles();
  container.innerHTML = '<div class="rt-loading"><div class="rt-spinner"></div></div>';
  try { await loadItems(); } catch (e) { console.error('[nesting] failed to load items', e); }
  if (myToken !== mountToken) return;

  containerEl = container;
  states = {};
  render();
  appendItemFooter(container, 'nesting');

  clickHandler = e => {
    const el = e.target.closest('[data-act="toggle-owned"]');
    if (!el || !containerEl || !containerEl.contains(el)) return;
    if (e.target.closest('a')) return;
    toggleOwned(el.dataset.cat, el.dataset.id);
  };
  keyHandler = e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target.closest?.('[data-act="toggle-owned"]');
    if (el && el === e.target) { e.preventDefault(); toggleOwned(el.dataset.cat, el.dataset.id); }
  };
  // 週チップ → その週のまとまりまで移動（閉じていれば開く）
  railHandler = e => {
    const chip = e.target.closest('[data-week-chip]');
    if (!chip || !containerEl) return;
    const week = chip.dataset.weekChip;
    if (week === 'now') {
      containerEl.querySelector('#nwThisWeek')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const box = containerEl.querySelector(`details[data-week="${week}"]`);
    if (box) {
      box.open = true;
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };
  container.addEventListener('click', clickHandler);
  container.addEventListener('keydown', keyHandler);
  container.addEventListener('click', railHandler);

  // 残り時間は1分ごとに書き換え、週が変わったら全体を描き直す
  let lastK = nestingWeekAt().k;
  tickTimer = setInterval(() => {
    if (!containerEl) return;
    const w = nestingWeekAt();
    if (w.k !== lastK) { lastK = w.k; render(); appendItemFooter(containerEl, 'nesting'); return; }
    const left = containerEl.querySelector('#nwLeft');
    if (left) left.textContent = fmtLeft(w.end.getTime() + 1000 - Date.now());
  }, 60000);
}

export function unmount() {
  mountToken++;
  if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
  if (containerEl) {
    if (clickHandler) containerEl.removeEventListener('click', clickHandler);
    if (keyHandler) containerEl.removeEventListener('keydown', keyHandler);
    if (railHandler) containerEl.removeEventListener('click', railHandler);
  }
  clickHandler = keyHandler = railHandler = null;
  containerEl = null;
}

/* ================================================================
   描画
   ================================================================ */
function tileHtml(e) {
  const item = itemOf(e);
  if (!item) return '';
  const owned = isOwned(e);
  const name = trItem(item);
  const wikiUrl = `https://www.google.com/search?q=${encodeURIComponent(name + '　Sky')}`;
  return `
    <div class="nw-tile">
      <button type="button" class="nw-tile-frame${owned ? ' is-owned' : ''}" data-act="toggle-owned" data-cat="${e.cat}" data-id="${e.id}" title="${escapeHtml(name)}" aria-pressed="${owned}" aria-label="${escapeHtml(name)}${T(' (tap to toggle owned)', '（点击切换持有状态）', '（押すと所持を切り替え）')}">
        <span class="nw-tile-img">
          <img src="${item.img || `images/${e.cat}/${e.id}.png`}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('nw-img-fallback')">
          <span class="nw-tile-fallback"><svg class="inline-icon" width="20" height="20"><use href="#i-building"/></svg></span>
        </span>
        ${priceHtml(e)}
        <span class="nw-tile-check"><svg class="inline-icon" width="11" height="11" style="stroke:currentColor;fill:none;stroke-width:2.4"><use href="#i-check"/></svg></span>
      </button>
      <a href="${wikiUrl}" target="_blank" rel="noopener noreferrer" class="nw-tile-name">${escapeHtml(name)}</a>
    </div>`;
}

function gridHtml(list) {
  return `<div class="nw-item-grid">${list.map(tileHtml).join('')}</div>`;
}

function statLine(list) {
  const owned = list.filter(isOwned).length;
  return `<span class="nw-figure">${owned}<span class="nw-figure-den">/${list.length}</span></span>`;
}

function render() {
  if (!containerEl) return;
  const now = nestingWeekAt();
  const n = NESTING_ROTATIONS.length;
  const thisWeek = NESTING_ROTATIONS[now.index];
  const nextIndex = (now.index + 1) % n;

  // 巣づくり工房の品のうち、どの週にも常設にも無いもの
  const listed = new Set([...NESTING_PERMANENT, ...NESTING_ROTATIONS.flat()].map(e => `${e.cat}:${e.id}`));
  const others = [];
  CATS.forEach(c => (itemsByCat.get(c) || []).forEach(it => {
    if (it.event === WORKSHOP_EVENT && !listed.has(`${c}:${it.id}`)) others.push({ cat: c, id: it.id });
  }));

  // 全体の所持数（同じ品が常設と週の両方に出る場合は1つと数える）
  const all = new Map();
  [...NESTING_PERMANENT, ...NESTING_ROTATIONS.flat(), ...others].forEach(e => all.set(`${e.cat}:${e.id}`, e));
  const allList = [...all.values()];
  const ownedAll = allList.filter(isOwned).length;
  const pct = allList.length ? Math.floor(ownedAll / allList.length * 100) : 0;

  // 週の一覧は今週から順に（来週・再来週…）
  const weeks = [];
  for (let off = 0; off < n; off++) {
    const i = (now.index + off) % n;
    const start = weekStartReal(now.k + off);
    const end = new Date(weekStartReal(now.k + off + 1).getTime() - 1000);
    weeks.push({ i, off, start, end });
  }

  // 週番号の横並び（13週のレール）
  const rail = weeks.map(w => {
    const isNow = w.off === 0;
    return `<button type="button" class="nw-chip${isNow ? ' is-now' : ''}" data-week-chip="${isNow ? 'now' : w.i}" aria-label="${weekLabel(w.i)} ${fmtDate(w.start, false)}">
      <span class="nw-chip-n">${w.i + 1}</span>
      <span class="nw-chip-d">${fmtShort(w.start)}</span>
      ${isNow ? `<span class="nw-chip-tag">${T('now', '本周', '今週')}</span>` : ''}
    </button>`;
  }).join('');

  containerEl.innerHTML = `
    <div class="item-view nesting-view">
      <div class="nw-wrap">
        <a href="#/item" class="back-link">${T('&larr; Back to Main Menu', '&larr; 返回总菜单', '&larr; 総合メニューへ戻る')}</a>

        <header class="nw-hero">
          <div>
            <p class="nw-eyebrow">${T('Nesting Workshop · rotation', '筑巢工房 · 周替一览', '巣づくり工房・週替わり')}</p>
            <h1 class="nw-title">${T('Nesting Workshop', '筑巢工房', '巣づくり工房')}</h1>
            <p class="nw-lede">${T(
              `Every Friday the workshop swaps its stock. ${n} weeks make one full cycle; these ${allList.length} props are what you can buy or have bought.`,
              `每周五换一批货，${n} 周一巡。这一页收着工房能买的 ${allList.length} 件道具，还标了你已经有几件。`,
              `毎週金曜に入れ替わる工房の品。${n}週で一巡し、ここには買える${allList.length}点をまとめています。`
            )}</p>
          </div>
          <div class="nw-hero-stat">
            <span class="nw-figure nw-figure-lg">${ownedAll}<span class="nw-figure-den">/${allList.length}</span></span>
            <span class="nw-stat-label">${T('owned', '已持有', '所持')}</span>
            <span class="nw-bar"><i style="width:${pct}%"></i></span>
          </div>
        </header>

        <nav class="nw-rail" aria-label="${T('Weeks', '周次', '週')}">${rail}</nav>

        <section class="nw-now" id="nwThisWeek">
          <div class="nw-now-side">
            <p class="nw-kicker">${T('On sale now', '本周在售', 'いま並んでいる品')}</p>
            <p class="nw-weeknum">${now.index + 1}<span class="nw-weeknum-den">/${n}</span></p>
            <p class="nw-range">${fmtDate(now.start)} — ${fmtDate(now.end)}</p>
            <p class="nw-countdown">${T('Changes in ', '距离换新还有 ', '入れ替わりまで ')}<b id="nwLeft">${fmtLeft(now.end.getTime() + 1000 - Date.now())}</b></p>
            <p class="nw-next">${T('Then ', '下次 ', '次は ')}${weekLabel(nextIndex)} ${T('on ', '', '')}${fmtShort(weekStartReal(now.k + 1))}</p>
          </div>
          <div class="nw-now-items">
            <div class="nw-now-head">
              <span class="nw-now-title">${T("This week's props", '本周道具', '今週の品')}</span>
              ${statLine(thisWeek)}
            </div>
            ${gridHtml(thisWeek)}
            <p class="nw-now-cost">${remainHtml(thisWeek)}</p>
          </div>
        </section>

        <section class="nw-block">
          <div class="nw-block-head">
            <h2 class="nw-block-title">${T('Always available', '常设 · 随时可买', '常設・いつでも買える')}</h2>
            ${statLine(NESTING_PERMANENT)}
          </div>
          ${gridHtml(NESTING_PERMANENT)}
          ${remainHtml(NESTING_PERMANENT) ? `<p class="nw-block-foot">${remainHtml(NESTING_PERMANENT)}</p>` : ''}
        </section>

        <section class="nw-upcoming">
          <div class="nw-block-head">
            <h2 class="nw-block-title">${T('Upcoming weeks', '接下来的几周', 'これからの週')}</h2>
            <p class="nw-block-hint">${T('Tap a week to see its props', '点开某周可看那周的道具', '週を押すと品が出ます')}</p>
          </div>
          ${weeks.slice(1).map(w => {
            const list = NESTING_ROTATIONS[w.i];
            const owned = list.filter(isOwned).length;
            return `
            <details class="nw-week" data-week="${w.i}">
              <summary>
                <span class="nw-week-main">
                  <span class="nw-week-name">${weekLabel(w.i)}</span>
                  <span class="nw-week-date">${fmtDate(w.start)} — ${fmtDate(w.end)}${w.off === 1 ? ` · ${T('next week', '下周', '来週')}` : ''}</span>
                </span>
                <span class="nw-week-meta">${owned}/${list.length}</span>
                <span class="nw-week-caret" aria-hidden="true"><svg class="inline-icon" width="12" height="12" style="stroke:currentColor"><use href="#i-chevron-right"/></svg></span>
              </summary>
              ${gridHtml(list)}
              ${remainHtml(list) ? `<p class="nw-block-foot">${remainHtml(list)}</p>` : ''}
            </details>`;
          }).join('')}
        </section>

        ${others.length ? `
        <section class="nw-block">
          <div class="nw-block-head">
            <h2 class="nw-block-title">${T('Not in the rotation', '不在当前轮换中的物品', '今の週替わりに無い品')}</h2>
            ${statLine(others)}
          </div>
          <p class="nw-block-hint">${T('Sold before the 2024 shop change, or given for free.', '2024 年改版前工房出售的物品，或免费获得的物品。', '以前の工房（2024年の変更前）で売っていた品や、無料でもらえた品です。')}</p>
          ${gridHtml(others)}
        </section>` : ''}

        <p class="nw-note">${T('The workshop changes its props every Friday (Pacific time). The rotation follows <a href="https://sky-planner.com/shop/nesting" target="_blank" rel="noopener noreferrer">Sky Planner</a>; TGC sometimes changes the order, and props from more than one week may be on sale at once. Tap an item to mark it as owned.', '工房每周五（太平洋时间 0 点；日本时间夏令时 16:00、其余 17:00）换新一批道具，顺序参照 <a href="https://sky-planner.com/shop/nesting" target="_blank" rel="noopener noreferrer">Sky Planner</a> 的排表。官方有时会调整顺序，也可能同时上架两周的道具。点击道具即可切换持有状态。', '工房の品は毎週金曜（太平洋時間の0時。日本時間では夏時間中16:00、それ以外は17:00）に入れ替わります。週の順は <a href="https://sky-planner.com/shop/nesting" target="_blank" rel="noopener noreferrer">Sky Planner</a> の表に合わせています。運営が順番を変えたり、2週分の品が同時に並ぶことがあります。品を押すと所持を切り替えられます。')}</p>
        <p class="nw-jumpnote"><a href="#nwThisWeek" class="nw-jump">${T('Back to this week', '回到本周', '今週へ戻る')}</a></p>
      </div>
    </div>`;

  const jump = containerEl.querySelector('.nw-jump');
  if (jump) jump.addEventListener('click', ev => {
    ev.preventDefault();
    containerEl.querySelector('#nwThisWeek')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  // 開いた週のチップを強調
  containerEl.querySelectorAll('details[data-week]').forEach(dt => {
    dt.addEventListener('toggle', () => {
      if (!dt.open) return;
      containerEl.querySelectorAll('.nw-chip').forEach(c => c.classList.toggle('is-open', c.dataset.weekChip === dt.dataset.week));
    });
  });
}

function toggleOwned(cat, id) {
  if (!containerEl) return;
  const s = st(cat);
  s.owned[id] = !s.owned[id];
  saveCategoryState(cat, s.owned, s.fav, itemsByCat.get(cat) || []);
  if (s.owned[id]) recordItemAcquire(cat, id); else removeItemAcquireRecord(id);
  try { checkAndUnlockTitles(); } catch (e) { /* 称号の判定に失敗しても所持の切り替えは続ける */ }
  // 同じ品が常設と週の両方に出ることがあるので、全部まとめて描き直す（スクロール位置は保つ）
  const y = window.scrollY;
  const openWeeks = [...containerEl.querySelectorAll('details[data-week]')].filter(d => d.open).map(d => d.dataset.week);
  render();
  appendItemFooter(containerEl, 'nesting');
  openWeeks.forEach(w => { const d = containerEl.querySelector(`details[data-week="${w}"]`); if (d) d.open = true; });
  window.scrollTo(0, y);
  const again = containerEl.querySelector(`[data-act="toggle-owned"][data-cat="${cat}"][data-id="${id}"]`);
  if (again && document.activeElement === document.body) again.focus({ preventScroll: true });
}

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const el = document.createElement('style');
  el.id = STYLE_ID;
  el.textContent = `
.nesting-view { --nw-accent: var(--orange); }
.nesting-view .nw-wrap { max-width: 720px; margin: 0 auto; }
@media (min-width: 860px) { .nesting-view .nw-wrap { max-width: 960px; } }

/* ── 見出し ── */
.nesting-view .nw-hero { display: grid; gap: 18px; padding: 14px 2px 4px; }
@media (min-width: 720px) { .nesting-view .nw-hero { grid-template-columns: 1fr auto; align-items: end; gap: 32px; } }
.nesting-view .nw-eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: var(--text-2); }
.nesting-view .nw-title { margin-top: 8px; font-size: clamp(30px, 5.4vw, 44px); font-weight: 700; letter-spacing: -0.035em; line-height: 1.02; color: var(--text); text-wrap: balance; }
.nesting-view .nw-lede { margin-top: 12px; max-width: 46ch; font-size: 13px; line-height: 1.7; color: var(--text-2); text-wrap: pretty; }
.nesting-view .nw-hero-stat { display: flex; flex-direction: row; align-items: center; flex-wrap: wrap; gap: 4px 10px; }
.nesting-view .nw-hero-stat .nw-bar { margin-top: 0; flex: 1 1 90px; min-width: 90px; }
@media (min-width: 720px) { .nesting-view .nw-hero-stat { flex-direction: column; align-items: flex-end; text-align: right; } .nesting-view .nw-hero-stat .nw-bar { flex: 0 0 auto; } }
.nesting-view .nw-figure { font-size: 15px; font-weight: 700; color: var(--text); font-variant-numeric: tabular-nums; }
.nesting-view .nw-figure-lg { font-size: 30px; letter-spacing: -0.02em; line-height: 1; }
.nesting-view .nw-figure-den { font-size: 0.62em; font-weight: 600; color: var(--text-2); letter-spacing: 0; }
.nesting-view .nw-stat-label { font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-2); }
.nesting-view .nw-bar { margin-top: 7px; width: 132px; height: 5px; border-radius: 999px; background: var(--sep); overflow: hidden; }
.nesting-view .nw-bar i { display: block; height: 100%; border-radius: inherit; background: var(--nw-accent); transition: width 0.4s cubic-bezier(0.22, 1, 0.36, 1); }

/* ── 週のレール ── */
.nesting-view .nw-rail { display: flex; gap: 8px; overflow-x: auto; padding: 18px 2px 10px; margin: 0 -2px; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
.nesting-view .nw-rail::-webkit-scrollbar { display: none; }
.nesting-view .nw-chip {
  flex: 0 0 auto; display: flex; flex-direction: column; align-items: center; gap: 1px;
  position: relative; min-width: 54px; height: 60px; justify-content: center; padding: 8px 10px; border: 1px solid var(--sep); border-radius: 12px;
  background: var(--card); color: var(--text-2); font-family: inherit; cursor: pointer;
  transition: transform 0.18s ease, border-color 0.18s ease, background 0.18s ease, color 0.18s ease;
}
.nesting-view .nw-chip:hover { transform: translateY(-2px); border-color: var(--text-3); color: var(--text); }
.nesting-view .nw-chip:active { transform: scale(0.97); }
.nesting-view .nw-chip:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
.nesting-view .nw-chip-n { font-size: 15px; font-weight: 700; line-height: 1.1; color: inherit; font-variant-numeric: tabular-nums; }
.nesting-view .nw-chip-d { font-size: 10px; letter-spacing: 0.02em; font-variant-numeric: tabular-nums; opacity: 0.9; }
.nesting-view .nw-chip.is-now, .nesting-view .nw-chip.is-open { background: var(--text); border-color: var(--text); color: var(--bg); }
.nesting-view .nw-chip.is-now .nw-chip-tag { position: absolute; left: 0; right: 0; bottom: 4px; font-size: 8.5px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--nw-accent); }

/* ── 今週 ── */
.nesting-view .nw-now {
  margin-top: 10px; padding: 22px; border-radius: 20px; background: var(--card);
  box-shadow: 0 1px 2px rgba(0,0,0,0.04), 0 10px 30px -24px rgba(0,0,0,0.5);
  display: grid; gap: 20px; scroll-margin-top: 16px;
}
@media (min-width: 720px) { .nesting-view .nw-now { grid-template-columns: 200px 1fr; gap: 32px; padding: 26px; } }
.nesting-view .nw-now-side { display: flex; flex-direction: column; gap: 4px; }
.nesting-view .nw-kicker { font-size: 10px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--nw-accent); }
.nesting-view .nw-weeknum { font-size: 46px; font-weight: 700; letter-spacing: -0.04em; line-height: 1; color: var(--text); font-variant-numeric: tabular-nums; }
.nesting-view .nw-weeknum-den { margin-left: 2px; font-size: 15px; font-weight: 600; color: var(--text-2); letter-spacing: 0; }
.nesting-view .nw-range { margin-top: 6px; font-size: 12px; line-height: 1.5; color: var(--text-2); font-variant-numeric: tabular-nums; }
.nesting-view .nw-countdown { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--sep); font-size: 12px; color: var(--text-2); line-height: 1.5; }
.nesting-view .nw-countdown b { display: block; font-size: 20px; font-weight: 700; letter-spacing: -0.01em; color: var(--text); font-variant-numeric: tabular-nums; }
.nesting-view .nw-next { font-size: 11px; color: var(--text-2); opacity: 0.9; }
.nesting-view .nw-now-items { min-width: 0; }
.nesting-view .nw-now-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.nesting-view .nw-now-title { font-size: 15px; font-weight: 700; letter-spacing: -0.01em; color: var(--text); }
.nesting-view .nw-now-cost { margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--sep); font-size: 12px; line-height: 1.5; color: var(--text-2); font-variant-numeric: tabular-nums; }

/* ── 品タイル ── */
.nesting-view .nw-item-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(88px, 1fr)); gap: 16px 12px; align-items: start; }
@media (min-width: 720px) { .nesting-view .nw-item-grid { grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 18px 14px; } .nesting-view .nw-now-items .nw-item-grid { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); } }
.nesting-view .nw-tile { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.nesting-view .nw-tile-frame {
  position: relative; display: block; width: 100%; aspect-ratio: 1 / 1; padding: 0; overflow: hidden;
  border: 2px solid transparent; border-radius: 14px; background: var(--bg);
  font-family: inherit; cursor: pointer;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease, border-color 0.18s ease;
}
.nesting-view .nw-tile-frame:hover { transform: translateY(-3px); box-shadow: 0 10px 22px -14px rgba(28,28,30,0.55); }
.nesting-view .nw-tile-frame:active { transform: translateY(-1px) scale(0.985); }
.nesting-view .nw-tile-frame:focus-visible { outline: 2px solid var(--blue); outline-offset: 3px; }
.nesting-view .nw-tile-frame.is-owned { border-color: var(--green); }
.nesting-view .nw-tile-img { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; filter: grayscale(1) opacity(0.42); transition: filter 0.22s ease; }
.nesting-view .nw-tile-frame.is-owned .nw-tile-img { filter: none; }
.nesting-view .nw-tile-img img { width: 100%; height: 100%; object-fit: contain; padding: 13%; display: block; }
.nesting-view .nw-tile-img.nw-img-fallback img { display: none; }
.nesting-view .nw-tile-fallback { display: none; color: var(--text-3); }
.nesting-view .nw-tile-img.nw-img-fallback .nw-tile-fallback { display: block; }
.nesting-view .nw-tile-check {
  position: absolute; top: 7px; right: 7px; display: grid; place-items: center;
  width: 18px; height: 18px; border-radius: 999px; background: var(--green); color: #fff;
  opacity: 0; transform: scale(0.8); transition: opacity 0.18s ease, transform 0.18s ease;
}
.nesting-view .nw-tile-frame.is-owned .nw-tile-check { opacity: 1; transform: scale(1); }
.nesting-view .nw-price {
  position: absolute; left: 6px; bottom: 6px; display: inline-flex; align-items: center; gap: 3px;
  padding: 2px 6px; border-radius: 999px; background: rgba(255,255,255,0.82);
  -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
  font-size: 10.5px; font-weight: 700; line-height: 1.4; color: var(--text-2); font-variant-numeric: tabular-nums;
}
[data-theme="dark"] .nesting-view .nw-price { background: rgba(28,28,30,0.78); }
.nesting-view .nw-price .inline-icon { stroke: currentColor; color: currentColor; }
.nesting-view .nw-tile-name {
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  font-size: 12.5px; line-height: 1.45; color: var(--text); text-decoration: none; text-wrap: pretty;
  min-height: 2.9em;
}
.nesting-view .nw-tile-name:hover { color: var(--blue); }

/* ── 常設・その他 ── */
.nesting-view .nw-block { margin-top: 22px; padding: 20px; border-radius: 20px; background: var(--card); box-shadow: 0 1px 2px rgba(0,0,0,0.04); }
.nesting-view .nw-block-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding-bottom: 12px; margin-bottom: 16px; border-bottom: 1px solid var(--sep); }
.nesting-view .nw-block-title { font-size: 15px; font-weight: 700; letter-spacing: -0.01em; color: var(--text); }
.nesting-view .nw-block-hint { font-size: 11.5px; color: var(--text-2); }
.nesting-view .nw-block-foot { margin-top: 12px; font-size: 11.5px; line-height: 1.5; color: var(--text-2); font-variant-numeric: tabular-nums; }

/* ── これからの週（折りたたみ） ── */
.nesting-view .nw-upcoming { margin-top: 22px; padding: 20px; border-radius: 20px; background: var(--card); box-shadow: 0 1px 2px rgba(0,0,0,0.04); }
.nesting-view .nw-upcoming .nw-block-head { margin-bottom: 0; }
.nesting-view .nw-week { border-bottom: 1px solid var(--sep); }
.nesting-view .nw-week summary {
  display: grid; grid-template-columns: 1fr auto 18px; align-items: center; gap: 12px;
  padding: 13px 2px; cursor: pointer; list-style: none;
  transition: background 0.18s ease, padding-left 0.18s ease;
}
.nesting-view .nw-week summary::-webkit-details-marker { display: none; }
.nesting-view .nw-week summary:hover { background: var(--bg); padding-left: 8px; }
.nesting-view .nw-week summary:focus-visible { outline: 2px solid var(--blue); outline-offset: -2px; }
.nesting-view .nw-week-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.nesting-view .nw-week-name { font-size: 15px; font-weight: 700; letter-spacing: -0.01em; color: var(--text); }
.nesting-view .nw-week[open] .nw-week-name { color: var(--text); }
.nesting-view .nw-week-date { font-size: 11px; color: var(--text-2); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nesting-view .nw-week-meta { font-size: 11px; font-weight: 600; color: var(--text-2); font-variant-numeric: tabular-nums; }
.nesting-view .nw-week-caret { display: grid; place-items: center; color: var(--text-3); transition: transform 0.22s ease, color 0.18s ease; }
.nesting-view .nw-week[open] .nw-week-caret { transform: rotate(90deg); color: var(--text); }
.nesting-view .nw-week[open] { padding-bottom: 4px; }
.nesting-view .nw-week > .nw-item-grid { padding: 6px 2px 14px; }

/* ── 脚注 ── */
.nesting-view .nw-note { margin: 34px 2px 0; max-width: 62ch; font-size: 11.5px; line-height: 1.8; color: var(--text-2); text-wrap: pretty; }
.nesting-view .nw-note a { color: var(--blue); text-decoration: none; border-bottom: 1px solid var(--blue-bg); }
.nesting-view .nw-jumpnote { margin-top: 12px; }
.nesting-view .nw-jump { font-size: 12px; font-weight: 600; color: var(--blue); text-decoration: none; }

@media (prefers-contrast: more) {
  .nesting-view .nw-now, .nesting-view .nw-tile-frame { border-color: var(--text-2); }
}
@media (prefers-reduced-motion: reduce) {
  .nesting-view .nw-chip, .nesting-view .nw-tile-frame, .nesting-view .nw-bar i, .nesting-view .nw-week-caret { transition: none; }
}
`;
  document.head.appendChild(el);
}
