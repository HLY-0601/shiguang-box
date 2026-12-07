/* ================================================================
   practice-core.js — tai-score（楽譜づくり）練習システムの記録エンジン
   tai-hub 本家 2026-11-30 の練習システム Phase 1–5 相当のうち、
   「記録」だけを担当する自己完結モジュール。tai-score 本体の内部
   （state / editor / perf / runtime）には一切依存しない。

   ── インデックス意味論（tai-score 実物に合わせた定義） ──
   ・「マス（cell）」= tai-score の frame そのもの。cellIndex は
     song.frames の 0 始まりインデックス（perf の RT.perfFrameIndex /
     RT.perfRangeStart / RT.perfRangeEnd と同じ数え方）。
   ・範囲（rangeFrom / rangeTo）も同じく 0 始まり・両端含む。
   ・曲オブジェクトに保存される song.practiceRangeStart / End は
     1 始まりなので、相互変換は toSongRange() / fromSongRange() を使う
     （editor の getPracticeRange() が 1 始まり→0 始まり変換をしている
     のと対になる）。

   ── 保存先 ──
   localStorage、キー = 'sgb.practice.' + songId（songId は tai-score の
   song.id、そのまま使う）。1 曲 1 レコード:
   {
     mistakes: { [cellIndex]: 回数 },        // 苦手マスの集計
     hint: 0..3,                             // ヒント段階（下記）
     exams: [{ at, mistakes, rangeFrom, rangeTo }],  // 試験履歴（最大30件、新しい順ではない：末尾が最新）
     lastPracticeAt: epoch ms | 0,
     lastTestAt: epoch ms | 0,
     lastPerfectAt: epoch ms | 0             // 最後にノーミス合格した時刻
   }
   曲本体（taiScoreSongs_v1）には一切書き込まないので、共有コード等への
   影響はない（本家の stripPersonalPracticeData の考え方とも一致）。

   ── ヒント段階（hint） ──
   0 = ふつう（お手本が全部光る） / 1 = うすい（薄く光る） /
   2 = 最初だけ（そのマスの最初の 1 音だけ薄く光る） / 3 = なし（光らない）
   ================================================================ */

const KEY_PREFIX = 'sgb.practice.';
export const EXAM_HISTORY_LIMIT = 30;
export const REVIEW_DUE_MS = 7 * 24 * 60 * 60 * 1000; // 1週間
export const HINT_LEVELS = ['full', 'dim', 'first', 'none'];

/* ── ストレージ（ブラウザでは localStorage、無い環境ではメモリ） ── */
const memoryStore = new Map();
function storage() {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
  } catch (_) { /* アクセス自体が例外になる環境向け */ }
  return {
    getItem: k => (memoryStore.has(k) ? memoryStore.get(k) : null),
    setItem: (k, v) => { memoryStore.set(k, String(v)); },
    removeItem: k => { memoryStore.delete(k); },
  };
}

function emptyRecord() {
  return { mistakes: {}, hint: 0, exams: [], lastPracticeAt: 0, lastTestAt: 0, lastPerfectAt: 0 };
}

export function loadRecord(songId) {
  if (!songId) return emptyRecord();
  try {
    const raw = storage().getItem(KEY_PREFIX + songId);
    if (!raw) return emptyRecord();
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return emptyRecord();
    return {
      mistakes: (d.mistakes && typeof d.mistakes === 'object') ? d.mistakes : {},
      hint: [0, 1, 2, 3].includes(d.hint) ? d.hint : 0,
      exams: Array.isArray(d.exams) ? d.exams : [],
      lastPracticeAt: d.lastPracticeAt || 0,
      lastTestAt: d.lastTestAt || 0,
      lastPerfectAt: d.lastPerfectAt || 0,
    };
  } catch (_) { return emptyRecord(); }
}

export function saveRecord(songId, rec) {
  if (!songId) return;
  try { storage().setItem(KEY_PREFIX + songId, JSON.stringify(rec)); } catch (_) { /* 容量超過等は無視 */ }
}

export function deleteRecord(songId) {
  if (!songId) return;
  try { storage().removeItem(KEY_PREFIX + songId); } catch (_) { /* 無視 */ }
}

/* ================================================================
   苦手マス（マスごとのミス集計）
   ================================================================ */
// 演奏中に間違えた音を押した瞬間に、その時アクティブなマスへ 1 回分記録する。
// 戻り値はそのマスの累計回数。
export function recordMistake(songId, cellIndex) {
  if (!songId || !Number.isInteger(cellIndex) || cellIndex < 0) return 0;
  const rec = loadRecord(songId);
  rec.mistakes[cellIndex] = (rec.mistakes[cellIndex] || 0) + 1;
  saveRecord(songId, rec);
  return rec.mistakes[cellIndex];
}

