/* ================================================================
   theme/color.js — 色ユーティリティ（HEX/HSL変換・混合・コントラスト補正）

   ここは「数字を扱うだけ」の層。DOM も localStorage も触らない。
   ================================================================ */

export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

export function isHex(c) { return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c); }

export function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
export function toHex({ r, g, b }) {
  return '#' + [r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
}
export function rgbToHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return { h, s, l };
}
export function hslToRgb({ h, s, l }) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}
export function hsl(h, s, l) { return toHex(hslToRgb({ h, s: clamp(s, 0, 1), l: clamp(l, 0, 1) })); }
export function hexHue(hex) { return rgbToHsl(hexToRgb(hex)).h; }

export function lum(hex) {
  const { r, g, b } = hexToRgb(hex);
  const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrast(a, b) {
  const la = lum(a), lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return toHex({ r: A.r + (B.r - A.r) * t, g: A.g + (B.g - A.g) * t, b: A.b + (B.b - A.b) * t });
}
export function rgba(hex, a) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}
// fg の色味はそのままに明度だけを動かし、bgs（文字が載りうる複数の面）のすべてで対比が min 以上に
// なる、元の明度に最も近い値を選ぶ。背景が中間の明るさでも、カード・背景・塗りのどの上でも読める。
// 条件を満たす明度が無い場合は、最も対比が高くなるものを返す。
export function ensureContrast(fg, bgs, min) {
  const list = Array.isArray(bgs) ? bgs : [bgs];
  const h = rgbToHsl(hexToRgb(fg));
  const worst = l => { const col = hsl(h.h, h.s, l); return Math.min(...list.map(b => contrast(col, b))); };
  if (worst(h.l) >= min) return fg;
  let best = null, bestScore = -1, fallback = h.l, fallbackScore = -1;
  for (let k = 0; k <= 100; k++) {
    const l = k / 100;
    const s = worst(l);
    if (s > fallbackScore) { fallbackScore = s; fallback = l; }
    if (s >= min) {
      const d = Math.abs(l - h.l);
      if (best === null || d < bestScore) { best = l; bestScore = d; }
    }
  }
  return hsl(h.h, h.s, best !== null ? best : fallback);
}
// 白い文字を載せても読める（対比 min 以上）まで暗くする
export function darkenForWhiteText(c, min) {
  const h = rgbToHsl(hexToRgb(c));
  let l = h.l;
  for (let i = 0; i < 60 && contrast(hsl(h.h, h.s, l), '#ffffff') < min; i++) l -= 0.015;
  return hsl(h.h, h.s, clamp(l, 0, 1));
}
