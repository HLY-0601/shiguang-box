/* ================================================================
   🪽 永久翼 / 光翼清单（#/wing-checklist）。逐先祖勾永久翼领取
   状态、按地图勾光翼点位，汇总已领 / 总数与斗篷等级。

   逻辑借鉴 SkyGame-Planner（Silverfeelin，MIT）的 wing-buff /
   winged-light 清单思路，本文件为自行重写的单文件模块，未搬其
   代码与图标素材。数据与勾选记录全部复用站内光翼管理
   （features/wings/）：季节先祖 143 位、常驻先祖 37 位
   （含二阶共 49 翼）、光翼点位 124 个；勾选存同一份
   wingTracker_v1 / permWingTracker_v1 / lightChildrenTracker_v1，
   与 #/wings 完全同步，不产生第二份数据。
   ================================================================ */
import { CURRENT_LANG, escapeHtml, pickLang } from '../../js/i18n.js';
import { zhTr } from '../../js/i18n-zh.js';
import { injectStylesheet } from '../bingo/bingo-view.js';
import { SEASON_SPIRITS } from '../wings/data/season-spirits.js';
import { REALM_SPIRITS } from '../wings/data/realm-spirits.js';
import { LIGHT_CHILDREN } from '../wings/data/light-children.js';
import * as S from '../wings/wings-state.js';

const t = (ja, en, zh) => CURRENT_LANG === 'zh' ? (zh ?? zhTr(ja)) : pickLang(en, ja);
const L = o => CURRENT_LANG === 'zh' ? (zhTr(o.ja) || o.ja) : pickLang(o.en, o.ja);
const REALM_ZH = { '花鳥郷': '云巢', '孤島': '晨岛', '草原': '云野', '雨林': '雨林', '峡谷': '霞谷', '捨てられた地': '暮土', '書庫': '禁阁', '暴風域': '暴风眼', 'いにしえの追想': '破碎虚空' };
const realmName = o => CURRENT_LANG === 'zh' ? (REALM_ZH[o.ja] || zhTr(o.ja) || o.ja) : pickLang(o.en, o.ja);

let containerEl = null;
let tab = 'perm';        // 'perm' 永久翼 | 'light' 光翼点位
let query = '';
let onlyMissing = false;

export function mount(container) {
  injectStylesheet();
  injectStyles();
  containerEl = container;
  tab = 'perm'; query = ''; onlyMissing = false;
  container.innerHTML = `<div class="wing-checklist-view fun-view"><div class="fun-wrap"></div></div>`;
  render();
  root().addEventListener('click', onClick);
  root().addEventListener('input', onInput);
  root().addEventListener('change', onChange);
}
export function unmount() { containerEl = null; }
function root() { return containerEl && containerEl.querySelector('.wing-checklist-view'); }

