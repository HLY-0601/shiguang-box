// 每日检查表（合并版 v2）— 视图
// 以新版检查表为基座，并入试作版三块：周宾果、每日抽签、导出（打印/图片）。
// 导出 mount(container, mode) / unmount()：
//   - mode === 'bingo' 时展开宾果区并滚动过去（注册表 bingo 别名就是这样调的）
//   - 其余情况（含无参）为普通打开
// 状态全部存 localStorage（前缀 sgb.dailyCheck.，与 v1 同键，老数据不丢）。
// 样式由本模块注入，类名统一 dc- 前缀。

import {
  DEFAULT_ROWS, STORAGE_PREFIX,
  ptDateStr, addDaysStr, msUntilPtMidnight,
  dayRate, isDoneDay, computeStreak, lastNDays,
  BINGO_FREE, BINGO_SIZES,
  bingoFilled, bingoTotal, countBingoLines, bingoLineCells,
  defaultBingoDoc, normalizeBingoDoc, ensureBingoWeek, reshuffleBingoWeek,
  FORTUNES, LUCKY_REALMS, LUCKY_COLORS, LUCKY_EMOTES, FORTUNE_MESSAGES,
  drawOmikujiForDate,
} from './daily-check-data.js';

// ---------------------------------------------------------------------------
// 界面语言：默认 'zh'；mount 后会尝试读站点 i18n 的当前语言并跟随
// （适配点在 resolveSiteLang()，读不到就保持 'zh'）
// ---------------------------------------------------------------------------
let LANG = 'zh';

const TEXTS = {
  zh: {
    title: '每日检查表', resetIn: '距重置', streak: '连续全清', days: '天',
    goal: '今日目标', goalUnit: '项', hideDone: '隐藏已完成行',
    addPlaceholder: '新增一行，如：云野跑图', add: '添加',
    edit: '改名', del: '删除', save: '保存', cancel: '取消',
    history: '近 30 天', today: '今天', allDone: '今日全清 🎉',
    confirmDel: '删除这一行？（历史记录不受影响）',
    print: '打印', image: '存图',
    omiTitle: '今日抽签', omiDraw: '抽一签', omiOnce: '每天一签，结果当天不变。',
    omiRealm: '幸运区域', omiColor: '幸运颜色', omiEmote: '幸运动作',
    bingoTitle: '周宾果', bingoWeekOf: '本周（PT）', bingoLines: '连线', bingoUnit: '条',
    bingoShuffle: '换一盘', bingoSettings: '题库设置', bingoSize: '盘面',
    bingoUseDefault: '使用固定题库（38 题）', bingoCustomPh: '自加一题，如：去暴风眼献祭',
    bingoCustomAdd: '加题', bingoFree: 'FREE', bingoHistory: '往周记录',
    bingoConfirmShuffle: '换一盘新卡？本周已打的勾会清零。',
    bingoConfirmSize: '切换盘面大小会重建本周卡片，已打的勾会清零。继续？',
    foot: 'Voidborn · 每日检查表',
  },
  ja: {
    title: 'デイリーチェックシート', resetIn: 'リセットまで', streak: '連続コンプリート', days: '日',
    goal: '今日の目標', goalUnit: '件', hideDone: '済んだ行を隠す',
    addPlaceholder: '行を追加（例：キャンマラ）', add: '追加',
    edit: '名前変更', del: '削除', save: '保存', cancel: 'キャンセル',
    history: '直近30日', today: '今日', allDone: '今日はコンプリート 🎉',
    confirmDel: 'この行を削除しますか？（履歴には影響しません）',
    print: '印刷', image: '画像で保存',
    omiTitle: '今日のおみくじ', omiDraw: '引く', omiOnce: '1日1回。結果はその日ずっと同じです。',
    omiRealm: 'ラッキーエリア', omiColor: 'ラッキーカラー', omiEmote: 'ラッキーエモート',
    bingoTitle: '週替わりビンゴ', bingoWeekOf: '今週（PT）', bingoLines: 'ビンゴ', bingoUnit: '本',
    bingoShuffle: '作り直す', bingoSettings: 'お題の設定', bingoSize: 'マスの数',
    bingoUseDefault: '用意したお題を使う（38件）', bingoCustomPh: 'お題を追加（例：原罪へ行く）',
    bingoCustomAdd: '追加', bingoFree: 'FREE', bingoHistory: '過去の週',
    bingoConfirmShuffle: '盤面を作り直しますか？今週のチェックは消えます。',
    bingoConfirmSize: 'マスの数を変えると今週の盤面が作り直され、チェックが消えます。続けますか？',
    foot: 'Voidborn · デイリーチェックシート',
  },
  en: {
    title: 'Daily Checklist', resetIn: 'Resets in', streak: 'Full-clear streak', days: 'days',
    goal: "Today's goal", goalUnit: 'items', hideDone: 'Hide completed rows',
    addPlaceholder: 'Add a row, e.g. Candle run', add: 'Add',
    edit: 'Rename', del: 'Delete', save: 'Save', cancel: 'Cancel',
    history: 'Last 30 days', today: 'Today', allDone: 'All clear today 🎉',
    confirmDel: 'Delete this row? (History is not affected)',
    print: 'Print', image: 'Save image',
    omiTitle: "Today's Fortune", omiDraw: 'Draw', omiOnce: 'Once a day — the result stays the same all day.',
    omiRealm: 'Lucky area', omiColor: 'Lucky color', omiEmote: 'Lucky emote',
    bingoTitle: 'Weekly Bingo', bingoWeekOf: 'This week (PT)', bingoLines: 'Lines', bingoUnit: '',
    bingoShuffle: 'New card', bingoSettings: 'Prompts', bingoSize: 'Grid size',
    bingoUseDefault: 'Use the built-in prompts (38)', bingoCustomPh: 'Add a prompt, e.g. Go to Eden',
    bingoCustomAdd: 'Add', bingoFree: 'FREE', bingoHistory: 'Past weeks',
    bingoConfirmShuffle: 'Rebuild this week’s card? Your marks will be cleared.',
    bingoConfirmSize: 'Changing the grid size rebuilds this week’s card and clears marks. Continue?',
    foot: 'Shiguang-box · Daily Checklist',
  },
};
let T = TEXTS[LANG];

