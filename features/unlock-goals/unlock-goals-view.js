/* ================================================================
   🎯 解锁目标计算器（#/unlock-goals）。勾选想要的物品 / 先祖节点，
   跨先祖、活动、商店汇总总花费（蜡烛/爱心/升华/季蜡/季心/活动票分开），
   输入现有库存算还差多少、按每日获取量还差几天。

   逻辑借鉴 SkyGame-Planner（Silverfeelin，MIT）的 goals /
   unlock-calculator 思路，本文件为自行重写的单文件模块，未搬其
   代码与图标素材。数据全部用站内现有的：
     - 物品：features/item/data/cost-data.js 价格表
     - 先祖节点：features/season-calc/skydata/data/spirits.json
       （常驻现价 / 已复刻复刻价 / 未复刻季蜡，与先祖计算器同口径）
     - 活动/商店等价格表外条目：自定义添加（名称+货币+数量）
   勾选与库存存 unlockGoals_v1（蜡烛/爱心/季心与愿望清单共用
   wishOwnCurrency）。免费/课金/奖励物品不计入货币汇总。
   ================================================================ */
import { CURRENT_LANG, escapeHtml, pickLang } from '../../js/i18n.js';
import { zhTr } from '../../js/i18n-zh.js';
import { nsKey } from '../../js/state.js';
import { injectStylesheet } from '../bingo/bingo-view.js';

const t = (ja, en, zh) => CURRENT_LANG === 'zh' ? (zh ?? zhTr(ja)) : pickLang(en, ja);
const STORE_KEY = 'unlockGoals_v1';
const RENDER_CAP = 240;

const CURRENCIES = [
  { key: 'candle', ja: 'キャンドル', en: 'Candles', zh: '蜡烛', icon: '🕯' },
  { key: 'heart', ja: 'ハート', en: 'Hearts', zh: '爱心', icon: '♥' },
  { key: 'starCandle', ja: '星のキャンドル', en: 'Ascended candles', zh: '升华蜡烛', icon: '✦' },
  { key: 'seasonCandle', ja: '季節キャンドル', en: 'Season candles', zh: '季蜡', icon: '🕯' },
  { key: 'seasonHeart', ja: '季節ハート', en: 'Season hearts', zh: '季心', icon: '♥' },
  { key: 'ticket', ja: 'イベントチケット', en: 'Event tickets', zh: '活动票', icon: '🎟' },
];
const CUR_KEYS = CURRENCIES.map(c => c.key);
const curLabel = k => { const c = CURRENCIES.find(x => x.key === k); return c ? t(c.ja, c.en, c.zh) : k; };

let containerEl = null;
let token = 0;
let entries = [];        // {id, tab:'item'|'spirit', name, sub, costs:{cur:amt}}
let state = null;        // {sel:[id], custom:[{id,name,cur,amt}], inv:{}, perDay:{candle,seasonCandle}}
let tab = 'item';
let query = '';

function readJson(key, fb) { try { const v = JSON.parse(localStorage.getItem(nsKey(key))); return v == null ? fb : v; } catch (e) { return fb; } }
function writeJson(key, v) { try { localStorage.setItem(nsKey(key), JSON.stringify(v)); } catch (e) { /* noop */ } }

function readState() {
  const s = readJson(STORE_KEY, {});
  const shared = readJson('wishOwnCurrency', {});
  const inv = {};
  CUR_KEYS.forEach(k => {
    const v = (s.inv && s.inv[k] != null) ? s.inv[k] : shared[k];
    inv[k] = Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  });
  return {
    sel: Array.isArray(s.sel) ? s.sel.filter(x => typeof x === 'string') : [],
    custom: Array.isArray(s.custom) ? s.custom.filter(c => c && CUR_KEYS.includes(c.cur) && c.amt > 0).slice(0, 200) : [],
    inv,
    perDay: {
      candle: s.perDay && s.perDay.candle > 0 ? Math.min(999, Math.floor(s.perDay.candle)) : 15,
      seasonCandle: s.perDay && s.perDay.seasonCandle > 0 ? Math.min(99, Math.floor(s.perDay.seasonCandle)) : 5,
    },
  };
}
function writeState() {
  writeJson(STORE_KEY, state);
  const shared = readJson('wishOwnCurrency', {});
  shared.candle = state.inv.candle; shared.heart = state.inv.heart; shared.seasonHeart = state.inv.seasonHeart;
  writeJson('wishOwnCurrency', shared);
}

