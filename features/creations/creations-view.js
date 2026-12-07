// creations-view.js — 創作物管理（创作物管理）
// 自包含模块：只 import 同目录的 creations-data.js，不依赖站点内部文件。
// 状态存 localStorage（key 前缀 sgb.creations.）。导出 mount(container) / unmount()。

import {
  AREAS, TYPES, DURATION_OPTIONS, STATUS_ORDER,
  groupEntries, nextExpiry, expiryCountsByDay,
  areaName, typeName, typeDefaultDays, todayStr, parseDateStr, isValidDateStr, daysFromCivil,
} from './creations-data.js';
import { CURRENT_LANG } from '../../js/i18n.js';

// ---------- 语言：跟站点语言切换走（站点只有 ja / zh / en 三种） ----------
const LANG = CURRENT_LANG === 'zh' ? 'zh' : (CURRENT_LANG === 'en' ? 'en' : 'ja');

const L = {
  zh: {
    title: '创作物管理', addNew: '登记创作物', edit: '编辑', save: '保存', update: '更新', cancelEdit: '取消编辑',
    name: '名称', namePh: '例如：河边的留言蜡烛', type: '类型', area: '区域', placed: '放置日期',
    duration: '存续天数', days: '天', memo: '备忘', memoPh: '可选', onHold: '保留中（不计到期）',
    searchPh: '搜索名称/备忘…', allAreas: '全部区域', allTypes: '全部类型',
    sortExpiry: '按到期日', sortPlaced: '按放置日（新→旧）', sortName: '按名称',
    expired: '已过期', expiring: '3 天内到期', active: '展示中', onhold: '保留中',
    expiry: '到期', daysLeft: '还剩 {n} 天', today: '今天', overdue: '已过期 {n} 天', noExpiry: '无到期日',
    next: '下一次消灭', nextNone: '暂无即将到期的创作物', items: '件',
    copy: '复制', del: '删除', editBtn: '编辑', undo: '撤销', deleted: '已删除「{name}」',
    empty: '还没有登记任何创作物', emptyGroup: '无', calendar: '消灭日历',
    prevMonth: '‹', nextMonth: '›', weekdays: ['日', '一', '二', '三', '四', '五', '六'],
    total: '共 {n} 件', needName: '请填写名称', badDate: '放置日期无效',
    expiresOn: '{date} 到期',
  },
  ja: {
    title: '創作物管理', addNew: '創作物を登録', edit: '編集', save: '保存', update: '更新', cancelEdit: '編集をやめる',
    name: '名前', namePh: '例：川辺のメッセージキャンドル', type: '種類', area: 'エリア', placed: '設置日',
    duration: '残り日数', days: '日', memo: 'メモ', memoPh: '任意', onHold: '保留中（期限に数えない）',
    searchPh: '名前・メモを検索…', allAreas: '全エリア', allTypes: '全ての種類',
    sortExpiry: '消滅日順', sortPlaced: '設置日順（新しい順）', sortName: '名前順',
    expired: '期限切れ', expiring: 'あと3日以内', active: '掲示中', onhold: '保留中',
    expiry: '消滅', daysLeft: 'あと {n} 日', today: '今日', overdue: '{n} 日前に期限切れ', noExpiry: '期限なし',
    next: '次の消滅', nextNone: '消滅が近い創作物はありません', items: '件',
    copy: '複製', del: '削除', editBtn: '編集', undo: '元に戻す', deleted: '「{name}」を削除しました',
    empty: '創作物はまだ登録されていません', emptyGroup: 'なし', calendar: '消滅カレンダー',
    prevMonth: '‹', nextMonth: '›', weekdays: ['日', '月', '火', '水', '木', '金', '土'],
    total: '全 {n} 件', needName: '名前を入力してください', badDate: '設置日が正しくありません',
    expiresOn: '{date} 消滅',
  },
  en: {
    title: 'Creations Manager', addNew: 'Add a creation', edit: 'Edit', save: 'Save', update: 'Update', cancelEdit: 'Cancel editing',
    name: 'Name', namePh: 'e.g. Message candle by the river', type: 'Type', area: 'Area', placed: 'Placed on',
    duration: 'Lasts (days)', days: 'days', memo: 'Memo', memoPh: 'Optional', onHold: 'On hold (no expiry countdown)',
    searchPh: 'Search name/memo…', allAreas: 'All areas', allTypes: 'All types',
    sortExpiry: 'By expiry', sortPlaced: 'By placed date (newest)', sortName: 'By name',
    expired: 'Expired', expiring: 'Expires within 3 days', active: 'Active', onhold: 'On hold',
    expiry: 'Expires', daysLeft: '{n} days left', today: 'today', overdue: 'expired {n} days ago', noExpiry: 'no expiry',
    next: 'Next expiry', nextNone: 'Nothing expiring soon', items: 'items',
    copy: 'Duplicate', del: 'Delete', editBtn: 'Edit', undo: 'Undo', deleted: 'Deleted “{name}”',
    empty: 'No creations registered yet', emptyGroup: 'None', calendar: 'Expiry calendar',
    prevMonth: '‹', nextMonth: '›', weekdays: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    total: '{n} total', needName: 'Please enter a name', badDate: 'Invalid placed date',
    expiresOn: 'Expires {date}',
  },
};
const t = (k, vars) => {
  let s = (L[LANG] && L[LANG][k]) || L.zh[k] || k;
  if (vars) for (const [kk, vv] of Object.entries(vars)) s = s.replace(`{${kk}}`, vv);
  return s;
};