// 尝试读取站点 i18n 的当前语言（features/daily-check/ 相对站点根的 js/i18n.js）。
// 读不到（独立预览、路径不同等）返回 null，界面保持默认 'zh'。
// 若站点的 i18n 导出名不同，只需改这一处。
async function resolveSiteLang() {
  try {
    const m = await import('../../js/i18n.js');
    const l = m && (m.CURRENT_LANG || (typeof m.getLang === 'function' ? m.getLang() : null));
    return l === 'zh' || l === 'ja' || l === 'en' ? l : null;
  } catch { return null; }
}

const STYLE_ID = 'sgb-daily-check-style';
const CSS = `
.dc-wrap{font-family:inherit;color:inherit;max-width:720px;margin:0 auto;padding:12px}
.dc-card{border:1px solid rgba(128,128,128,.25);border-radius:12px;padding:14px;margin-bottom:12px}
.dc-head{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:baseline;justify-content:space-between}
.dc-title{font-size:20px;font-weight:700}
.dc-date{opacity:.75;font-size:13px}
.dc-count{font-size:13px;opacity:.85}
.dc-bar{height:10px;border-radius:5px;background:rgba(128,128,128,.25);overflow:hidden;margin-top:10px}
.dc-bar>i{display:block;height:100%;background:var(--hub-accent,#26428B);border-radius:5px;transition:width .25s}
.dc-done{margin-top:8px;color:var(--hub-accent,#26428B);font-weight:600}
.dc-actions{display:flex;gap:8px;margin-top:10px}
.dc-controls{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;font-size:14px}
.dc-controls label{display:flex;gap:6px;align-items:center;cursor:pointer}
.dc-goal input{width:56px;padding:3px 6px;border:1px solid rgba(128,128,128,.4);border-radius:6px;background:transparent;color:inherit}
.dc-list{list-style:none;margin:0;padding:0}
.dc-row{display:flex;align-items:center;gap:10px;padding:10px 6px;border-bottom:1px solid rgba(128,128,128,.18)}
.dc-row:last-child{border-bottom:none}
.dc-row input[type=checkbox]{width:20px;height:20px;accent-color:var(--hub-accent,#26428B);flex:none;cursor:pointer}
.dc-name{flex:1;font-size:15px;word-break:break-word}
.dc-row.is-done .dc-name{opacity:.5;text-decoration:line-through}
.dc-btn{border:1px solid rgba(128,128,128,.4);background:transparent;color:inherit;border-radius:6px;padding:4px 10px;font-size:13px;cursor:pointer;flex:none}
.dc-btn:hover{border-color:var(--hub-accent,#26428B);color:var(--hub-accent,#26428B)}
.dc-edit-input{flex:1;font-size:15px;padding:6px 8px;border:1px solid rgba(128,128,128,.4);border-radius:6px;background:transparent;color:inherit}
.dc-add{display:flex;gap:8px;margin-top:12px}
.dc-add input{flex:1;padding:8px 10px;border:1px solid rgba(128,128,128,.4);border-radius:8px;background:transparent;color:inherit;font-size:14px;min-width:0}
.dc-add button{border:none;background:var(--hub-accent,#26428B);color:#fff;border-radius:8px;padding:8px 16px;font-size:14px;cursor:pointer;flex:none}
.dc-hist{display:grid;grid-template-columns:repeat(10,1fr);gap:5px}
.dc-cell{border:1px solid rgba(128,128,128,.25);border-radius:7px;padding:4px 2px;text-align:center;font-size:10px;line-height:1.35}
.dc-cell b{display:block;font-size:12px}
.dc-cell.is-today{outline:2px solid var(--hub-accent,#26428B);outline-offset:-1px}
.dc-hist-title{font-weight:700;margin-bottom:8px;font-size:15px}
.dc-sec-title{font-weight:700;font-size:16px;margin-bottom:8px;display:flex;flex-wrap:wrap;gap:6px 12px;align-items:baseline;justify-content:space-between}
.dc-sec-sub{font-size:12px;opacity:.7;font-weight:400}
.dc-omi-paper{border:1px dashed rgba(128,128,128,.45);border-radius:10px;padding:14px;text-align:center}
.dc-omi-fortune{font-size:30px;font-weight:800;letter-spacing:.2em;color:var(--hub-accent,#26428B)}
.dc-omi-msg{margin:8px 0 12px;font-size:14px}
.dc-omi-list{display:flex;flex-wrap:wrap;gap:8px 20px;justify-content:center;font-size:13px;margin:0}
.dc-omi-list div{display:flex;gap:6px;align-items:center}
.dc-omi-list dt{opacity:.65}
.dc-omi-list dd{margin:0;font-weight:600}
.dc-omi-swatch{width:14px;height:14px;border-radius:50%;display:inline-block;border:1px solid rgba(128,128,128,.4);vertical-align:-2px;margin-right:4px}
.dc-omi-closed{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
.dc-omi-draw{border:none;background:var(--hub-accent,#26428B);color:#fff;border-radius:8px;padding:9px 22px;font-size:15px;cursor:pointer}
.dc-bingo-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.dc-bingo-grid{display:grid;gap:5px;margin-top:10px}
.dc-bcell{border:1px solid rgba(128,128,128,.35);border-radius:8px;min-height:64px;padding:5px 3px;font-size:11px;line-height:1.3;display:flex;align-items:center;justify-content:center;text-align:center;cursor:pointer;background:transparent;color:inherit;word-break:break-word}
.dc-bcell.is-marked{background:color-mix(in srgb,var(--hub-accent,#26428B) 26%,transparent);border-color:var(--hub-accent,#26428B)}
.dc-bcell.is-line{background:color-mix(in srgb,var(--hub-accent,#26428B) 48%,transparent);color:#fff;font-weight:700}
.dc-bcell.is-free{cursor:default;font-weight:800;letter-spacing:.08em;opacity:.85}
.dc-bingo-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px;font-size:13px}
.dc-bingo-settings{margin-top:10px;border-top:1px solid rgba(128,128,128,.18);padding-top:10px;font-size:13px}
.dc-bingo-settings select{padding:3px 6px;border:1px solid rgba(128,128,128,.4);border-radius:6px;background:transparent;color:inherit}
.dc-custom-list{list-style:none;margin:8px 0;padding:0}
.dc-custom-list li{display:flex;gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid rgba(128,128,128,.12)}
.dc-custom-list span{flex:1;word-break:break-word}
.dc-bingo-hist{margin-top:10px;font-size:12px;opacity:.8}
@media (max-width:480px){.dc-hist{grid-template-columns:repeat(6,1fr)}.dc-bcell{min-height:52px;font-size:10px}}
.dc-print-area{display:none}
@media print{
  body>*:not(.dc-print-area){display:none!important}
  .dc-print-area{display:block!important;color:#000;font-family:sans-serif;padding:8px}
  .dc-print-area h1{font-size:20px;margin:0 0 4px}
  .dc-print-area .dc-p-meta{font-size:12px;color:#444;margin-bottom:10px}
  .dc-print-area ul{list-style:none;margin:0 0 12px;padding:0}
  .dc-print-area li{font-size:14px;padding:5px 0;border-bottom:1px solid #ccc}
  .dc-print-area .dc-p-sec{font-size:13px;margin:6px 0}
}
`;