export function mount(container) {
  injectStylesheet();
  injectStyles();
  containerEl = container;
  state = readState();
  tab = 'item'; query = '';
  container.innerHTML = `<div class="unlock-goals-view fun-view"><div class="fun-wrap"><div class="rc-loading"><span class="rt-spinner"></span></div></div></div>`;
  const my = ++token;
  Promise.all([
    import('../item/data/cost-data.js'),
    fetch('features/season-calc/skydata/data/spirits.json').then(r => r.ok ? r.json() : null).catch(() => null),
  ]).then(([costMod, spirits]) => {
    if (my !== token || !containerEl) return;
    entries = [...itemEntries(costMod.ITEM_COST_DATA), ...spiritEntries(spirits)];
    render();
    root().addEventListener('click', onClick);
    root().addEventListener('input', onInput);
    root().addEventListener('change', onChange);
  }).catch(() => {
    if (my !== token || !containerEl) return;
    root().querySelector('.fun-wrap').innerHTML = `<p class="ug-dim">${t('データの読み込みに失敗しました。', 'Failed to load data.', '数据加载失败，刷新试试。')}</p>`;
  });
}
export function unmount() { token++; containerEl = null; }
function root() { return containerEl && containerEl.querySelector('.unlock-goals-view'); }

/* 物品价格表 → 可勾选条目（只收货币计价的） */
function itemEntries(costData) {
  const out = [];
  Object.entries(costData || {}).forEach(([cat, list]) => {
    (list || []).forEach(e => {
      const c = e.cost || {};
      if (!CUR_KEYS.includes(c.type) || !(c.value > 0)) return;
      out.push({
        id: `item:${cat}:${e.id}`, tab: 'item',
        name: CURRENT_LANG === 'zh' ? (e.nameZh || zhTr(e.name) || e.name) : pickLang(e.nameEn || e.name, e.name),
        sub: e.source || '',
        costs: { [c.type]: c.value },
      });
    });
  });
  return out;
}

/* 先祖节点 → 可勾选条目。cst 按 cur 计（c=蜡烛/sc=季蜡），
   名称里的 ♥n/✦n/🎟n 是爱心/升华/活动票花费。免费节点不收。 */
function spiritEntries(data) {
  if (!data) return [];
  const langData = data[CURRENT_LANG === 'zh' ? 'zh' : CURRENT_LANG === 'en' ? 'en' : 'zh-hant'] || data.zh || {};
  const out = [];
  Object.entries(langData).forEach(([group, spirits]) => {
    Object.entries(spirits || {}).forEach(([sid, sp]) => {
      (sp.items || []).forEach((it, idx) => {
        const costs = {};
        if (it.cst > 0) costs[it.cur === 'sc' ? 'seasonCandle' : 'candle'] = it.cst;
        const heart = /♥\s*(\d+)/.exec(it.nm); if (heart) costs.heart = Number(heart[1]);
        const star = /✦\s*(\d+)/.exec(it.nm); if (star) costs.starCandle = Number(star[1]);
        const ticket = /🎟\s*(\d+)/.exec(it.nm); if (ticket) costs.ticket = Number(ticket[1]);
        if (!Object.keys(costs).length) return;
        out.push({
          id: `spirit:${group}:${sid}:${idx}`, tab: 'spirit',
          name: `${sp.name} · ${it.nm.replace(/\s*[♥✦🎟]\s*\d+\s*$/, '')}`,
          sub: `${group} · Lv.${it.level}`,
          costs,
        });
      });
    });
  });
  return out;
}

function totals() {
  const sel = new Set(state.sel);
  const sum = {}; CUR_KEYS.forEach(k => { sum[k] = 0; });
  let count = 0;
  entries.forEach(e => {
    if (!sel.has(e.id)) return;
    count++;
    Object.entries(e.costs).forEach(([k, v]) => { sum[k] += v; });
  });
  state.custom.forEach(c => { count++; sum[c.cur] += c.amt; });
  return { sum, count };
}

const num = n => n.toLocaleString('en-US');
const costText = costs => Object.entries(costs).map(([k, v]) => `${curLabel(k)} ${num(v)}`).join(' + ');

function visibleEntries() {
  const q = query.trim().toLowerCase();
  const sel = new Set(state.sel);
  return entries
    .filter(e => e.tab === tab && (!q || e.name.toLowerCase().includes(q) || e.sub.toLowerCase().includes(q)))
    .sort((a, b) => (sel.has(b.id) - sel.has(a.id)) || a.name.localeCompare(b.name));
}