function render() {
  const stats = S.getWingStats();
  const permGot = stats.seasonFeathers + stats.permFeathers;
  const permTotal = stats.seasonSpiritsTotal + stats.permTotal;
  root().querySelector('.fun-wrap').innerHTML = `
    <div class="fun-head">
      <h1 class="fun-h1"><svg class="inline-icon" width="24" height="24" aria-hidden="true"><use href="#i-wing"/></svg>${t('永久翼・光の子チェックリスト', 'Wing Buff & Winged Light Checklist', '永久翼 / 光翼清单')}</h1>
      <p class="fun-lead">${t(
        '精霊ごとの永久翼と、地方ごとの光の子をチェックして、集めた数をまとめます。チェックは光の翼管理と共通です。',
        'Tick off each spirit’s wing buff and each realm’s Children of Light. Checkmarks are shared with the Wing Tracker.',
        '逐先祖勾永久翼、按地图勾光翼点位，汇总已领数量。勾选与光翼管理共用同一份记录。')}</p>
    </div>
    <section class="fun-panel wc-card">
      <div class="wc-sum">
        <div class="wc-stat"><span class="wc-stat-num">${permGot}<small>/${permTotal}</small></span><span class="wc-stat-label">${t('永久翼', 'Wing buffs', '永久翼')}</span></div>
        <div class="wc-stat"><span class="wc-stat-num">${stats.lightChildrenGot}<small>/${stats.lightChildrenTotal}</small></span><span class="wc-stat-label">${t('光の子', 'Children of Light', '光翼点位')}</span></div>
        <div class="wc-stat"><span class="wc-stat-num">${stats.totalAll}</span><span class="wc-stat-label">${t('光の翼 合計（転生+1込み）', 'Total winged light (+1 rebirth)', '光翼总数（含转生+1）')}</span></div>
        <div class="wc-stat"><span class="wc-stat-num">Lv.${stats.capeLevel}</span><span class="wc-stat-label">${t('ケープレベル', 'Cape level', '斗篷等级')}</span></div>
      </div>
      <div class="wc-bar"><i style="width:${permTotal + stats.lightChildrenTotal ? Math.round((permGot + stats.lightChildrenGot) / (permTotal + stats.lightChildrenTotal) * 100) : 0}%"></i></div>
    </section>
    <section class="fun-panel wc-card">
      <div class="wc-tabs" role="tablist">
        <button class="wc-tab${tab === 'perm' ? ' on' : ''}" data-tab="perm">${t('永久翼（精霊）', 'Wing buffs (spirits)', '永久翼（先祖）')}</button>
        <button class="wc-tab${tab === 'light' ? ' on' : ''}" data-tab="light">${t('光の子（地方）', 'Children of Light (realms)', '光翼点位（地图）')}</button>
        <label class="wc-missing"><input type="checkbox" data-missing ${onlyMissing ? 'checked' : ''}>${t('未取得だけ', 'Missing only', '只看未领')}</label>
      </div>
      <input class="fun-input wc-search" type="search" data-search value="${escapeHtml(query)}"
        placeholder="${t('名前・季節・地方で検索', 'Search by name, season or realm', '按名称 / 季节 / 地图搜索')}">
      <div class="wc-list" id="wc-list"></div>
    </section>`;
  renderList();
}

/* 永久翼分组：常驻先祖（按地图，含二阶）+ 季节先祖（按季节） */
function permGroups() {
  const perm = S.loadPermTracker();
  const season = S.loadTracker();
  const groups = [];
  REALM_SPIRITS.forEach(({ realm, spirits }) => {
    const rows = [];
    spirits.forEach(sp => {
      const st = perm[sp.name.ja] || {};
      rows.push({ kind: 'realm', group: realm.ja, nameJa: sp.name.ja, tier: 'tier1', label: L(sp.name), sub: `${realmName(realm)} · ${t('一階', 'Tier 1', '一阶')} · ✦${sp.t1}`, got: !!st.tier1 });
      if (sp.t2) rows.push({ kind: 'realm', group: realm.ja, nameJa: sp.name.ja, tier: 'tier2', label: L(sp.name), sub: `${realmName(realm)} · ${t('二階', 'Tier 2', '二阶')} · ✦${sp.t2}`, got: !!st.tier2 });
    });
    groups.push({ title: `${realmName(realm)} · ${t('恒常精霊', 'Regular spirits', '常驻先祖')}`, rows });
  });
  SEASON_SPIRITS.forEach(({ season: se, spirits }) => {
    const checked = season[se.ja] || {};
    groups.push({
      title: L(se),
      rows: spirits.map(sp => ({ kind: 'season', group: se.ja, nameJa: sp.ja, label: L(sp), sub: `${L(se)} · ✦2`, got: !!checked[sp.ja] })),
    });
  });
  return groups;
}