// ---------------------------------------------------------------------------
// localStorage 读写（键与 v1 完全一致，合并版新增 bingo / omikuji 两键）
// ---------------------------------------------------------------------------
const K_ROWS = `${STORAGE_PREFIX}rows`;
const K_SETTINGS = `${STORAGE_PREFIX}settings`;
const K_BINGO = `${STORAGE_PREFIX}bingo`;
const K_OMIKUJI = `${STORAGE_PREFIX}omikuji`;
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
function loadSettings() {
  const s = readJSON(K_SETTINGS, {});
  return {
    hideDone: !!(s && s.hideDone),
    goal: s && Number.isFinite(s.goal) && s.goal > 0 ? s.goal : null,
    bingoOpen: !!(s && s.bingoOpen),
  };
}
function loadBingo() {
  return normalizeBingoDoc(readJSON(K_BINGO, null) || defaultBingoDoc());
}
function loadOmikujiLog() {
  const log = readJSON(K_OMIKUJI, null);
  const days = log && typeof log === 'object' && log.days && typeof log.days === 'object' ? log.days : {};
  // 只留最近 400 天
  const keys = Object.keys(days).sort();
  if (keys.length > 400) keys.slice(0, keys.length - 400).forEach((k) => delete days[k]);
  return { days };
}