function render() {
  const wrap = root().querySelector('.fun-wrap');
  wrap.innerHTML = `
    <div class="fun-head">
      <h1 class="fun-h1"><svg class="inline-icon" width="24" height="24" aria-hidden="true"><use href="#i-check"/></svg>${t('解放目標計算機', 'Unlock Goal Calculator', '解锁目标计算器')}</h1>
      <p class="fun-lead">${t(
        '欲しいアイテムや精霊ノードにチェックを入れると、合計と不足分、集める日数を出します。',
        'Tick the items and spirit nodes you want to see the total cost, what is still missing, and how many days of gathering it takes.',
        '勾选想要的物品和先祖节点，汇总总花费、还差多少、按每日获取量还差几天。')}</p>
    </div>
    <section class="fun-panel ug-card" id="ug-summary"></section>
    <section class="fun-panel ug-card">
      <div class="ug-tabs" role="tablist">
        ${[['item', t('アイテム', 'Items', '物品')], ['spirit', t('精霊ノード', 'Spirit nodes', '先祖节点')], ['custom', t('活動・商店（手入力）', 'Events / shop (manual)', '活动·商店（自定义）')]]
          .map(([k, label]) => `<button class="ug-tab${tab === k ? ' on' : ''}" data-tab="${k}">${label}</button>`).join('')}
      </div>
      ${tab === 'custom' ? customHtml() : `
        <input class="fun-input ug-search" type="search" data-search value="${escapeHtml(query)}"
          placeholder="${t('名前・出典で検索', 'Search by name or source', '按名称 / 来源搜索')}">
        <div class="ug-list" id="ug-list"></div>`}
    </section>`;
  renderSummary();
  if (tab !== 'custom') renderList();
}

function renderList() {
  const el = root() && root().querySelector('#ug-list');
  if (!el) return;
  const sel = new Set(state.sel);
  const list = visibleEntries();
  const shown = list.slice(0, RENDER_CAP);
  el.innerHTML = shown.map(e => `
    <label class="ug-row${sel.has(e.id) ? ' on' : ''}">
      <input type="checkbox" data-sel="${escapeHtml(e.id)}" ${sel.has(e.id) ? 'checked' : ''}>
      <span class="ug-row-main"><span class="ug-row-name">${escapeHtml(e.name)}</span>
      ${e.sub ? `<span class="ug-row-sub">${escapeHtml(e.sub)}</span>` : ''}</span>
      <span class="ug-row-cost">${costText(e.costs)}</span>
    </label>`).join('')
    + (list.length > shown.length ? `<p class="ug-dim">${t(
        `全${num(list.length)}件中${num(shown.length)}件を表示中。検索で絞り込んでください（チェック済みは常時先頭）。`,
        `Showing ${num(shown.length)} of ${num(list.length)}. Search to narrow down (ticked items stay on top).`,
        `共 ${num(list.length)} 件，显示前 ${num(shown.length)} 件，搜索可缩小范围（已勾选的排最前）。`)}</p>` : '')
    + (!list.length ? `<p class="ug-dim">${t('該当するものがありません。', 'Nothing matches.', '没有符合的条目。')}</p>` : '');
}

function customHtml() {
  return `
    <p class="ug-dim">${t(
      '価格表に無い活動・商店アイテムは、名前と価格を手入力で足せます。',
      'For event or shop items missing from the price table, add them by name and cost.',
      '价格表里没有的活动 / 商店物品，在这里手动加名称和花费。')}</p>
    <div class="ug-custom-add">
      <input class="fun-input" data-custom-name placeholder="${t('名前', 'Name', '名称')}" maxlength="60">
      <select class="fun-input" data-custom-cur>
        ${CURRENCIES.map(c => `<option value="${c.key}">${curLabel(c.key)}</option>`).join('')}
      </select>
      <input class="fun-input ug-amt" type="number" inputmode="numeric" min="1" data-custom-amt placeholder="0">
      <button class="ug-add" data-custom-add>${t('追加', 'Add', '添加')}</button>
    </div>
    <div class="ug-list">
      ${state.custom.map(c => `
        <div class="ug-row on">
          <span class="ug-row-main"><span class="ug-row-name">${escapeHtml(c.name)}</span></span>
          <span class="ug-row-cost">${costText({ [c.cur]: c.amt })}</span>
          <button class="ug-del" data-custom-del="${escapeHtml(c.id)}" aria-label="delete">✕</button>
        </div>`).join('') || `<p class="ug-dim">${t('まだありません。', 'Nothing yet.', '还没有自定义条目。')}</p>`}
    </div>`;
}

