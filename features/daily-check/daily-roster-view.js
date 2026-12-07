// 每日检查表 — 视图（对标 tai-hub デイリーチェックシート 的基础版）
// 导出 mount(container) / unmount()，与站点其他 features 同约定。
// 状态全部存 localStorage（前缀 sgb.dailyCheck.），按 PT 日分键。
// 样式由本模块注入，类名统一 dc- 前缀，不污染全局。

import {
  DEFAULT_ROWS, STORAGE_PREFIX,
  ptDateStr, msUntilPtMidnight,
  dayRate, isDoneDay, computeStreak, lastNDays,
} from './daily-check-data.js';
import { CURRENT_LANG } from '../../js/i18n.js';

// 界面语言：跟站点语言切换走（站点只有 ja / zh / en 三种），行名本身三语齐全
const LANG = CURRENT_LANG === 'zh' ? 'zh' : (CURRENT_LANG === 'en' ? 'en' : 'ja');

const T = {
  zh: {
    title: '每日检查表', resetIn: '距重置', streak: '连续全清', days: '天',
    goal: '今日目标', goalUnit: '项', hideDone: '隐藏已完成行',
    addPlaceholder: '新增一行，如：云野跑图', add: '添加',
    edit: '改名', del: '删除', save: '保存', cancel: '取消',
    history: '近 30 天', today: '今天', allDone: '今日全清 🎉',
    confirmDel: '删除这一行？（历史记录不受影响）',
  },
  ja: {
    title: 'デイリーチェックシート', resetIn: 'リセットまで', streak: '連続コンプリート', days: '日',
    goal: '今日の目標', goalUnit: '件', hideDone: '済んだ行を隠す',
    addPlaceholder: '行を追加（例：キャンマラ）', add: '追加',
    edit: '名前変更', del: '削除', save: '保存', cancel: 'キャンセル',
    history: '直近30日', today: '今日', allDone: '今日はコンプリート 🎉',
    confirmDel: 'この行を削除しますか？（履歴には影響しません）',
  },
  en: {
    title: 'Daily Checklist', resetIn: 'Resets in', streak: 'Full-clear streak', days: 'days',
    goal: "Today's goal", goalUnit: 'items', hideDone: 'Hide completed rows',
    addPlaceholder: 'Add a row, e.g. Candle run', add: 'Add',
    edit: 'Rename', del: 'Delete', save: 'Save', cancel: 'Cancel',
    history: 'Last 30 days', today: 'Today', allDone: 'All clear today 🎉',
    confirmDel: 'Delete this row? (History is not affected)',
  },
}[LANG];

const STYLE_ID = 'sgb-daily-check-style';
const CSS = `
.dc-wrap{font-family:inherit;color:inherit;max-width:720px;margin:0 auto;padding:12px}
.dc-card{border:1px solid rgba(128,128,128,.25);border-radius:12px;padding:14px;margin-bottom:12px}
.dc-head{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:baseline;justify-content:space-between}
.dc-title{font-size:20px;font-weight:700}
.dc-date{opacity:.75;font-size:13px}
.dc-count{font-size:13px;opacity:.85}
.dc-bar{height:10px;border-radius:5px;background:rgba(128,128,128,.25);overflow:hidden;margin-top:10px}
.dc-bar>i{display:block;height:100%;background:#d97706;border-radius:5px;transition:width .25s}
.dc-done{margin-top:8px;color:#d97706;font-weight:600}
.dc-controls{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;font-size:14px}
.dc-controls label{display:flex;gap:6px;align-items:center;cursor:pointer}
.dc-goal input{width:56px;padding:3px 6px;border:1px solid rgba(128,128,128,.4);border-radius:6px;background:transparent;color:inherit}
.dc-list{list-style:none;margin:0;padding:0}
.dc-row{display:flex;align-items:center;gap:10px;padding:10px 6px;border-bottom:1px solid rgba(128,128,128,.18)}
.dc-row:last-child{border-bottom:none}
.dc-row input[type=checkbox]{width:20px;height:20px;accent-color:#d97706;flex:none;cursor:pointer}
.dc-name{flex:1;font-size:15px;word-break:break-word}
.dc-row.is-done .dc-name{opacity:.5;text-decoration:line-through}
.dc-btn{border:1px solid rgba(128,128,128,.4);background:transparent;color:inherit;border-radius:6px;padding:4px 10px;font-size:13px;cursor:pointer;flex:none}
.dc-btn:hover{border-color:#d97706;color:#d97706}
.dc-edit-input{flex:1;font-size:15px;padding:6px 8px;border:1px solid rgba(128,128,128,.4);border-radius:6px;background:transparent;color:inherit}
.dc-add{display:flex;gap:8px;margin-top:12px}
.dc-add input{flex:1;padding:8px 10px;border:1px solid rgba(128,128,128,.4);border-radius:8px;background:transparent;color:inherit;font-size:14px;min-width:0}
.dc-add button{border:none;background:#d97706;color:#fff;border-radius:8px;padding:8px 16px;font-size:14px;cursor:pointer;flex:none}
.dc-hist{display:grid;grid-template-columns:repeat(10,1fr);gap:5px}
.dc-cell{border:1px solid rgba(128,128,128,.25);border-radius:7px;padding:4px 2px;text-align:center;font-size:10px;line-height:1.35}
.dc-cell b{display:block;font-size:12px}
.dc-cell.is-today{outline:2px solid #d97706;outline-offset:-1px}
.dc-hist-title{font-weight:700;margin-bottom:8px;font-size:15px}
@media (max-width:480px){.dc-hist{grid-template-columns:repeat(6,1fr)}}
`;