// ---------------------------------------------------------------------------
// 模块状态（mount 时初始化，unmount 时清理）
// ---------------------------------------------------------------------------
let root = null;
let timer = null;
let state = null;
// state: { todayStr, rows, settings, record, editingKey, bingo, omikuji, bingoEdit }
let onClick = null;
let onChange = null;
let printEl = null;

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
function saveBingo() { writeJSON(K_BINGO, state.bingo); }
function saveSettings() { writeJSON(K_SETTINGS, state.settings); }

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
    const bg = rate > 0 ? ` style="background:color-mix(in srgb,var(--hub-accent,#26428B) ${(rate * 45).toFixed(0)}%,transparent)"` : '';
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
      <div class="dc-actions">
        <button class="dc-btn" data-act="export-print">${T.print}</button>
        <button class="dc-btn" data-act="export-image">${T.image}</button>
      </div>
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
    ${omikujiHtml()}
    ${bingoHtml()}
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

function omikujiHtml() {
  const r = state.omikuji.days[state.todayStr];
  if (!r) {
    return `<div class="dc-card">
      <div class="dc-sec-title">${T.omiTitle}</div>
      <div class="dc-omi-closed">
        <span class="dc-sec-sub">${T.omiOnce}</span>
        <button class="dc-omi-draw" data-act="omi-draw">${T.omiDraw}</button>
      </div>
    </div>`;
  }
  const fortune = FORTUNES[r.f] || FORTUNES[0];
  const color = LUCKY_COLORS[r.color] || LUCKY_COLORS[0];
  return `<div class="dc-card">
    <div class="dc-sec-title">${T.omiTitle}</div>
    <div class="dc-omi-paper">
      <div class="dc-omi-fortune">${esc(fortune.name[LANG] || fortune.name.ja)}</div>
      <p class="dc-omi-msg">${esc((FORTUNE_MESSAGES[r.msg] || FORTUNE_MESSAGES[0])[LANG] || '')}</p>
      <dl class="dc-omi-list">
        <div><dt>${T.omiRealm}</dt><dd>${esc((LUCKY_REALMS[r.realm] || LUCKY_REALMS[0])[LANG] || '')}</dd></div>
        <div><dt>${T.omiColor}</dt><dd><span class="dc-omi-swatch" style="background:${color.hex}"></span>${esc(color.name[LANG] || color.name.ja)}</dd></div>
        <div><dt>${T.omiEmote}</dt><dd>${esc((LUCKY_EMOTES[r.emote] || LUCKY_EMOTES[0])[LANG] || '')}</dd></div>
      </dl>
    </div>
  </div>`;
}

