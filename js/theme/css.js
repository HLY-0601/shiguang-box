/* ================================================================
   theme/css.js — 生成CSS（ツール別の対応表とルール組み立て）

   ツールごとに色の変数名が違う（--card / --sc-card / --card-bg / --pv-panel …）
   ため、ツール別の対応表を TOOL_MAPS に持っている。
   意味を持つ色（所持=緑・課金=橙・警告=赤など）は上書きしない。
   上書きするのは「主役の色」（リンク・ボタン・強調）と面の色のみ。
   ================================================================ */
import { FONTS } from './model.js';
import { derivePalette } from './palette.js';
import { rgba } from './color.js';

const R = ':root[data-hub-theme]';
const decl = o => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(';');
const rule = (sel, o) => `${sel}{${decl(o)}}`;

// 各ツールのビュー直下のルート要素。背景を透明にして、背景グラデーション・壁紙・きらめきを透かす
const VIEW_ROOTS = [
  '.item-view', '.emote-view', '.share-view', '.nomacan-view', '.nomacan-pro-view', '.star-candle-view',
  '.wings-view', '.companion-view', '.spirit-catalog-view', '.tai-revisit-view', '.tai-score-view',
  '.tai-card-view', '.data-transfer-view', '.tai-info-view', '.profile-view', '.daily-check-view',
  '.bingo-view', '.friends-view', '.recap-view',
  '.today-view', '.wish-plan-view', '.coord-diary-view', '.titles-view', '.sky-strings-view',
];

