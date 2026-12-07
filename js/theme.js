/* ================================================================
   theme.js — 着せ替え（テーマ）エンジンの入口（门面）

   「アクセント色」と「背景の色合い」の2つを軸に、画面全体の配色を自動で
   生成して、ハブ共通のトークン(--hub-*)と、各ツールがそれぞれ持っている
   色トークンの両方へ流し込む。

   ── 構成（実装は js/theme/ 配下） ─────────────────────────────
   ・color.js      色ユーティリティ（HEX/HSL変換・混合・コントラスト補正）
   ・model.js      テーマの形（定数・正規化・14プリセット・おまかせ生成）
   ・palette.js    配色の生成（schemeFor / derivePalette）
   ・css.js        生成CSS（ツール別対応表 TOOL_MAPS・個別ルール）
   ・store.js      保存データ（有効テーマ・お気に入り・共有コード）
   ・wallpaper.js  壁紙（IndexedDB sky_hub_theme_db/wp）
   このファイルは「画面への適用（applyTheme/initTheme）」と、上の各層を
   つなぐ操作（保存して即適用・お気に入り削除＋壁紙掃除）を受け持つ。

   ── 設計の要点 ─────────────────────────────────────────────
   ・文字色・区切り線・アクセントの文字用/塗り用の各バリエーションは、
     背景色から計算して必ず読めるコントラストになるよう補正する。
     利用者がどんな色を選んでも「文字が読めない」状態にならないための
     安全弁（color.js の ensureContrast）。
   ・「アクセントに合わせる」背景は、既存の ライト/ダーク/システム 切替に
     追従する（同じテーマでライト・ダークの両方が作られる）。「好きな色」
     の背景や 明るさ固定 のテーマは、切替に関わらずその明るさで固定する。
   ・意味を持つ色（所持=緑・課金=橙・警告=赤など）は上書きしない。
     上書きするのは「主役の色」（リンク・ボタン・強調）と面の色のみ。
   ・生成したCSSは <style id="hub-theme-style"> に入れ、index.html の
     描画前スクリプトが同じCSSをlocalStorageのキャッシュから先に差し込む
     （起動時に標準の配色が一瞬見えるちらつきを防ぐ）。セレクタは
     :root[data-hub-theme] を付けて詳細度を上げ、各ツールのCSSより
     後から読み込まれたり、ダーク用の上書きがあっても必ず勝つようにする。
   ・外部入力（共有コード・バックアップのインポート）は必ず
     normalizeTheme() を通す。色は #RRGGBB のみ、列挙値は許可リストのみ。
   ================================================================ */
import { resolveSkyTheme, getSkyThemeMode } from './state.js';
import { setFx } from './theme-fx.js';

import { rgba } from './theme/color.js';
import { FONTS, BASE_THEME, normalizeTheme } from './theme/model.js';
import { schemeFor, derivePalette } from './theme/palette.js';
import { buildCss } from './theme/css.js';
import {
  THEME_KEY, THEME_CSS_KEY, loadState, saveState, getActiveTheme, isThemeActive, removeFavoriteEntry,
} from './theme/store.js';
import { wallpaperSupported, getWallpaperUrl, pruneWallpapers } from './theme/wallpaper.js';

/* ── 公開API: 各層の実装をそのまま再公開する（呼び出し側の互換を保つ） ── */
export { THEME_KEY, THEME_CSS_KEY, MAX_FAVORITES } from './theme/store.js';
export {
  getActiveTheme, getFavorites, isThemeActive, addFavorite, renameFavorite,
  exportThemeCode, importThemeCode,
} from './theme/store.js';
export {
  wallpaperSupported, wipeWallpapers, saveWallpaperFile, getWallpaperUrl, pruneWallpapers,
} from './theme/wallpaper.js';
export {
  isHex, hexToRgb, rgbToHsl, hsl, hexHue,
} from './theme/color.js';
export {
  RADIUS, CARDS, FX_KINDS, FORCES, FONTS, BASE_THEME, normalizeTheme, sameLook, PRESETS, randomTheme,
} from './theme/model.js';
export { schemeFor, derivePalette } from './theme/palette.js';
export { buildCss } from './theme/css.js';