// ---------------------------------------------------------------------------
// localStorage 读写
// ---------------------------------------------------------------------------
const K_ROWS = `${STORAGE_PREFIX}rows`;
const K_SETTINGS = `${STORAGE_PREFIX}settings`;
const dayKey = (dateStr) => `${STORAGE_PREFIX}day.${dateStr}`;

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 存储满/隐私模式时静默 */ }
}

function loadRows() {
  const rows = readJSON(K_ROWS, null);
  if (Array.isArray(rows) && rows.length) return rows;
  return DEFAULT_ROWS.map((r) => ({ ...r, name: { ...r.name } }));
}
function loadRecord(dateStr, total) {
  const rec = readJSON(dayKey(dateStr), null);
  if (rec && typeof rec === 'object') return { checked: rec.checked || {}, total: rec.total || total };
  return { checked: {}, total };
}
function loadRecordsFor(dates, fallbackTotal) {
  const out = {};
  for (const d of dates) {
    const rec = readJSON(dayKey(d), null);
    if (rec) out[d] = { checked: rec.checked || {}, total: rec.total || fallbackTotal };
  }
  return out;
}

// ---------------------------------------------------------------------------
// 模块状态（mount 时初始化，unmount 时清理）
// ---------------------------------------------------------------------------
let root = null;
let timer = null;
let state = null; // { todayStr, rows, settings, record, editingKey }
let onClick = null;
let onChange = null;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

const rowName = (row) => row.name[LANG] || row.name.zh || row.name.en || row.key;
const checkedCount = () => Object.values(state.record.checked).filter(Boolean).length;

function fmtCountdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function saveToday() {
  state.record.total = state.rows.length;
  writeJSON(dayKey(state.todayStr), state.record);
}

// ---------------------------------------------------------------------------
// 渲染
// ---------------------------------------------------------------------------
function render() {
  if (!root || !state) return;
  const { todayStr, rows, settings, record, editingKey } = state;
  const total = rows.length;
  const done = checkedCount();
  const pct = total ? Math.round((done / total) * 100) : 0;
  const streak = computeStreak(loadRecordsFor(lastNDays(todayStr, 60), total), todayStr);
  const goal = settings.goal;
  const goalText = goal
    ? ` · ${T.goal} ${Math.min(done, goal)}/${goal} ${T.goalUnit}`
    : '';

  const rowsHtml = rows.map((row) => {
    const isDone = !!record.checked[row.key];
    if (settings.hideDone && isDone && editingKey !== row.key) return '';
    if (editingKey === row.key) {
      return `<li class="dc-row" data-key="${esc(row.key)}">
        <input class="dc-edit-input" data-role="edit-input" value="${esc(rowName(row))}" />
        <button class="dc-btn" data-act="save-edit">${T.save}</button>
        <button class="dc-btn" data-act="cancel-edit">${T.cancel}</button>
      </li>`;
    }
    return `<li class="dc-row${isDone ? ' is-done' : ''}" data-key="${esc(row.key)}">
      <input type="checkbox" data-role="check" ${isDone ? 'checked' : ''} />
      <span class="dc-name">${esc(rowName(row))}</span>
      <button class="dc-btn" data-act="edit">${T.edit}</button>
      <button class="dc-btn" data-act="del">${T.del}</button>
    </li>`;
  }).join('');

  const days = lastNDays(todayStr, 30);
  const records = loadRecordsFor(days, total);
  const histHtml = days.map((d) => {
    const rec = records[d];
    const rate = rec ? dayRate(rec) : 0;
    const [, mm, dd] = d.split('-');
    const bg = rate > 0 ? ` style="background:rgba(217,119,6,${(rate * 0.45).toFixed(2)})"` : '';
    const mark = rec && isDoneDay(rec) ? ' ✓' : '';
    return `<div class="dc-cell${d === todayStr ? ' is-today' : ''}"${bg} title="${d} · ${Math.round(rate * 100)}%">
      <b>${Number(mm)}/${Number(dd)}${mark}</b>${rec ? `${Math.round(rate * 100)}%` : '—'}
    </div>`;
  }).join('');

  root.innerHTML = `
  <div class="dc-wrap">
    <div class="dc-card">
      <div class="dc-head">
        <span class="dc-title">${T.title}</span>
        <span class="dc-date">${todayStr} (PT) · ${T.resetIn} <span class="dc-count-num">${fmtCountdown(msUntilPtMidnight())}</span></span>
      </div>
      <div class="dc-count">${done} / ${total} · ${pct}%${goalText} · ${T.streak} ${streak} ${T.days}</div>
      <div class="dc-bar"><i style="width:${pct}%"></i></div>
      ${total > 0 && done === total ? `<div class="dc-done">${T.allDone}</div>` : ''}
    </div>
    <div class="dc-card">
      <div class="dc-controls">
        <label><input type="checkbox" data-role="hide-done" ${settings.hideDone ? 'checked' : ''} /> ${T.hideDone}</label>
        <label class="dc-goal">${T.goal}
          <input type="number" min="0" step="1" data-role="goal" value="${goal ?? ''}" placeholder="—" /> ${T.goalUnit}
        </label>
      </div>
      <ul class="dc-list">${rowsHtml}</ul>
      <div class="dc-add">
        <input data-role="add-input" placeholder="${esc(T.addPlaceholder)}" />
        <button data-act="add">${T.add}</button>
      </div>
    </div>
    <div class="dc-card">
      <div class="dc-hist-title">${T.history}</div>
      <div class="dc-hist">${histHtml}</div>
    </div>
  </div>`;

  if (editingKey) {
    const input = root.querySelector('[data-role="edit-input"]');
    if (input) { input.focus(); input.select(); }
  }
}

