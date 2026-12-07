/* ================================================================
   practice-ui.js — 練習システムの表示部品（practice-core のビュー）
   tai-score 本体には依存しない。呼び出し側（PATCH.md のフック）が
   DOM 要素とコールバックを渡す。スタイルは pr- 接頭辞で隔離し、
   初回レンダー時に一度だけ <style> を注入する。

   使い方の例は PATCH.md を参照。要点:
   - renderPracticePanel(el, songId, { totalFrames, onJumpToCell, onPracticeRange, onHintChange })
   - reviewBadgeHtml(songId) → 曲カード等に差し込む「復習どき」バッジ HTML（対象外なら ''）
   マス番号の表示は tai-score の作曲画面に合わせて 1 始まり
   （内部の cell は 0 始まりなので +1 して表示する）。
   ================================================================ */
import {
  loadRecord, topMistakeCells, resetMistakes, examHistory,
  practiceRangeForMistakes, isReviewDue, getHintLevel, setHintLevel,
} from './practice-core.js';

const LABELS = {
  panelTitle: '練習の記録',
  mistakesTitle: 'よく間違えるマス',
  mistakesEmpty: 'まだ記録がありません。',
  timesSuffix: '回',
  practiceWeakBtn: '苦手なマスを練習',
  resetBtn: '記録をリセット',
  hintLabel: 'ヒント',
  hintNames: ['ふつう', 'うすい', '最初だけ', 'なし'],
  examTitle: '試験の履歴',
  examEmpty: 'まだ試験の記録がありません。',
  examPerfect: 'ノーミス',
  examMistakes: n => `ミス ${n} 回`,
  rangeText: (from, to) => `マス ${from}〜${to}`,
  reviewDue: '復習どき',
};

let stylesInjected = false;
export function ensurePracticeStyles() {
  if (stylesInjected || typeof document === 'undefined') return;
  stylesInjected = true;
  const style = document.createElement('style');
  style.id = 'sgb-practice-styles';
  style.textContent = `
.pr-panel { margin-top: 10px; padding: 10px 12px; border: 1px solid var(--border, #ddd); border-radius: 10px; font-size: 13px; }
.pr-panel h4 { margin: 8px 0 6px; font-size: 13px; }
.pr-panel h4:first-child { margin-top: 0; }
.pr-mistake-list { list-style: none; margin: 0; padding: 0; }
.pr-mistake-list li { display: flex; justify-content: space-between; align-items: center; padding: 4px 2px; border-bottom: 1px dashed var(--border, #e5e5e5); }
.pr-mistake-list li:last-child { border-bottom: none; }
.pr-cell-link { background: none; border: none; padding: 2px 4px; font: inherit; color: inherit; cursor: pointer; text-decoration: underline dotted; }
.pr-count { font-weight: 700; }
.pr-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 8px; }
.pr-btn { font: inherit; font-size: 12px; padding: 5px 10px; border-radius: 999px; border: 1px solid var(--border, #ccc); background: var(--card, #fff); cursor: pointer; }
.pr-btn.primary { font-weight: 700; }
.pr-hint-group { display: inline-flex; gap: 4px; }
.pr-hint-btn { font: inherit; font-size: 12px; padding: 4px 8px; border-radius: 999px; border: 1px solid var(--border, #ccc); background: transparent; cursor: pointer; opacity: .65; }
.pr-hint-btn.active { opacity: 1; font-weight: 700; border-color: currentColor; }
.pr-exam-list { list-style: none; margin: 0; padding: 0; }
.pr-exam-list li { display: flex; gap: 8px; align-items: baseline; padding: 3px 2px; }
.pr-exam-perfect { font-weight: 700; }
.pr-empty { opacity: .6; }
.pr-review-badge { display: inline-block; font-size: 11px; font-weight: 700; padding: 1px 7px; border-radius: 999px; border: 1px solid currentColor; vertical-align: middle; }
`;
  document.head.appendChild(style);
}