const STYLE_ID = 'hub-theme-style';
const FONT_LINK_ID = 'hub-theme-font';

/* ================================================================
   適用
   ================================================================ */
let styleEl = null;
let wpEl = null;
let wpDimEl = null;
let wpToken = 0;

function ensureStyleEl() {
  if (styleEl && document.head.contains(styleEl)) return styleEl;
  styleEl = document.getElementById(STYLE_ID);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ID;
    document.head.appendChild(styleEl);
  }
  return styleEl;
}
function ensureWallpaperLayer() {
  if (wpEl && document.body.contains(wpEl)) return;
  wpEl = document.createElement('div');
  wpEl.id = 'hub-wallpaper';
  wpEl.setAttribute('aria-hidden', 'true');
  wpDimEl = document.createElement('div');
  wpDimEl.className = 'hub-wallpaper-dim';
  wpEl.appendChild(wpDimEl);
  document.body.insertBefore(wpEl, document.body.firstChild);
}

function applyFont(theme) {
  const href = FONTS[theme.font] && FONTS[theme.font].href;
  let link = document.getElementById(FONT_LINK_ID);
  if (!href) { if (link) link.remove(); return; }
  if (!link) {
    link = document.createElement('link');
    link.id = FONT_LINK_ID;
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }
  if (link.getAttribute('href') !== href) link.setAttribute('href', href);
}

async function applyWallpaper(theme, p) {
  const token = ++wpToken;
  if (!theme.wp || !wallpaperSupported()) {
    if (wpEl) { wpEl.classList.remove('on'); wpEl.style.backgroundImage = ''; }
    return;
  }
  ensureWallpaperLayer();
  let url = null;
  try { url = await getWallpaperUrl(theme.wp); } catch (_) { url = null; }
  if (token !== wpToken) return; // 後から別の適用が走った
  if (!url) { wpEl.classList.remove('on'); return; }
  wpEl.style.backgroundImage = `url("${url}")`;
  wpEl.style.filter = theme.wpBlur ? `blur(${theme.wpBlur}px)` : '';
  wpEl.style.transform = theme.wpBlur ? 'scale(1.08)' : '';
  wpDimEl.style.background = rgba(p.bg, theme.wpDim / 100);
  wpEl.classList.add('on');
}

// 描画前スクリプト用のキャッシュ(localStorage)は、色のスライダーをドラッグ中に毎フレーム
// 書き換えると無駄が大きいので、操作が落ち着いてから1回だけ書く（画面への反映は即時）。
let cacheTimer = 0;
function scheduleCacheWrite() {
  clearTimeout(cacheTimer);
  cacheTimer = setTimeout(writeCacheNow, 350);
}
function writeCacheNow() {
  cacheTimer = 0;
  const theme = getActiveTheme();
  if (!theme) return;
  try {
    const scheme = schemeFor(theme);
    const fixed = theme.bg || theme.force ? scheme : null;
    // 明るさ固定のテーマは、使う方のCSSだけを保存する（同じものを2つ持たない）
    const cache = { fixed, card: theme.card, font: FONTS[theme.font] ? FONTS[theme.font].href : null };
    if (fixed) cache[fixed] = buildCss(theme, fixed);
    else { cache.light = buildCss(theme, 'light'); cache.dark = buildCss(theme, 'dark'); }
    localStorage.setItem(THEME_CSS_KEY, JSON.stringify(cache));
  } catch (_) { /* 容量不足など。次回はちらつきが出るだけ */ }
}