// 面（背景・カード・区切り・文字）の共通トークンを、ツールごとの変数名へ割り当てる
const TOOL_MAPS = [
  ['.item-view', p => ({
    '--bg': p.bg, '--card': p.cardSurface, '--sep': p.sep, '--text': p.text, '--text-2': p.text2, '--text-3': p.text3,
    '--blue': p.accentInk, '--blue-bg': p.accentBg, '--purple': p.accentInk, '--purple-bg': p.accentBg,
    '--tile-btn-bg': p.dark ? 'rgba(60, 60, 60, 0.55)' : 'rgba(255, 255, 255, 0.6)',
  })],
  ['.emote-view', p => ({
    '--bg': p.bg, '--card': p.cardSurface, '--sep': p.sep, '--text': p.text, '--text-2': p.text2, '--text-3': p.text3,
    '--blue': p.accentInk, '--blue-bg': p.accentBg, '--blue-solid': p.accentSolid, '--own-all-blue': p.accentInk,
    // emote では橙が「主役の色」（意味色ではない）なので、アクセント色に揃える
    '--orange': p.accentFill, '--orange-d': p.accentInk, '--orange-bg': p.accentBg, '--red': p.redInk,
  })],
  ['.wings-view', p => ({
    '--bg': p.bg, '--card': p.cardSurface, '--sep': p.sep, '--text': p.text, '--text-2': p.text2, '--text-3': p.text3,
    '--blue': p.accentInk, '--blue-bg': p.accentBg, '--blue-solid': p.accentSolid,
    '--orange': p.accentFill, '--orange-d': p.accentInk, '--orange-bg': p.accentBg, '--red': p.redInk,
  })],
  ['.share-view', p => ({
    '--card': p.cardSurface, '--bg2': p.surface2, '--fill': p.fill, '--fill-2': p.fill, '--sep': p.sep,
    '--text': p.text, '--text-2': p.text2, '--blue': p.accentInk, '--blue-solid': p.accentSolid, '--indigo-text': p.accent2Ink,
    '--glass-bg': p.glass, '--input-bg': p.surface2, '--red': p.redInk,
  })],
  ['.spirit-catalog-view', p => ({
    '--sc-bg': p.bg, '--sc-card': p.cardSurface, '--sc-sep': p.sep, '--sc-text': p.text, '--sc-text-2': p.text2, '--sc-text-3': p.text3,
    '--sc-blue': p.accentInk, '--sc-blue-bg': p.accentBg, '--sc-r': p.r + 'px', '--sc-r-sm': p.rs + 'px',
  })],
  ['.tai-revisit-view', p => ({
    '--bg': p.bg, '--card': p.cardSurface, '--sep': p.sep, '--text': p.text, '--text-2': p.text2, '--text-3': p.text3,
    '--cyan': p.accentFill, '--cyan-d': p.accentInk, '--cyan-bg': p.accentBg, '--red': p.redInk,
  })],
  ['.tai-info-view', p => ({
    '--bg': p.bg, '--card': p.cardSurface, '--sep': p.sep, '--text': p.text, '--text-2': p.text2, '--text-3': p.text3,
    '--indigo': p.accentFill, '--indigo-d': p.accentInk, '--indigo-bg': p.accentBg,
  })],
  ['.data-transfer-view', p => ({
    '--bg': p.bg, '--card': p.cardSurface, '--sep': p.sep, '--text': p.text, '--text-2': p.text2, '--text-3': p.text3,
    '--purple': p.accentFill, '--purple-d': p.accentInk, '--purple-bg': p.accentBg, '--blue': p.accentInk, '--red': p.redInk,
  })],
  ['.tai-score-view', p => ({
    '--bg': p.bg, '--card': p.cardSurface, '--sep': p.sep, '--text': p.text, '--text-2': p.text2, '--text-3': p.text3,
    '--pink': p.accentFill, '--pink-d': p.accentInk, '--pink-bg': p.accentBg, '--pink-btn': p.accentSolid,
    '--note-on': p.accentFill, '--note-off': p.fill, '--blue': p.accentInk, '--red': p.redInk, '--red-d': p.redInk,
  })],
  ['.tai-score-view .compose-overlay', p => ({
    '--timeline-tile-bg': p.card, '--timeline-tile-bg-2': p.surface2, '--timeline-tile-border': p.sep, '--timeline-lane-bg': p.accentBg,
  })],
  ['.profile-view', p => ({
    '--pv-bg': p.bg, '--pv-panel': p.cardSurface, '--pv-panel-alt': p.surface2, '--pv-row': p.surface2, '--pv-border': p.sep,
    '--pv-border-strong': rgba(p.accent, 0.45), '--pv-text': p.text, '--pv-text-muted': p.text2,
    '--pv-sky': p.accentInk, '--pv-sky-bright': p.accentInk, '--pv-sky-deep': p.accentFill, '--pv-sky-deep-contrast': p.accentSolid,
    '--pv-indigo': p.accent2Fill, '--pv-indigo-contrast': p.accent2Ink, '--pv-radius': p.r + 'px',
  })],
  ['.companion-view', p => ({
    '--bg-color': p.bg, '--card-bg': p.cardSurface, '--text-color': p.text, '--text-gray': p.text2,
    '--accent-blue': p.accentInk, '--accent-blue-solid': p.accentSolid, '--accent-purple': p.accent2Ink,
    '--border-color': p.sep, '--input-bg': p.surface2, '--tab-bg': p.fill, '--tab-btn-active': p.card, '--stat-box-bg': p.surface2,
  })],
  ['.nomacan-view', p => ({
    '--cream': p.bg, '--cream-deep': p.surface2, '--card-bg': p.cardSurface, '--amber': p.accentFill, '--amber-light': p.accentLight,
    '--amber-solid': p.accentSolid, '--amber-deep': p.accentInk, '--amber-deep-bg': p.accentBg,
    '--text': p.text, '--text-dim': p.text2, '--border': p.sep,
  })],
  ['.nomacan-pro-view', p => ({
    '--npb-bg': p.bg, '--npb-card': p.cardSurface, '--npb-text': p.text, '--npb-text-2': p.text2, '--npb-border': p.sep,
    '--npb-input-bg': p.surface2, '--npb-stat-bg': p.surface2, '--npb-blue': p.accentInk,
  })],
  ['.star-candle-view, ' + R + ' .sc-shard-cal-card', p => ({
    '--indigo': p.bg, '--violet': p.card, '--violet-deep': p.surface2, '--gold': p.accentFill, '--gold-light': p.accentLight,
    '--cream': p.text, '--lavender': p.text2, '--text-dim': p.text3, '--card-bg': p.dark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.55)', '--card-border': p.sep,
  })],
  ['.tai-card-view', p => ({
    '--tc-surface': p.cardSurface, '--tc-surface-2': p.surface2, '--tc-surface-3': p.fill, '--tc-border': p.sep,
    '--tc-text': p.text, '--tc-text-2': p.text2, '--tc-text-3': p.text3,
    // tai-card では「ティール」が主役（見出し・スイッチ・ボタン）、「ゴールド」が補助色
    '--tc-teal': p.accentFill, '--tc-teal-ink': p.accentInk, '--tc-teal-bg': p.accentBg,
    '--tc-gold': p.accent2Fill, '--tc-gold-ink': p.accent2Ink, '--tc-gold-bg': p.accent2Bg,
    '--tc-r': p.r + 'px', '--tc-r-sm': p.rs + 'px',
  })],
];