// ミスの多い順に最大 limit 件。[{ cell, count }]（cell は 0 始まり）。
// 同数ならマス番号の小さい順（決定的な並びにするため）。
export function topMistakeCells(songId, limit = 5) {
  const rec = loadRecord(songId);
  return Object.keys(rec.mistakes)
    .map(k => ({ cell: parseInt(k, 10), count: rec.mistakes[k] }))
    .filter(e => e.count > 0)
    .sort((a, b) => (b.count - a.count) || (a.cell - b.cell))
    .slice(0, Math.max(0, limit));
}

export function resetMistakes(songId) {
  const rec = loadRecord(songId);
  rec.mistakes = {};
  saveRecord(songId, rec);
}

// 苦手マス練習用の範囲: 対象マス（既定は表示と同じ上位 5 件）の
// 最小−1 〜 最大＋1 を、曲の範囲 [0, totalFrames-1] に丸める。
// ミス記録が無い／曲が空なら null。
export function practiceRangeForMistakes(songId, totalFrames, cells = null) {
  if (!totalFrames || totalFrames <= 0) return null;
  const targets = cells || topMistakeCells(songId, 5).map(e => e.cell);
  if (!targets.length) return null;
  const from = Math.max(0, Math.min(...targets) - 1);
  const to = Math.min(totalFrames - 1, Math.max(...targets) + 1);
  return { rangeFrom: from, rangeTo: to };
}

/* ================================================================
   試験履歴・練習/試験の最終実施時刻
   ================================================================ */
// 試験 1 回分を記録する。rangeFrom/rangeTo は 0 始まり・両端含む。
// ノーミス（mistakes===0）なら lastPerfectAt も更新する。
export function recordExam(songId, { mistakes = 0, rangeFrom = 0, rangeTo = 0, at = Date.now() } = {}) {
  if (!songId) return null;
  const rec = loadRecord(songId);
  const entry = {
    at,
    mistakes: Math.max(0, mistakes | 0),
    rangeFrom: Math.max(0, rangeFrom | 0),
    rangeTo: Math.max(0, rangeTo | 0),
  };
  rec.exams.push(entry);
  if (rec.exams.length > EXAM_HISTORY_LIMIT) {
    rec.exams = rec.exams.slice(rec.exams.length - EXAM_HISTORY_LIMIT); // 古い方から捨てる
  }
  rec.lastTestAt = at;
  if (entry.mistakes === 0) rec.lastPerfectAt = at;
  saveRecord(songId, rec);
  return entry;
}

// 練習モードを最後まで通した時に呼ぶ（復習どき判定の「その後練習した」用）。
export function recordPractice(songId, at = Date.now()) {
  if (!songId) return;
  const rec = loadRecord(songId);
  rec.lastPracticeAt = at;
  saveRecord(songId, rec);
}

// 新しい順に最大 limit 件の試験履歴を返す（表示用）。
export function examHistory(songId, limit = 5) {
  const rec = loadRecord(songId);
  return rec.exams.slice(-Math.max(0, limit)).reverse();
}

/* ================================================================
   復習どき判定
   本家の定義: 「試験にノーミスで合格してから 1 週間以上たち、その後まだ
   練習も試験もしていない曲」。境界は >= 1週間（ちょうど 1 週間で対象）。
   ================================================================ */
export function isReviewDue(songId, now = Date.now()) {
  const rec = loadRecord(songId);
  if (!rec.lastPerfectAt) return false;
  if (now - rec.lastPerfectAt < REVIEW_DUE_MS) return false;
  const lastActivity = Math.max(rec.lastPracticeAt, rec.lastTestAt);
  return lastActivity <= rec.lastPerfectAt;
}

/* ================================================================
   ヒント段階
   ================================================================ */
export function getHintLevel(songId) {
  return loadRecord(songId).hint;
}
export function setHintLevel(songId, level) {
  const rec = loadRecord(songId);
  rec.hint = [0, 1, 2, 3].includes(level) ? level : 0;
  saveRecord(songId, rec);
  return rec.hint;
}
// 「ヒントを下げてもう一周」用: 1 段階下げる（最低は 3=なし で止まる）。
export function lowerHintLevel(songId) {
  const rec = loadRecord(songId);
  rec.hint = Math.min(3, rec.hint + 1);
  saveRecord(songId, rec);
  return rec.hint;
}

/* ================================================================
   範囲の相互変換（practice-core の 0 始まり ⇔ 曲保存形式の 1 始まり）
   ================================================================ */
export function toSongRange(rangeFrom, rangeTo) {
  return { practiceRangeStart: rangeFrom + 1, practiceRangeEnd: rangeTo + 1 };
}
export function fromSongRange(song) {
  const total = song && Array.isArray(song.frames) ? song.frames.length : 0;
  if (!total) return { rangeFrom: 0, rangeTo: 0 };
  const s = song.practiceRangeStart, e = song.practiceRangeEnd;
  const from = (typeof s === 'number' && s >= 1) ? s - 1 : 0;
  const to = (typeof e === 'number' && e >= 1) ? e - 1 : total - 1;
  return {
    rangeFrom: Math.max(0, Math.min(total - 1, from)),
    rangeTo: Math.max(0, Math.min(total - 1, Math.max(from, to))),
  };
}