function bingoHtml() {
  const doc = state.bingo;
  const week = doc.week;
  const open = state.settings.bingoOpen;
  if (!week) return '';
  const lines = countBingoLines(week.size, week.marks);
  const lineSet = bingoLineCells(week.size, week.marks);
  const filled = bingoFilled(week);
  const totalCells = bingoTotal(week);
  const peek = `${T.bingoLines} ${lines}${T.bingoUnit} · ${filled}/${totalCells}`;

  let grid = '';
  if (open) {
    const cells = week.cells.map((c, i) => {
      const isFree = c === BINGO_FREE;
      const marked = !!week.marks[i];
      const cls = `dc-bcell${marked ? ' is-marked' : ''}${lineSet.has(i) ? ' is-line' : ''}${isFree ? ' is-free' : ''}`;
      const label = isFree ? T.bingoFree : esc(c);
      return `<button type="button" class="${cls}" data-act="bingo-cell" data-idx="${i}" ${isFree ? 'disabled' : ''}>${label}</button>`;
    }).join('');
    grid = `<div class="dc-bingo-grid" style="grid-template-columns:repeat(${week.size},1fr)">${cells}</div>
    <div class="dc-bingo-tools">
      <button class="dc-btn" data-act="bingo-shuffle">${T.bingoShuffle}</button>
      <button class="dc-btn" data-act="bingo-edit-toggle">${T.bingoSettings}</button>
      <span class="dc-sec-sub">${T.bingoWeekOf} ${esc(week.key)} – ${esc(addDaysStr(week.key, 6))}</span>
    </div>
    ${state.bingoEdit ? bingoSettingsHtml() : ''}`;
  }

  const histKeys = Object.keys(doc.history).sort().slice(-4).reverse();
  const histHtml = open && histKeys.length ? `<div class="dc-bingo-hist">${T.bingoHistory}：${histKeys.map((k) => {
    const h = doc.history[k];
    return `${k.slice(5)}（${h.filled}/${h.size * h.size} · ${T.bingoLines} ${h.lines}）`;
  }).join(' ／ ')}</div>` : '';

  return `<div class="dc-card dc-bingo-sec">
    <div class="dc-bingo-head">
      <span class="dc-sec-title" style="margin:0">${T.bingoTitle}</span>
      <span class="dc-sec-sub">${peek}</span>
      <button class="dc-btn" data-act="bingo-toggle" aria-expanded="${open}">${open ? '▲' : '▼'}</button>
    </div>
    ${grid}
    ${histHtml}
  </div>`;
}