// 配色トークンだけでは追従しない「主役の色」（固定の橙・グラデーション等を直書きしている箇所）を
// アクセント色に揃えるための個別ルール。所持=緑・課金=橙のような意味のある色は触らない。
const BRAND_RULES = p => [
  // item: 称号バナー・各種の達成率・進捗バー・機能アイコン・称号チップ
  `.item-view :is(.cat-pct,.cv-header-pct,.ms-header-pct){color:${p.accentInk}}`,
  `.item-view .cat-fill:not(.high){background:linear-gradient(90deg,${p.accent},${p.accentLight})}`,
  `.item-view .feature-icon{background:${p.accentBg};color:${p.accentInk}}`,
  `.item-view .titp-chip{background:${p.accentBg};border-color:${p.accent}}`,
  `.item-view .titp-chip-name{color:${p.accentInk}}`,
  // wings: 合計サマリーカード（青のグラデーション）・ケープレベルカード（暗い夜色）・選択中のタブ。
  // 白い文字を載せるので、アクセントから作った「白文字で読める深い色」を使う
  `.wings-view .summary-card{background:linear-gradient(135deg,${p.accentSolid} 0%,${p.accentDeep} 100%);box-shadow:0 4px 14px ${rgba(p.accentSolid, 0.28)}}`,
  `.wings-view .cape-card{background:linear-gradient(160deg,${p.night1} 0%,${p.night2} 100%);box-shadow:0 4px 14px ${rgba(p.night2, 0.4)}}`,
  `.wings-view .mode-tab.active{background:${p.accentSolid};box-shadow:0 2px 8px ${rgba(p.accentSolid, 0.3)}}`,
  // star-candle: 金のグラデーション面（ボタン・バッジ・選択中の日付）の文字は、背景色ではなく読める濃さの色にする
  `.star-candle-view :is(.sc-add-current-btn,.sc-max-badge,.sc-active-badge,.sc-date-picker-cell.is-selected){color:${p.onGold}}`,
];

// 「ガラス」質感でぼかしを掛ける大きな面（小さな部品やタイル・一覧の行には掛けない：数が多く重くなるため）
const GLASS_TARGETS = [
  '.site-dock',
  '.item-view .cv-header-card', '.item-view .cv-control-panel', '.item-view .feature-btn', '.item-view .cat-card',
  '.item-view .welcome-card', '.item-view .titles-panel', '.item-view .banner',
  '.spirit-catalog-view .overall-pct-card', '.share-view .card', '.profile-view .card',
];