function renderSummary() {
  const el = root() && root().querySelector('#ug-summary');
  if (!el) return;
  const { sum, count } = totals();
  const rows = CURRENCIES.filter(c => sum[c.key] > 0 || state.inv[c.key] > 0).map(c => {
    const total = sum[c.key], have = state.inv[c.key], short = Math.max(0, total - have);
    const rate = state.perDay[c.key];
    const days = short > 0 && rate ? Math.ceil(short / rate) : 0;
    return `<div class="ug-sum-row">
      <span class="ug-sum-cur">${c.icon} ${curLabel(c.key)}</span>
      <span class="ug-sum-total">${t('合計', 'Total', '总计')} <strong>${num(total)}</strong></span>
      <label class="ug-sum-inv">${t('手持ち', 'Have', '现有')}
        <input class="fun-input ug-amt" type="number" inputmode="numeric" min="0" data-inv="${c.key}" value="${have || ''}" placeholder="0"></label>
      <span class="ug-sum-short${short ? ' short' : ' ok'}">${short
        ? `${t('あと', 'Short', '还差')} ${num(short)}${days ? ` · ${t(`約${days}日`, `~${days} days`, `约 ${days} 天`)}` : ''}`
        : t('足りています', 'Covered', '够了')}</span>
    </div>`;
  }).join('');
  el.innerHTML = `
    <h2 class="fun-h2">${t('目標の合計', 'Goal total', '目标汇总')} <span class="ug-dim">(${t(`${count}件選択中`, `${count} selected`, `已选 ${count} 件`)})</span></h2>
    ${count ? rows : `<p class="ug-dim">${t('下の一覧から欲しいものにチェックを入れてください。', 'Tick what you want in the list below.', '在下面勾选想要的物品或节点，这里会汇总。')}</p>`}
    <div class="ug-rates">
      <label>${t('1日のキャンドル', 'Candles / day', '每天蜡烛')}
        <input class="fun-input ug-amt" type="number" inputmode="numeric" min="1" data-rate="candle" value="${state.perDay.candle}"></label>
      <label>${t('1日の季節キャンドル', 'Season candles / day', '每天季蜡')}
        <input class="fun-input ug-amt" type="number" inputmode="numeric" min="1" data-rate="seasonCandle" value="${state.perDay.seasonCandle}"></label>
      ${count ? `<button class="ug-clear" data-clear>${t('選択をすべて外す', 'Clear all', '清空勾选')}</button>` : ''}
    </div>
    <p class="ug-dim">${t(
      '精霊ノードの価格は精霊計算機と同じ基準（常駐は現在価格、再訪済みは再訪価格、未再訪は季節価格）です。無料・課金・報酬アイテムは集計に入りません。',
      'Spirit node prices follow the Spirit Calculator (permanent: current, traveled: traveling price, not yet traveled: season price). Free, paid and reward items are not counted.',
      '先祖节点价格与先祖计算器同口径（常驻现价 / 已复刻复刻价 / 未复刻季蜡价）。免费、课金、奖励物品不计入汇总。')}</p>`;
}

function onClick(e) {
  const tabBtn = e.target.closest('[data-tab]');
  if (tabBtn) { tab = tabBtn.dataset.tab; render(); return; }
  if (e.target.closest('[data-clear]')) { state.sel = []; state.custom = []; writeState(); render(); return; }
  const del = e.target.closest('[data-custom-del]');
  if (del) { state.custom = state.custom.filter(c => c.id !== del.dataset.customDel); writeState(); render(); return; }
  if (e.target.closest('[data-custom-add]')) {
    const name = root().querySelector('[data-custom-name]').value.trim().slice(0, 60);
    const cur = root().querySelector('[data-custom-cur]').value;
    const amt = Math.floor(Number(root().querySelector('[data-custom-amt]').value));
    if (!name || !CUR_KEYS.includes(cur) || !(amt > 0)) return;
    state.custom.push({ id: `custom:${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`, name, cur, amt: Math.min(amt, 999999) });
    writeState(); render();
  }
}
function onInput(e) {
  const el = e.target;
  if (el.dataset.search != null) { query = el.value; renderList(); return; }
  if (el.dataset.inv) {
    const v = Math.floor(Number(el.value));
    state.inv[el.dataset.inv] = Number.isFinite(v) && v > 0 ? Math.min(v, 9999999) : 0;
    writeState(); renderSummary(); restoreFocus(el);
    return;
  }
  if (el.dataset.rate) {
    const v = Math.floor(Number(el.value));
    if (v > 0) { state.perDay[el.dataset.rate] = Math.min(v, 999); writeState(); renderSummary(); restoreFocus(el); }
  }
}
function restoreFocus(el) {
  const sel = el.dataset.inv ? `[data-inv="${el.dataset.inv}"]` : `[data-rate="${el.dataset.rate}"]`;
  const next = root() && root().querySelector(sel);
  if (next) { next.focus(); const v = next.value; next.value = ''; next.value = v; }
}
function onChange(e) {
  const id = e.target.dataset && e.target.dataset.sel;
  if (!id) return;
  const set = new Set(state.sel);
  if (e.target.checked) set.add(id); else set.delete(id);
  state.sel = [...set];
  writeState();
  renderSummary();
  const row = e.target.closest('.ug-row');
  if (row) row.classList.toggle('on', e.target.checked);
}