// ---------------------------------------------------------------------------
// 事件处理（容器级委托）
// ---------------------------------------------------------------------------
function handleChange(e) {
  if (!state) return;
  const el = e.target;
  if (el.dataset.role === 'check') {
    const li = el.closest('[data-key]');
    if (!li) return;
    state.record.checked[li.dataset.key] = el.checked;
    if (!el.checked) delete state.record.checked[li.dataset.key];
    saveToday();
    render();
  } else if (el.dataset.role === 'hide-done') {
    state.settings.hideDone = el.checked;
    writeJSON(K_SETTINGS, state.settings);
    render();
  } else if (el.dataset.role === 'goal') {
    const v = parseInt(el.value, 10);
    state.settings.goal = Number.isFinite(v) && v > 0 ? v : null;
    writeJSON(K_SETTINGS, state.settings);
    render();
  }
}

function handleClick(e) {
  if (!state) return;
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const act = btn.dataset.act;
  const li = btn.closest('[data-key]');
  const key = li ? li.dataset.key : null;

  if (act === 'add') {
    const input = root.querySelector('[data-role="add-input"]');
    const text = (input.value || '').trim();
    if (!text) return;
    state.rows.push({
      key: `custom-${Date.now().toString(36)}`,
      name: { zh: text, ja: text, en: text },
    });
    writeJSON(K_ROWS, state.rows);
    saveToday();
    render();
  } else if (act === 'del' && key) {
    if (!window.confirm(T.confirmDel)) return;
    state.rows = state.rows.filter((r) => r.key !== key);
    delete state.record.checked[key];
    if (state.editingKey === key) state.editingKey = null;
    writeJSON(K_ROWS, state.rows);
    saveToday();
    render();
  } else if (act === 'edit' && key) {
    state.editingKey = key;
    render();
  } else if (act === 'cancel-edit') {
    state.editingKey = null;
    render();
  } else if (act === 'save-edit' && key) {
    const input = root.querySelector('[data-role="edit-input"]');
    const text = (input.value || '').trim();
    if (text) {
      const row = state.rows.find((r) => r.key === key);
      if (row) {
        // 自定义行三语同名，改名时三语一起改；默认行只改当前语言
        const wasUniform = row.name.zh === row.name.ja && row.name.ja === row.name.en;
        if (wasUniform) row.name = { zh: text, ja: text, en: text };
        else row.name = { ...row.name, [LANG]: text };
        writeJSON(K_ROWS, state.rows);
      }
    }
    state.editingKey = null;
    render();
  }
}

// ---------------------------------------------------------------------------
// 生命周期
// ---------------------------------------------------------------------------
export function mount(container) {
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  root = container;
  const todayStr = ptDateStr();
  const rows = loadRows();
  state = {
    todayStr,
    rows,
    settings: readJSON(K_SETTINGS, { hideDone: false, goal: null }),
    record: loadRecord(todayStr, rows.length),
    editingKey: null,
  };
  saveToday();

  onClick = handleClick;
  onChange = handleChange;
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);

  render();

  // 每秒刷新倒计时；跨过 PT 0 点时自动切换到新一天
  timer = setInterval(() => {
    if (!root || !state) return;
    const nowStr = ptDateStr();
    if (nowStr !== state.todayStr) {
      state.todayStr = nowStr;
      state.record = loadRecord(nowStr, state.rows.length);
      state.editingKey = null;
      saveToday();
      render();
      return;
    }
    const el = root.querySelector('.dc-count-num');
    if (el) el.textContent = fmtCountdown(msUntilPtMidnight());
  }, 1000);
}

export function unmount() {
  if (timer) { clearInterval(timer); timer = null; }
  if (root) {
    if (onClick) root.removeEventListener('click', onClick);
    if (onChange) root.removeEventListener('change', onChange);
    root.innerHTML = '';
  }
  root = null;
  state = null;
  onClick = null;
  onChange = null;
}