function lightGroups() {
  const tracker = S.loadLightChildrenTracker();
  return LIGHT_CHILDREN.map(({ realm, areas }) => ({
    title: realmName(realm),
    rows: areas.flatMap(({ area, children }) => children.map(c => ({
      kind: 'light', id: c.id, label: CURRENT_LANG === 'zh' ? `${realmName(realm)} 光翼${(c.id.match(/_(\d+)$/) || [])[1] || ''}` : c.label,
      sub: `${realmName(realm)} · ${L(area)}`, got: !!tracker[c.id],
    }))),
  }));
}

function renderList() {
  const el = root() && root().querySelector('#wc-list');
  if (!el) return;
  const q = query.trim().toLowerCase();
  const groups = (tab === 'perm' ? permGroups() : lightGroups())
    .map(g => ({ ...g, rows: g.rows.filter(r => (!onlyMissing || !r.got) && (!q || r.label.toLowerCase().includes(q) || r.sub.toLowerCase().includes(q) || g.title.toLowerCase().includes(q))) }))
    .filter(g => g.rows.length);
  el.innerHTML = groups.map(g => {
    const got = g.rows.filter(r => r.got).length;
    return `<div class="wc-group">
      <div class="wc-group-head"><span>${escapeHtml(g.title)}</span><span class="wc-dim">${got}/${g.rows.length}</span>
        <button class="wc-mini" data-group-all="${escapeHtml(g.title)}">${t('全選択', 'All', '全选')}</button>
        <button class="wc-mini" data-group-none="${escapeHtml(g.title)}">${t('解除', 'None', '全不选')}</button></div>
      ${g.rows.map(r => `<label class="wc-row${r.got ? ' on' : ''}">
        <input type="checkbox" data-kind="${r.kind}" data-group="${escapeHtml(r.group || '')}" data-name="${escapeHtml(r.nameJa || '')}" data-tier="${r.tier || ''}" data-id="${r.id || ''}" ${r.got ? 'checked' : ''}>
        <span class="wc-row-main"><span class="wc-row-name">${escapeHtml(r.label)}</span><span class="wc-row-sub">${escapeHtml(r.sub)}</span></span>
        <span class="wc-row-state">${r.got ? t('取得済み', 'Collected', '已领') : t('未取得', 'Missing', '未领')}</span>
      </label>`).join('')}
    </div>`;
  }).join('') || `<p class="wc-dim">${t('該当するものがありません。', 'Nothing matches.', '没有符合的条目。')}</p>`;
}

function setRow(kind, group, nameJa, tier, id, checked) {
  const at = new Date().toISOString();
  if (kind === 'season') {
    const tr = S.loadTracker();
    tr[group] = tr[group] || {};
    if (checked) tr[group][nameJa] = { at }; else delete tr[group][nameJa];
    S.saveTracker(tr);
  } else if (kind === 'realm') {
    const tr = S.loadPermTracker();
    tr[nameJa] = tr[nameJa] || {};
    if (checked) tr[nameJa][tier] = { at }; else delete tr[nameJa][tier];
    S.savePermTracker(tr);
  } else if (kind === 'light') {
    const tr = S.loadLightChildrenTracker();
    if (checked) tr[id] = true; else delete tr[id];
    S.saveLightChildrenTracker(tr);
  }
}

function onClick(e) {
  const tabBtn = e.target.closest('[data-tab]');
  if (tabBtn) { tab = tabBtn.dataset.tab; render(); return; }
  const all = e.target.closest('[data-group-all]');
  const none = e.target.closest('[data-group-none]');
  if (!all && !none) return;
  const title = (all || none).dataset.groupAll || (all || none).dataset.groupNone;
  const groups = tab === 'perm' ? permGroups() : lightGroups();
  const g = groups.find(x => x.title === title);
  if (!g) return;
  g.rows.forEach(r => setRow(r.kind, r.group, r.nameJa, r.tier, r.id, !!all));
  render();
}
function onInput(e) {
  if (e.target.dataset.search != null) { query = e.target.value; renderList(); }
}
function onChange(e) {
  const el = e.target;
  if (el.dataset.missing != null) { onlyMissing = el.checked; renderList(); return; }
  if (!el.dataset.kind) return;
  setRow(el.dataset.kind, el.dataset.group, el.dataset.name, el.dataset.tier, el.dataset.id, el.checked);
  render();
  const search = root().querySelector('[data-search]');
  if (search && query) { /* 保持搜索词，render 已带回 */ }
}