let applying = false;
/** 保存されている有効なテーマを画面へ反映する（無ければ標準に戻す）。何度呼んでも安全 */
export function applyTheme() {
  if (applying) return;
  applying = true;
  try {
    const html = document.documentElement;
    const theme = getActiveTheme();
    if (!theme) {
      const el = document.getElementById(STYLE_ID);
      if (el) el.textContent = '';
      ['data-hub-theme', 'data-hub-card'].forEach(a => html.removeAttribute(a));
      const link = document.getElementById(FONT_LINK_ID);
      if (link) link.remove();
      if (wpEl) wpEl.classList.remove('on');
      wpToken++;
      setFx('none');
      clearTimeout(cacheTimer); cacheTimer = 0;
      try { localStorage.removeItem(THEME_CSS_KEY); } catch (_) { /* noop */ }
      // 標準に戻す: ライト/ダーク/システムの設定に従った明るさへ
      const mode = getSkyThemeMode();
      const std = resolveSkyTheme(mode === 'system' ? null : mode);
      if (html.getAttribute('data-theme') !== std) html.setAttribute('data-theme', std);
      return;
    }
    const scheme = schemeFor(theme);
    if (html.getAttribute('data-theme') !== scheme) html.setAttribute('data-theme', scheme);
    ensureStyleEl().textContent = buildCss(theme, scheme);
    html.setAttribute('data-hub-theme', 'on');
    html.setAttribute('data-hub-card', theme.card);
    applyFont(theme);

    const p = derivePalette(theme, scheme);
    applyWallpaper(theme, p);
    setFx(theme.fx, { dark: p.dark, accent: p.accent, accent2: p.a2, light: p.accentLight });

    scheduleCacheWrite();
  } finally {
    applying = false;
  }
}

/* ================================================================
   操作の合成（保存 → 即適用 / お気に入り削除 → 壁紙掃除）
   ================================================================ */
/** 有効なテーマを保存して画面へ反映する。null を渡すとテーマを外す */
export function setActiveTheme(theme) {
  const st = loadState();
  st.active = theme ? normalizeTheme(theme) : null;
  saveState(st);
  applyTheme();
}

/** お気に入りを外し、参照されなくなった壁紙も掃除する */
export function removeFavorite(id) {
  removeFavoriteEntry(id);
  pruneWallpapers();
}

const DEFAULT_THEME_SEEDED_KEY = 'sky_hub_default_theme_seeded_v1';
// 初回起動時だけ、群青（ウルトラマリン）の既定テーマを自動適用する。
// 一度フラグを立てた後は、ユーザーがテーマを外しても再適用しない。
function seedDefaultThemeIfNeeded() {
  let seeded = false;
  try { seeded = localStorage.getItem(DEFAULT_THEME_SEEDED_KEY) === '1'; } catch (_) { /* noop */ }
  // 旧既定テーマ（インディゴ #3F51B5）が保存されている場合は、フラグ済みでも新既定色へ移行する
  let legacy = false;
  try {
    const raw = JSON.parse(localStorage.getItem(THEME_KEY));
    legacy = !!(raw && raw.active && String(raw.active.accent || '').toUpperCase() === '#3F51B5');
  } catch (_) { /* noop */ }
  if (seeded && !legacy) return;
  try {
    const st = loadState();
    if (!st.active) {
      st.active = normalizeTheme({ ...BASE_THEME });
      saveState(st);
    }
    localStorage.setItem(DEFAULT_THEME_SEEDED_KEY, '1');
  } catch (_) { /* 容量不足等では既定CSSのまま */ }
}

/** 起動時に1回呼ぶ。以後は ライト/ダーク切替・システム設定の変化にも追従する */
export function initTheme() {
  seedDefaultThemeIfNeeded();
  applyTheme();
  addEventListener('pagehide', () => { if (cacheTimer) { clearTimeout(cacheTimer); writeCacheNow(); } });
  // 既存の「テーマ切替」(ライト/ダーク/システム)が data-theme を書き換えたら、配色を作り直す
  new MutationObserver(() => { if (isThemeActive()) applyTheme(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  // システムの明るさが変わった時（「システム」設定の時だけ意味がある）
  try {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (getSkyThemeMode() !== 'system') return;
      const mode = resolveSkyTheme(null);
      if (document.documentElement.getAttribute('data-theme') !== mode && !(getActiveTheme() && (getActiveTheme().bg || getActiveTheme().force))) {
        document.documentElement.setAttribute('data-theme', mode);
      }
    });
  } catch (_) { /* 古いブラウザ */ }
}