const STYLE_ID = 'unlock-goals-styles';
function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .unlock-goals-view .fun-wrap { max-width: 640px; }
    .unlock-goals-view .ug-card { gap: 10px; }
    .unlock-goals-view .ug-dim { margin: 0; font-size: 12.5px; line-height: 1.7; color: var(--hub-text-2); }
    .unlock-goals-view .ug-sum-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 8px 10px; border-radius: 12px; background: var(--hub-bg); border: 0.5px solid var(--hub-sep); font-size: 13.5px; }
    .unlock-goals-view .ug-sum-cur { font-weight: 700; min-width: 92px; }
    .unlock-goals-view .ug-sum-inv { display: inline-flex; align-items: center; gap: 6px; color: var(--hub-text-2); font-size: 12.5px; }
    .unlock-goals-view .ug-amt { width: 76px; text-align: center; font-variant-numeric: tabular-nums; }
    .unlock-goals-view .ug-sum-short { margin-left: auto; font-weight: 700; font-variant-numeric: tabular-nums; }
    .unlock-goals-view .ug-sum-short.ok { color: var(--hub-accent-ink); }
    .unlock-goals-view .ug-rates { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; font-size: 12.5px; color: var(--hub-text-2); }
    .unlock-goals-view .ug-rates label { display: inline-flex; align-items: center; gap: 6px; }
    .unlock-goals-view .ug-clear, .unlock-goals-view .ug-add { border: 0.5px solid var(--hub-sep); background: var(--hub-bg); color: var(--hub-text); border-radius: 999px; padding: 6px 14px; font-size: 12.5px; font-weight: 600; cursor: pointer; }
    .unlock-goals-view .ug-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
    .unlock-goals-view .ug-tab { border: 0.5px solid var(--hub-sep); background: var(--hub-bg); color: var(--hub-text-2); border-radius: 999px; padding: 7px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .unlock-goals-view .ug-tab.on { background: var(--hub-accent-bg); color: var(--hub-accent-ink); border-color: transparent; }
    .unlock-goals-view .ug-search { width: 100%; box-sizing: border-box; }
    .unlock-goals-view .ug-list { display: flex; flex-direction: column; gap: 6px; max-height: 52vh; overflow-y: auto; }
    .unlock-goals-view .ug-row { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 12px; border: 0.5px solid var(--hub-sep); background: var(--hub-bg); cursor: pointer; }
    .unlock-goals-view .ug-row.on { background: var(--hub-accent-bg); border-color: transparent; }
    .unlock-goals-view .ug-row input[type="checkbox"] { width: 18px; height: 18px; flex: none; accent-color: var(--hub-accent-ink); }
    .unlock-goals-view .ug-row-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .unlock-goals-view .ug-row-name { font-size: 13.5px; font-weight: 600; line-height: 1.4; }
    .unlock-goals-view .ug-row-sub { font-size: 11.5px; color: var(--hub-text-2); line-height: 1.4; }
    .unlock-goals-view .ug-row-cost { flex: none; font-size: 12.5px; font-weight: 700; font-variant-numeric: tabular-nums; text-align: right; }
    .unlock-goals-view .ug-custom-add { display: flex; gap: 6px; flex-wrap: wrap; }
    .unlock-goals-view .ug-custom-add [data-custom-name] { flex: 1; min-width: 140px; }
    .unlock-goals-view .ug-del { border: none; background: none; color: var(--hub-text-2); font-size: 14px; cursor: pointer; padding: 4px; }
  `;
  document.head.appendChild(style);
}