// 面・文字・アクセントの色の宣言だけをまとめたもの。通常用に加えて、
// 「透明感を減らす」「コントラストを上げる」設定向けの上書きにも同じ関数を使い回す。
function surfaceRules(p) {
  const out = [];
  out.push(rule(R, {
    // モーダル・引き出しなどハブ共通の面は、質感に関わらず常に不透明にして文字を読みやすく保つ
    '--hub-bg': p.bg, '--hub-card': p.card, '--hub-card-glass': p.glass, '--hub-sep': p.sep,
    '--hub-accent': p.accentFill, '--hub-accent-bg': p.accentBg, '--hub-accent-ink': p.accentInk,
    '--hub-text': p.text, '--hub-text-2': p.text2, '--hub-text-3': p.text3,
    '--hub-r': p.r + 'px', '--hub-r-sm': p.rs + 'px',
  }));
  TOOL_MAPS.forEach(([sel, fn]) => {
    const full = sel.split(',').map((s, i) => (i === 0 ? `${R} ${s.trim()}` : s.trim())).join(',');
    out.push(rule(full, fn(p)));
  });
  BRAND_RULES(p).forEach(r => out.push(`${R} ${r}`));
  return out;
}

export function buildCss(theme, scheme) {
  const p = derivePalette(theme, scheme);
  const out = [];

  out.push(...surfaceRules(p));

  // 背景（グラデーション）。プロフィールのアカウントカラーの薄い重ねも維持する
  const tintLayer = 'linear-gradient(var(--pf-tint-rgb, transparent), var(--pf-tint-rgb, transparent))';
  const base = theme.grad.on
    ? `linear-gradient(${Math.round(theme.grad.angle)}deg, ${p.bg} 0%, ${p.bg2} 100%)`
    : `linear-gradient(${p.bg}, ${p.bg})`;
  // accent-color は継承されるので、チェックボックス・スライダー等のブラウザ標準部品もアクセント色に揃う
  out.push(rule(R, { background: `${tintLayer}, ${base}`, 'background-attachment': 'fixed', 'background-color': p.bg, 'accent-color': p.accentFill }));
  out.push(`${R} body{background:transparent}`);

  // 各ツールのルート要素: 背景を透明にして、背景・壁紙・きらめきを透かす
  out.push(`${R} :is(${VIEW_ROOTS.join(',')}){background:transparent}`);

  // 質感
  if (theme.card === 'glass') {
    out.push(`${R} :is(${GLASS_TARGETS.join(',')}){backdrop-filter:blur(16px) saturate(150%);-webkit-backdrop-filter:blur(16px) saturate(150%)}`);
  }
  out.push(`${R} :is(.item-view .cv-header-card,.item-view .cv-control-panel,.item-view .cat-card,.item-view .feature-btn,.item-view .card){box-shadow:${p.shadow}}`);

  // 角丸（item系・共通の --r / --r-sm を使うツール）
  out.push(`${R} :is(${VIEW_ROOTS.join(',')}){--r:${p.r}px;--r-sm:${p.rs}px}`);
  out.push(`${R} :is(.modal-card,.pf-modal-card){border-radius:${Math.max(p.r + 4, 8)}px ${Math.max(p.r + 4, 8)}px 0 0}`);

  // フォント
  const font = FONTS[theme.font];
  if (font && font.stack) {
    out.push(`${R} body,${R} :is(${VIEW_ROOTS.join(',')}),${R} :is(button,input,select,textarea){font-family:${font.stack}}`);
  }

  // ♿ 半透明（ガラス）の質感は、システムの「透明度を下げる」設定では不透明に、
  //    「コントラストを上げる」設定では区切り線・補助文字を濃くする（tai-hub/CLAUDE.md の方針）
  if (theme.card === 'glass') {
    out.push(`@media (prefers-reduced-transparency: reduce){${[
      ...surfaceRules({ ...p, cardSurface: p.card, glass: p.card }),
      `${R} :is(${GLASS_TARGETS.join(',')}){backdrop-filter:none;-webkit-backdrop-filter:none}`,
    ].join('\n')}}`);
  }
  out.push(`@media (prefers-contrast: more){${surfaceRules({
    ...p, cardSurface: p.card, glass: p.card, sep: rgba(p.ink, 0.55), text2: p.text, text3: p.text2,
  }).join('\n')}}`);
  return out.join('\n');
}