function fmtDate(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ── 復習どきバッジ（曲カード用）。対象でなければ空文字 ── */
export function reviewBadgeHtml(songId, now = Date.now(), labels = LABELS) {
  if (!isReviewDue(songId, now)) return '';
  return `<span class="pr-review-badge">${esc(labels.reviewDue)}</span>`;
}
export { isReviewDue };

/* ── 練習パネル本体 ──────────────────────────────────────────────
   opts:
     totalFrames   : 曲のマス数（苦手範囲の計算に必要）
     onJumpToCell  : (cellIndex0) => void  苦手マスの行を押した時
     onPracticeRange: ({rangeFrom, rangeTo}) => void 「苦手なマスを練習」
     onHintChange  : (level) => void       ヒント段階を変えた時（任意）
     labels        : 表示文言の上書き（任意）
   ================================================================ */
export function renderPracticePanel(el, songId, opts = {}) {
  if (!el || !songId) return;
  ensurePracticeStyles();
  const labels = Object.assign({}, LABELS, opts.labels || {});
  const rec = loadRecord(songId);
  const tops = topMistakeCells(songId, 5);
  const exams = examHistory(songId, 5);
  const hint = getHintLevel(songId);
  const range = opts.totalFrames ? practiceRangeForMistakes(songId, opts.totalFrames) : null;

  const mistakeRows = tops.length
    ? tops.map(e => `<li><button type="button" class="pr-cell-link" data-pr-cell="${e.cell}">${esc(labels.rangeText(e.cell + 1, e.cell + 1))}</button><span class="pr-count">${e.count}${esc(labels.timesSuffix)}</span></li>`).join('')
    : `<li class="pr-empty">${esc(labels.mistakesEmpty)}</li>`;

  const examRows = exams.length
    ? exams.map(x => `<li><span>${fmtDate(x.at)}</span><span>${esc(labels.rangeText(x.rangeFrom + 1, x.rangeTo + 1))}</span>${x.mistakes === 0
      ? `<span class="pr-exam-perfect">${esc(labels.examPerfect)}</span>`
      : `<span>${esc(labels.examMistakes(x.mistakes))}</span>`}</li>`).join('')
    : `<li class="pr-empty">${esc(labels.examEmpty)}</li>`;

  const hintBtns = labels.hintNames.map((name, lv) =>
    `<button type="button" class="pr-hint-btn${lv === hint ? ' active' : ''}" data-pr-hint="${lv}">${esc(name)}</button>`).join('');

  el.innerHTML = `
<div class="pr-panel">
  <h4>${esc(labels.mistakesTitle)}</h4>
  <ul class="pr-mistake-list">${mistakeRows}</ul>
  <div class="pr-row">
    ${range ? `<button type="button" class="pr-btn primary" data-pr-act="practice-weak">${esc(labels.practiceWeakBtn)}（${esc(labels.rangeText(range.rangeFrom + 1, range.rangeTo + 1))}）</button>` : ''}
    ${tops.length ? `<button type="button" class="pr-btn" data-pr-act="reset-mistakes">${esc(labels.resetBtn)}</button>` : ''}
  </div>
  <h4>${esc(labels.hintLabel)}</h4>
  <div class="pr-hint-group">${hintBtns}</div>
  <h4>${esc(labels.examTitle)}</h4>
  <ul class="pr-exam-list">${examRows}</ul>
</div>`;

  el.querySelectorAll('[data-pr-cell]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (opts.onJumpToCell) opts.onJumpToCell(parseInt(btn.dataset.prCell, 10));
    });
  });
  el.querySelectorAll('[data-pr-hint]').forEach(btn => {
    btn.addEventListener('click', () => {
      const lv = setHintLevel(songId, parseInt(btn.dataset.prHint, 10));
      if (opts.onHintChange) opts.onHintChange(lv);
      renderPracticePanel(el, songId, opts);
    });
  });
  const weakBtn = el.querySelector('[data-pr-act="practice-weak"]');
  if (weakBtn) weakBtn.addEventListener('click', () => {
    const r = practiceRangeForMistakes(songId, opts.totalFrames || 0);
    if (r && opts.onPracticeRange) opts.onPracticeRange(r);
  });
  const resetBtn = el.querySelector('[data-pr-act="reset-mistakes"]');
  if (resetBtn) resetBtn.addEventListener('click', () => {
    resetMistakes(songId);
    renderPracticePanel(el, songId, opts);
  });
}