function bingoSettingsHtml() {
  const doc = state.bingo;
  const customItems = doc.custom.map((c, i) => `<li><span>${esc(c)}</span><button class="dc-btn" data-act="bingo-custom-del" data-idx="${i}">${T.del}</button></li>`).join('');
  const sizeOpts = BINGO_SIZES.map((s) => `<option value="${s}" ${doc.size === s ? 'selected' : ''}>${s}×${s}</option>`).join('');
  return `<div class="dc-bingo-settings">
    <div class="dc-controls">
      <label>${T.bingoSize} <select data-role="bingo-size">${sizeOpts}</select></label>
      <label><input type="checkbox" data-role="bingo-use-default" ${doc.useDefault ? 'checked' : ''} /> ${T.bingoUseDefault}</label>
    </div>
    <ul class="dc-custom-list">${customItems}</ul>
    <div class="dc-add">
      <input data-role="bingo-custom-input" placeholder="${esc(T.bingoCustomPh)}" maxlength="40" />
      <button data-act="bingo-custom-add">${T.bingoCustomAdd}</button>
    </div>
  </div>`;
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
    saveSettings();
    render();
  } else if (el.dataset.role === 'goal') {
    const v = parseInt(el.value, 10);
    state.settings.goal = Number.isFinite(v) && v > 0 ? v : null;
    saveSettings();
    render();
  } else if (el.dataset.role === 'bingo-size') {
    const size = Number(el.value);
    if (!BINGO_SIZES.includes(size) || size === state.bingo.size) return;
    if (!window.confirm(T.bingoConfirmSize)) { render(); return; }
    state.bingo.size = size;
    // 用新尺寸重建本周卡（不归档，视作换盘）
    state.bingo.week = null;
    ensureBingoWeek(state.bingo, LANG, state.todayStr);
    saveBingo();
    render();
  } else if (el.dataset.role === 'bingo-use-default') {
    state.bingo.useDefault = el.checked;
    // 题池变了 → 重建本周卡（保留打勾没有意义，题面已变）
    state.bingo.week = null;
    ensureBingoWeek(state.bingo, LANG, state.todayStr);
    saveBingo();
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
  } else if (act === 'omi-draw') {
    // 结果由日期种子决定：算出来存进日志，当天（乃至重算）都不会变
    state.omikuji.days[state.todayStr] = drawOmikujiForDate(state.todayStr);
    writeJSON(K_OMIKUJI, state.omikuji);
    render();
  } else if (act === 'bingo-toggle') {
    state.settings.bingoOpen = !state.settings.bingoOpen;
    saveSettings();
    render();
  } else if (act === 'bingo-cell') {
    const idx = Number(btn.dataset.idx);
    const week = state.bingo.week;
    if (!week || week.cells[idx] === BINGO_FREE) return;
    week.marks[idx] = week.marks[idx] ? 0 : 1;
    saveBingo();
    render();
  } else if (act === 'bingo-shuffle') {
    if (!window.confirm(T.bingoConfirmShuffle)) return;
    reshuffleBingoWeek(state.bingo, LANG, state.todayStr);
    saveBingo();
    render();
  } else if (act === 'bingo-edit-toggle') {
    state.bingoEdit = !state.bingoEdit;
    render();
  } else if (act === 'bingo-custom-add') {
    const input = root.querySelector('[data-role="bingo-custom-input"]');
    const text = (input.value || '').trim().slice(0, 40);
    if (!text) return;
    if (!state.bingo.custom.includes(text)) {
      state.bingo.custom.push(text);
      // 新题从下周起进入题池（本周盘面不动，避免已打的勾错位）
      saveBingo();
    }
    render();
  } else if (act === 'bingo-custom-del') {
    const idx = Number(btn.dataset.idx);
    state.bingo.custom.splice(idx, 1);
    saveBingo();
    render();
  } else if (act === 'export-print') {
    exportPrint();
  } else if (act === 'export-image') {
    exportImage();
  }
}

// ---------------------------------------------------------------------------
// 导出 1：打印（@media print 只输出清单区；另存 PDF 走浏览器打印对话框）
// ---------------------------------------------------------------------------
function todaySummary() {
  const total = state.rows.length;
  const done = checkedCount();
  const streak = computeStreak(loadRecordsFor(lastNDays(state.todayStr, 60), total), state.todayStr);
  return { total, done, streak };
}

function exportPrint() {
  if (printEl) printEl.remove();
  printEl = document.createElement('div');
  printEl.className = 'dc-print-area';
  const { total, done, streak } = todaySummary();
  const rowsHtml = state.rows.map((row) => {
    const isDone = !!state.record.checked[row.key];
    return `<li>${isDone ? '☑' : '☐'} ${esc(rowName(row))}</li>`;
  }).join('');
  const omi = state.omikuji.days[state.todayStr];
  const omiHtml = omi ? `<p class="dc-p-sec">${T.omiTitle}：${esc((FORTUNES[omi.f] || FORTUNES[0]).name[LANG] || '')} · ${esc((FORTUNE_MESSAGES[omi.msg] || FORTUNE_MESSAGES[0])[LANG] || '')}</p>` : '';
  const week = state.bingo.week;
  const bingoHtml = week ? `<p class="dc-p-sec">${T.bingoTitle}（${esc(week.key)}）：${T.bingoLines} ${countBingoLines(week.size, week.marks)} · ${bingoFilled(week)}/${bingoTotal(week)}</p>` : '';
  printEl.innerHTML = `
    <h1>${T.title}</h1>
    <p class="dc-p-meta">${state.todayStr} (PT) · ${done} / ${total} · ${T.streak} ${streak} ${T.days}</p>
    <ul>${rowsHtml}</ul>
    ${omiHtml}
    ${bingoHtml}
    <p class="dc-p-meta">${T.foot}</p>`;
  document.body.appendChild(printEl);
  window.print();
}