// ---------- 存储 ----------
const LS_KEY = 'sgb.creations.entries.v1';
function loadEntries() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((e) => e && e.id && e.placedDate) : [];
  } catch { return []; }
}
function saveEntries(entries) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(entries)); } catch { /* 存储不可用时静默 */ }
}

function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `cr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- 样式（scoped，cr- 前缀） ----------
const STYLE = `
.cr-wrap{font-family:inherit;color:var(--cr-text,#222);max-width:860px;margin:0 auto;padding:12px}
.cr-wrap *{box-sizing:border-box}
.cr-title{font-size:20px;font-weight:700;margin:4px 0 10px}
.cr-next{background:var(--cr-accent,#f59e0b);color:#fff;border-radius:10px;padding:10px 12px;font-weight:600;margin-bottom:12px}
.cr-next small{display:block;font-weight:400;opacity:.9}
.cr-card{background:var(--cr-card,#fff);border:1px solid var(--cr-border,#e5e7eb);border-radius:12px;padding:12px;margin-bottom:12px}
.cr-card h3{margin:0 0 10px;font-size:15px}
.cr-form{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cr-form .cr-wide{grid-column:1/-1}
.cr-form label{font-size:12px;display:block;opacity:.75;margin-bottom:2px}
.cr-form input,.cr-form select,.cr-form textarea{width:100%;padding:8px;border:1px solid var(--cr-border,#d1d5db);border-radius:8px;font-size:14px;background:transparent;color:inherit}
.cr-form textarea{resize:vertical;min-height:36px}
.cr-check{display:flex;align-items:center;gap:6px;font-size:14px}
.cr-check input{width:auto}
.cr-btn{border:1px solid var(--cr-border,#d1d5db);background:var(--cr-card,#fff);color:inherit;border-radius:8px;padding:7px 12px;font-size:13px;cursor:pointer}
.cr-btn.primary{background:var(--cr-accent,#f59e0b);border-color:transparent;color:#fff;font-weight:600}
.cr-btn.danger{color:#dc2626}
.cr-btn:disabled{opacity:.5}
.cr-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.cr-filters{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.cr-filters input,.cr-filters select{padding:8px;border:1px solid var(--cr-border,#d1d5db);border-radius:8px;font-size:14px;background:transparent;color:inherit}
.cr-filters input[type=search]{flex:1;min-width:140px}
.cr-group{margin-bottom:14px}
.cr-group-head{display:flex;justify-content:space-between;align-items:baseline;font-weight:700;font-size:15px;margin:0 0 6px}
.cr-badge{font-size:12px;font-weight:600;border-radius:999px;padding:2px 8px;background:#e5e7eb;color:#374151}
.cr-badge.expired{background:#fee2e2;color:#b91c1c}
.cr-badge.expiring{background:#fef3c7;color:#92400e}
.cr-badge.active{background:#dcfce7;color:#166534}
.cr-badge.onhold{background:#e0e7ff;color:#3730a3}
.cr-item{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--cr-border,#e5e7eb);border-radius:10px;padding:10px;margin-bottom:8px;background:var(--cr-card,#fff)}
.cr-item-main{flex:1;min-width:0}
.cr-item-name{font-weight:600;word-break:break-word}
.cr-item-meta{font-size:12px;opacity:.75;margin-top:2px}
.cr-item-memo{font-size:13px;margin-top:4px;white-space:pre-wrap;word-break:break-word}
.cr-item-btns{display:flex;flex-direction:column;gap:4px}
.cr-item-btns .cr-btn{padding:4px 8px;font-size:12px}
.cr-undo{position:sticky;bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:10px;background:#111827;color:#f9fafb;border-radius:10px;padding:10px 12px;margin-top:8px}
.cr-undo .cr-btn{background:transparent;color:#f9fafb;border-color:#4b5563}
.cr-msg{font-size:13px;opacity:.85;margin:6px 0}
.cr-cal-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.cr-cal-title{font-weight:700}
.cr-cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
.cr-cal-wd{text-align:center;font-size:12px;opacity:.6;padding:2px 0}
.cr-cal-cell{min-height:44px;border:1px solid var(--cr-border,#e5e7eb);border-radius:8px;padding:4px;font-size:12px;position:relative}
.cr-cal-cell.dim{border-color:transparent}
.cr-cal-cell.today{border-color:var(--cr-accent,#f59e0b);border-width:2px}
.cr-cal-count{position:absolute;right:4px;bottom:4px;background:#ef4444;color:#fff;border-radius:999px;font-size:11px;min-width:18px;height:18px;line-height:18px;text-align:center;padding:0 4px}
.cr-cal-dot{position:absolute;left:6px;bottom:7px;width:6px;height:6px;border-radius:50%;background:#ef4444}
@media (max-width:560px){.cr-form{grid-template-columns:1fr}.cr-cal-cell{min-height:38px}}
`;

// ---------- 模块状态 ----------
let state = null;

export function mount(container) {
  if (!container) return;
  const today = todayStr();
  const p = parseDateStr(today);
  state = {
    container,
    entries: loadEntries(),
    editingId: null,
    search: '',
    areaFilter: 'all',
    typeFilter: 'all',
    sort: 'expiry',
    calYear: p.y,
    calMonth: p.m,
    pendingDelete: null, // { entry, index }
    undoTimer: null,
    undoTick: null,
    undoLeft: 0,
    msg: '',
  };
  render();
}

export function unmount() {
  if (state) {
    clearTimeout(state.undoTimer);
    clearInterval(state.undoTick);
    if (state.container) state.container.innerHTML = '';
  }
  state = null;
}

// ---------- 渲染 ----------
function $(sel) { return state.container.querySelector(sel); }

function render() {
  const c = state.container;
  const today = todayStr();
  const nx = nextExpiry(state.entries, today);
  const nextHtml = nx
    ? `<div class="cr-next">${esc(t('next'))}：${esc(nx.date)}<small>${esc(t('daysLeft', { n: nx.daysLeft }))} ・ ${nx.count} ${esc(t('items'))}</small></div>`
    : `<div class="cr-next">${esc(t('next'))}<small>${esc(t('nextNone'))}</small></div>`;

  c.innerHTML = `
  <style>${STYLE}</style>
  <div class="cr-wrap">
    <div class="cr-title">${esc(t('title'))}</div>
    ${nextHtml}
    <div class="cr-card">
      <h3>${state.editingId ? esc(t('edit')) : esc(t('addNew'))}</h3>
      <form class="cr-form" data-cr="form">
        <div class="cr-wide"><label>${esc(t('name'))}</label><input name="name" placeholder="${esc(t('namePh'))}" maxlength="80"></div>
        <div><label>${esc(t('type'))}</label><select name="type">${TYPES.map((x) => `<option value="${x.id}">${esc(x[LANG] || x.zh)}</option>`).join('')}</select></div>
        <div><label>${esc(t('area'))}</label><select name="area">${AREAS.map((x) => `<option value="${x.id}">${esc(x[LANG] || x.zh)}</option>`).join('')}</select></div>
        <div><label>${esc(t('placed'))}</label><input name="placedDate" type="date" value="${today}"></div>
        <div><label>${esc(t('duration'))}</label><select name="durationDays">${DURATION_OPTIONS.map((d) => `<option value="${d}">${d} ${esc(t('days'))}</option>`).join('')}</select></div>
        <div class="cr-wide"><label>${esc(t('memo'))}</label><textarea name="memo" placeholder="${esc(t('memoPh'))}" maxlength="300"></textarea></div>
        <div class="cr-wide cr-check"><input name="onHold" type="checkbox" id="cr-onhold"><label for="cr-onhold" style="margin:0">${esc(t('onHold'))}</label></div>
      </form>
      <div class="cr-actions">
        <button class="cr-btn primary" data-cr="save">${state.editingId ? esc(t('update')) : esc(t('save'))}</button>
        ${state.editingId ? `<button class="cr-btn" data-cr="cancel-edit">${esc(t('cancelEdit'))}</button>` : ''}
      </div>
      ${state.msg ? `<div class="cr-msg">${esc(state.msg)}</div>` : ''}
    </div>
    <div class="cr-filters">
      <input type="search" data-cr="search" placeholder="${esc(t('searchPh'))}" value="${esc(state.search)}">
      <select data-cr="area-filter"><option value="all">${esc(t('allAreas'))}</option>${AREAS.map((x) => `<option value="${x.id}" ${state.areaFilter === x.id ? 'selected' : ''}>${esc(x[LANG] || x.zh)}</option>`).join('')}</select>
      <select data-cr="type-filter"><option value="all">${esc(t('allTypes'))}</option>${TYPES.map((x) => `<option value="${x.id}" ${state.typeFilter === x.id ? 'selected' : ''}>${esc(x[LANG] || x.zh)}</option>`).join('')}</select>
      <select data-cr="sort">
        <option value="expiry" ${state.sort === 'expiry' ? 'selected' : ''}>${esc(t('sortExpiry'))}</option>
        <option value="placed-desc" ${state.sort === 'placed-desc' ? 'selected' : ''}>${esc(t('sortPlaced'))}</option>
        <option value="name" ${state.sort === 'name' ? 'selected' : ''}>${esc(t('sortName'))}</option>
      </select>
    </div>
    <div data-cr="list"></div>
    <div class="cr-card">
      <div class="cr-cal-head">
        <button class="cr-btn" data-cr="cal-prev">${esc(t('prevMonth'))}</button>
        <div class="cr-cal-title">${esc(t('calendar'))} ・ ${state.calYear}-${String(state.calMonth).padStart(2, '0')}</div>
        <button class="cr-btn" data-cr="cal-next">${esc(t('nextMonth'))}</button>
      </div>
      <div class="cr-cal-grid">${calendarHtml(today)}</div>
    </div>
    <div data-cr="undo-slot"></div>
  </div>`;

  fillForm();
  renderList();
  renderUndo();
  bindEvents();
}

// 注意：不能用 form.name 取字段（与表单自身的 name 属性冲突），统一走 namedItem
function field(form, n) { return form.elements.namedItem(n); }

function fillForm() {
  const form = $('[data-cr="form"]');
  if (!form) return;
  const e = state.entries.find((x) => x.id === state.editingId);
  if (!e) return;
  field(form, 'name').value = e.name || '';
  field(form, 'type').value = e.type || TYPES[0].id;
  field(form, 'area').value = e.area || AREAS[0].id;
  field(form, 'placedDate').value = e.placedDate || todayStr();
  field(form, 'durationDays').value = String(e.durationDays || typeDefaultDays(e.type));
  field(form, 'memo').value = e.memo || '';
  field(form, 'onHold').checked = !!e.onHold;
}

function filteredEntries() {
  const q = state.search.trim().toLowerCase();
  return state.entries.filter((e) => {
    if (state.areaFilter !== 'all' && e.area !== state.areaFilter) return false;
    if (state.typeFilter !== 'all' && e.type !== state.typeFilter) return false;
    if (q && !(`${e.name || ''} ${e.memo || ''}`.toLowerCase().includes(q))) return false;
    return true;
  });
}

function renderList() {
  const slot = $('[data-cr="list"]');
  if (!slot) return;
  const today = todayStr();
  const list = filteredEntries();
  if (!state.entries.length) { slot.innerHTML = `<div class="cr-msg">${esc(t('empty'))}</div>`; return; }
  if (!list.length) { slot.innerHTML = `<div class="cr-msg">${esc(t('emptyGroup'))}</div>`; return; }

  const groups = groupEntries(list, today);
  if (state.sort !== 'expiry') {
    const cmp = state.sort === 'name'
      ? (a, b) => String(a.entry.name || '').localeCompare(String(b.entry.name || ''))
      : (a, b) => String(b.entry.placedDate).localeCompare(String(a.entry.placedDate));
    for (const k of STATUS_ORDER) groups[k].sort(cmp);
  }

  slot.innerHTML = STATUS_ORDER.map((st) => {
    const rows = groups[st];
    const head = `<div class="cr-group-head"><span>${esc(t(st))}</span><span class="cr-badge ${st}">${rows.length} ${esc(t('items'))}</span></div>`;
    if (!rows.length) return `<div class="cr-group">${head}<div class="cr-msg">${esc(t('emptyGroup'))}</div></div>`;
    const items = rows.map(({ entry: e, expiry, daysLeft }) => {
      const left = e.onHold ? esc(t('onhold'))
        : !expiry ? esc(t('noExpiry'))
        : daysLeft < 0 ? esc(t('overdue', { n: -daysLeft }))
        : daysLeft === 0 ? esc(t('today'))
        : esc(t('daysLeft', { n: daysLeft }));
      return `<div class="cr-item">
        <div class="cr-item-main">
          <div class="cr-item-name">${esc(e.name)}</div>
          <div class="cr-item-meta">${esc(typeName(e.type, LANG))} ・ ${esc(areaName(e.area, LANG))} ・ ${esc(t('placed'))} ${esc(e.placedDate)}${expiry ? ` ・ ${esc(t('expiry'))} ${esc(expiry)}` : ''} ・ ${left}</div>
          ${e.memo ? `<div class="cr-item-memo">${esc(e.memo)}</div>` : ''}
        </div>
        <div class="cr-item-btns">
          <button class="cr-btn" data-act="edit" data-id="${esc(e.id)}">${esc(t('editBtn'))}</button>
          <button class="cr-btn" data-act="copy" data-id="${esc(e.id)}">${esc(t('copy'))}</button>
          <button class="cr-btn danger" data-act="del" data-id="${esc(e.id)}">${esc(t('del'))}</button>
        </div>
      </div>`;
    }).join('');
    return `<div class="cr-group">${head}${items}</div>`;
  }).join('') + `<div class="cr-msg">${esc(t('total', { n: list.length }))}</div>`;
}

function calendarHtml(today) {
  const { calYear: y, calMonth: m } = state;
  const counts = expiryCountsByDay(state.entries);
  const daysInMonth = daysFromCivil(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - daysFromCivil(y, m, 1);
  const lead = ((daysFromCivil(y, m, 1) % 7) + 7 + 4) % 7; // 0=Sunday（1970-01-01 为周四）
  let html = L[LANG].weekdays.map((w) => `<div class="cr-cal-wd">${esc(w)}</div>`).join('');
  for (let i = 0; i < lead; i++) html += '<div class="cr-cal-cell dim"></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const n = counts[ds] || 0;
    html += `<div class="cr-cal-cell ${ds === today ? 'today' : ''}" title="${n ? esc(t('expiresOn', { date: ds })) : ''}">${d}${n ? `<span class="cr-cal-dot"></span><span class="cr-cal-count">${n}</span>` : ''}</div>`;
  }
  return html;
}

function renderUndo() {
  const slot = $('[data-cr="undo-slot"]');
  if (!slot) return;
  if (!state.pendingDelete) { slot.innerHTML = ''; return; }
  slot.innerHTML = `<div class="cr-undo"><span>${esc(t('deleted', { name: state.pendingDelete.entry.name || '' }))}（${state.undoLeft}s）</span><button class="cr-btn" data-cr="undo">${esc(t('undo'))}</button></div>`;
  const btn = slot.querySelector('[data-cr="undo"]');
  if (btn) btn.addEventListener('click', undoDelete);
}

// ---------- 行为 ----------
function bindEvents() {
  const form = $('[data-cr="form"]');
  field(form, 'type').addEventListener('change', () => {
    field(form, 'durationDays').value = String(typeDefaultDays(field(form, 'type').value));
  });
  $('[data-cr="save"]').addEventListener('click', onSave);
  const cancel = $('[data-cr="cancel-edit"]');
  if (cancel) cancel.addEventListener('click', () => { state.editingId = null; state.msg = ''; render(); });

  $('[data-cr="search"]').addEventListener('input', (ev) => { state.search = ev.target.value; renderList(); });
  $('[data-cr="area-filter"]').addEventListener('change', (ev) => { state.areaFilter = ev.target.value; renderList(); });
  $('[data-cr="type-filter"]').addEventListener('change', (ev) => { state.typeFilter = ev.target.value; renderList(); });
  $('[data-cr="sort"]').addEventListener('change', (ev) => { state.sort = ev.target.value; renderList(); });

  $('[data-cr="cal-prev"]').addEventListener('click', () => shiftMonth(-1));
  $('[data-cr="cal-next"]').addEventListener('click', () => shiftMonth(1));

  const list = $('[data-cr="list"]');
  list.addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.getAttribute('data-id');
    const act = btn.getAttribute('data-act');
    if (act === 'edit') { state.editingId = id; state.msg = ''; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (act === 'copy') copyEntry(id);
    if (act === 'del') deleteEntry(id);
  });
}

function shiftMonth(delta) {
  let { calYear: y, calMonth: m } = state;
  m += delta;
  if (m < 1) { m = 12; y -= 1; }
  if (m > 12) { m = 1; y += 1; }
  state.calYear = y; state.calMonth = m;
  render();
}

function onSave() {
  const form = $('[data-cr="form"]');
  const name = field(form, 'name').value.trim();
  if (!name) { state.msg = t('needName'); render(); return; }
  const placedDate = field(form, 'placedDate').value;
  if (!isValidDateStr(placedDate)) { state.msg = t('badDate'); render(); return; }
  const type = field(form, 'type').value;
  const data = {
    name,
    type,
    area: field(form, 'area').value,
    placedDate,
    durationDays: Number(field(form, 'durationDays').value) || typeDefaultDays(type),
    memo: field(form, 'memo').value.trim(),
    onHold: field(form, 'onHold').checked,
  };
  if (state.editingId) {
    const idx = state.entries.findIndex((e) => e.id === state.editingId);
    if (idx >= 0) state.entries[idx] = { ...state.entries[idx], ...data };
    state.editingId = null;
  } else {
    state.entries.unshift({ id: newId(), ...data });
  }
  state.msg = '';
  saveEntries(state.entries);
  render();
}

function copyEntry(id) {
  const src = state.entries.find((e) => e.id === id);
  if (!src) return;
  state.entries.unshift({ ...src, id: newId(), placedDate: todayStr() });
  saveEntries(state.entries);
  render();
}

function deleteEntry(id) {
  const idx = state.entries.findIndex((e) => e.id === id);
  if (idx < 0) return;
  finalizePendingDelete();
  const [entry] = state.entries.splice(idx, 1);
  state.pendingDelete = { entry, index: idx };
  state.undoLeft = 8;
  saveEntries(state.entries);
  render();
  state.undoTimer = setTimeout(finalizePendingDelete, 8000);
  state.undoTick = setInterval(() => {
    state.undoLeft -= 1;
    if (state.undoLeft <= 0) { clearInterval(state.undoTick); return; }
    renderUndo();
  }, 1000);
}

function undoDelete() {
  if (!state.pendingDelete) return;
  const { entry, index } = state.pendingDelete;
  state.entries.splice(Math.min(index, state.entries.length), 0, entry);
  state.pendingDelete = null;
  clearTimeout(state.undoTimer);
  clearInterval(state.undoTick);
  saveEntries(state.entries);
  render();
}

function finalizePendingDelete() {
  if (!state) return;
  clearTimeout(state.undoTimer);
  clearInterval(state.undoTick);
  state.pendingDelete = null;
  const slot = state.container && $('[data-cr="undo-slot"]');
  if (slot) slot.innerHTML = '';
}
