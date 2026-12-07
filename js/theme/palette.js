/* ================================================================
   theme/palette.js — 配色の生成（明るさの決定・トークン一式の算出）

   群青系（hue 200–250）だけは色味をはっきり出す特例を持つ。
   ================================================================ */
import { resolveSkyTheme, getSkyThemeMode } from '../state.js';
import { RADIUS } from './model.js';
import {
  rgbToHsl, hexToRgb, hsl, mix, rgba, clamp,
  lum, contrast, ensureContrast, darkenForWhiteText,
} from './color.js';

export function schemeFor(theme) {
  if (theme.bg) return lum(theme.bg) < 0.18 ? 'dark' : 'light';
  if (theme.force) return theme.force;
  const mode = getSkyThemeMode();
  return resolveSkyTheme(mode === 'system' ? null : mode);
}

export function derivePalette(theme, scheme) {
  const dark = scheme === 'dark';
  const aHsl = rgbToHsl(hexToRgb(theme.accent));
  const tint = theme.tint / 100;

  let bg;
  if (theme.bg) {
    bg = theme.bg;
  } else {
    const h = theme.hue === null ? aHsl.h : theme.hue;
    const ultra = h >= 200 && h <= 250; // 群青系は色味をはっきり出す
    bg = ultra
      ? (dark ? '#12162E' : '#EEF1FA')
      : (dark ? hsl(h, 0.10 + 0.30 * tint, 0.075 + 0.04 * tint) : hsl(h, 0.10 + 0.55 * tint, 0.965 - 0.07 * tint));
  }
  const bgH = rgbToHsl(hexToRgb(bg));
  const ink = dark ? hsl(bgH.h, 0.14, 0.95) : hsl(bgH.h, 0.28, 0.10);
  const card = dark ? mix(bg, '#ffffff', 0.065) : mix(bg, '#ffffff', 0.62);
  const surface2 = dark ? mix(card, '#ffffff', 0.04) : mix(card, bg, 0.5);
  const fill = dark ? mix(bg, '#ffffff', 0.11) : mix(bg, ink, 0.07);
  const text = ink;
  // 文字が載る面（カード・背景・塗り）のどれの上でも読めるようにする
  const faces = [card, bg, fill];
  const text2 = ensureContrast(mix(ink, bg, 0.42), faces, 4.5);
  // 補助文字（ヒント・注記）は読めることを優先して、対比3.2以上を保証する
  const text3 = ensureContrast(mix(ink, bg, 0.6), faces, 3.2);
  const sep = rgba(ink, dark ? 0.16 : 0.12);

  const accent = theme.accent;
  const accentFill = darkenForWhiteText(accent, 3.0);
  const accentSolid = darkenForWhiteText(accent, 4.5);
  const accentInk = ensureContrast(accent, [...faces, mix(card, accent, 0.12)], 4.5);
  const accentBg = rgba(accent, dark ? 0.2 : 0.12);

  const a2 = hsl(aHsl.h + 38, Math.max(aHsl.s * 0.9, 0.35), aHsl.l);
  const accent2Fill = darkenForWhiteText(a2, 3.0);
  const accent2Ink = ensureContrast(a2, [...faces, mix(card, a2, 0.12)], 4.5);
  const accent2Bg = rgba(a2, dark ? 0.2 : 0.12);

  // グラデーションの終点: 背景の色相をずらし、明るさをほんの少し動かす
  let bg2 = bg;
  if (theme.grad.on) {
    bg2 = hsl(bgH.h + theme.grad.shift, clamp(bgH.s * 1.05 + 0.04, 0, 1), clamp(bgH.l + (dark ? 0.035 : -0.035), 0, 1));
  }

  // 金（アクセント）のグラデーション面に載せる文字色: 濃紺か白のうち、面のどちらの端でも読める方
  const accentLight = mix(accent, '#ffffff', 0.38);
  const worst = col => Math.min(contrast(col, accentLight), contrast(col, accentFill));
  const onGold = worst('#1B1B3A') >= worst('#ffffff') ? '#1B1B3A' : '#ffffff';
  // 意味色（エラー赤）は色味を保ったまま、その面で読める濃さにだけ補正する
  const redInk = ensureContrast('#FF3B30', faces, 4.5);

  // 白い文字を載せる大きなカード用の「深い色」。accentSolid（白文字で4.5以上）をさらに暗くした
  // グラデーションの終点と、アクセントの色相を帯びた夜色（暗い面。白文字がいつでも読める）
  const accentDeep = mix(accentSolid, '#000000', 0.38);
  const night1 = hsl(aHsl.h, 0.30, 0.17);
  const night2 = hsl(aHsl.h, 0.34, 0.06);

  const [r, rs] = RADIUS[theme.radius];
  const glassA = theme.card === 'glass';
  return {
    dark, bg, bg2, card, surface2, fill, ink, text, text2, text3, sep,
    accent, accentFill, accentSolid, accentInk, accentBg,
    a2, accent2Fill, accent2Ink, accent2Bg,
    accentLight, onGold, redInk, accentDeep, night1, night2,
    glass: rgba(card, dark ? 0.68 : 0.72),
    // 「ガラス」の質感では、カードの面をやや透かす
    cardSurface: glassA ? rgba(card, dark ? 0.55 : 0.62) : card,
    r, rs,
    shadow: theme.card === 'flat' ? 'none' : (dark ? '0 1px 6px rgba(0,0,0,0.35)' : `0 1px 6px ${rgba(ink, 0.10)}`),
  };
}