// ---------------------------------------------------------------------------
// 导出 2：图片（Canvas 手绘今日清单，不引外部库）
// ---------------------------------------------------------------------------
function exportImage() {
  const W = 720;
  const PAD = 36;
  const rowH = 44;
  const headH = 118;
  const footH = 46;
  const { total, done, streak } = todaySummary();
  const H = headH + state.rows.length * rowH + footH + PAD;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const accent = (getComputedStyle(document.documentElement).getPropertyValue('--hub-accent') || '').trim() || '#26428B';

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 84);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px sans-serif';
  ctx.fillText(T.title, PAD, 52);
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${state.todayStr} (PT)`, W - PAD, 52);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#333333';
  ctx.font = '17px sans-serif';
  const pct = total ? Math.round((done / total) * 100) : 0;
  ctx.fillText(`${done} / ${total} · ${pct}% · ${T.streak} ${streak} ${T.days}`, PAD, 84 + 34);
  // 进度条
  ctx.fillStyle = '#e3e6ee';
  ctx.fillRect(PAD, headH - 12, W - PAD * 2, 8);
  ctx.fillStyle = accent;
  if (total) ctx.fillRect(PAD, headH - 12, (W - PAD * 2) * (done / total), 8);

  ctx.font = '19px sans-serif';
  state.rows.forEach((row, i) => {
    const y = headH + i * rowH + 30;
    const isDone = !!state.record.checked[row.key];
    // 勾选框
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(PAD, y - 19, 22, 22);
    if (isDone) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(PAD + 4, y - 8);
      ctx.lineTo(PAD + 9, y - 3);
      ctx.lineTo(PAD + 18, y - 15);
      ctx.stroke();
    }
    ctx.fillStyle = isDone ? '#999999' : '#222222';
    let name = rowName(row);
    const maxW = W - PAD * 2 - 40;
    while (name.length > 1 && ctx.measureText(name).width > maxW) name = name.slice(0, -2);
    if (name !== rowName(row)) name = `${name}…`;
    ctx.fillText(name, PAD + 38, y);
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD, y + 12);
    ctx.lineTo(W - PAD, y + 12);
    ctx.stroke();
  });

  ctx.fillStyle = '#888888';
  ctx.font = '14px sans-serif';
  ctx.fillText(T.foot, PAD, H - 16);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-check-${state.todayStr}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, 'image/png');
}

// ---------------------------------------------------------------------------
// 生命周期
// ---------------------------------------------------------------------------
export function mount(container, mode) {
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  root = container;
  const todayStr = ptDateStr();
  const rows = loadRows();
  const bingo = loadBingo();
  ensureBingoWeek(bingo, LANG, todayStr);
  state = {
    todayStr,
    rows,
    settings: loadSettings(),
    record: loadRecord(todayStr, rows.length),
    editingKey: null,
    bingo,
    omikuji: loadOmikujiLog(),
    bingoEdit: false,
  };
  writeJSON(K_BINGO, state.bingo);
  saveToday();

  // bingo 别名打开：直接展开宾果区并滚过去
  if (mode === 'bingo') {
    state.settings.bingoOpen = true;
    saveSettings();
  }

  onClick = handleClick;
  onChange = handleChange;
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);

  render();
  if (mode === 'bingo') {
    requestAnimationFrame(() => {
      const sec = root && root.querySelector('.dc-bingo-sec');
      if (sec) sec.scrollIntoView({ block: 'start' });
    });
  }

  // 跟随站点语言（读到且不同则重渲染一次）
  resolveSiteLang().then((l) => {
    if (!root || !state || !l || l === LANG) return;
    LANG = l;
    T = TEXTS[LANG];
    render();
  });

  // 每秒刷新倒计时；跨过 PT 0 点时自动切换到新一天
  timer = setInterval(() => {
    if (!root || !state) return;
    const nowStr = ptDateStr();
    if (nowStr !== state.todayStr) {
      state.todayStr = nowStr;
      state.record = loadRecord(nowStr, state.rows.length);
      state.editingKey = null;
      if (ensureBingoWeek(state.bingo, LANG, nowStr)) saveBingo();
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
  if (printEl) { printEl.remove(); printEl = null; }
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