const STYLE_ID = 'wing-checklist-styles';
function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .wing-checklist-view .fun-wrap { max-width: 640px; }
    .wing-checklist-view .wc-card { gap: 10px; }
    .wing-checklist-view .wc-dim { font-size: 12.5px; color: var(--hub-text-2); }
    .wing-checklist-view .wc-sum { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .wing-checklist-view .wc-stat { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 4px; border-radius: 12px; background: var(--hub-bg); border: 0.5px solid var(--hub-sep); text-align: center; }
    .wing-checklist-view .wc-stat-num { font-size: 19px; font-weight: 800; font-variant-numeric: tabular-nums; }
    .wing-checklist-view .wc-stat-num small { font-size: 12px; color: var(--hub-text-2); font-weight: 600; }
    .wing-checklist-view .wc-stat-label { font-size: 11px; color: var(--hub-text-2); line-height: 1.35; }
    .wing-checklist-view .wc-bar { height: 8px; border-radius: 999px; background: var(--hub-bg); border: 0.5px solid var(--hub-sep); overflow: hidden; }
    .wing-checklist-view .wc-bar i { display: block; height: 100%; background: var(--hub-accent-ink); border-radius: 999px; }
    .wing-checklist-view .wc-tabs { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    .wing-checklist-view .wc-tab { border: 0.5px solid var(--hub-sep); background: var(--hub-bg); color: var(--hub-text-2); border-radius: 999px; padding: 7px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .wing-checklist-view .wc-tab.on { background: var(--hub-accent-bg); color: var(--hub-accent-ink); border-color: transparent; }
    .wing-checklist-view .wc-missing { margin-left: auto; display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; color: var(--hub-text-2); cursor: pointer; }
    .wing-checklist-view .wc-search { width: 100%; box-sizing: border-box; }
    .wing-checklist-view .wc-list { display: flex; flex-direction: column; gap: 12px; max-height: 52vh; overflow-y: auto; }
    .wing-checklist-view .wc-group { display: flex; flex-direction: column; gap: 6px; }
    .wing-checklist-view .wc-group-head { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; padding: 2px 2px 0; }
    .wing-checklist-view .wc-mini { border: 0.5px solid var(--hub-sep); background: var(--hub-bg); color: var(--hub-text-2); border-radius: 999px; padding: 3px 10px; font-size: 11.5px; font-weight: 600; cursor: pointer; }
    .wing-checklist-view .wc-group-head .wc-mini:first-of-type { margin-left: auto; }
    .wing-checklist-view .wc-row { display: flex; align-items: center; gap: 10px; padding: 7px 10px; border-radius: 12px; border: 0.5px solid var(--hub-sep); background: var(--hub-bg); cursor: pointer; }
    .wing-checklist-view .wc-row.on { background: var(--hub-accent-bg); border-color: transparent; }
    .wing-checklist-view .wc-row input[type="checkbox"] { width: 18px; height: 18px; flex: none; accent-color: var(--hub-accent-ink); }
    .wing-checklist-view .wc-row-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .wing-checklist-view .wc-row-name { font-size: 13.5px; font-weight: 600; line-height: 1.4; }
    .wing-checklist-view .wc-row-sub { font-size: 11.5px; color: var(--hub-text-2); line-height: 1.4; }
    .wing-checklist-view .wc-row-state { flex: none; font-size: 12px; font-weight: 700; color: var(--hub-text-2); }
    .wing-checklist-view .wc-row.on .wc-row-state { color: var(--hub-accent-ink); }
    @media (max-width: 480px) { .wing-checklist-view .wc-sum { grid-template-columns: repeat(2, 1fr); } }
  `;
  document.head.appendChild(style);
}
