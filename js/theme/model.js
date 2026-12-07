/* ================================================================
   theme/model.js — テーマの形（定数・正規化・プリセット）

   外部入力（共有コード・バックアップのインポート）は必ず
   normalizeTheme() を通す。色は #RRGGBB のみ、列挙値は許可リストのみ。
   ================================================================ */
import { clamp, isHex, hsl } from './color.js';

export const RADIUS = { sharp: [6, 4], normal: [16, 10], round: [22, 14], pill: [28, 18] };
export const CARDS = ['soft', 'flat', 'glass'];
export const FX_KINDS = ['none', 'stars', 'petals', 'bubbles', 'fireflies', 'snow'];
export const FORCES = [null, 'light', 'dark'];
export const FONTS = {
  system: { stack: null, href: null },
  gothic: { stack: "'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', -apple-system, BlinkMacSystemFont, sans-serif", href: null },
  rounded: {
    stack: "'Zen Maru Gothic', 'Hiragino Maru Gothic ProN', 'Noto Sans JP', sans-serif",
    href: 'https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@400;500;700&display=swap',
  },
  serif: {
    stack: "'Shippori Mincho', 'Noto Serif JP', 'Hiragino Mincho ProN', 'Yu Mincho', serif",
    href: 'https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@400;500;700&display=swap',
  },
  hand: {
    stack: "'Yomogi', 'Zen Kurenaido', 'Hiragino Maru Gothic ProN', cursive",
    href: 'https://fonts.googleapis.com/css2?family=Yomogi&display=swap',
  },
};

export const BASE_THEME = Object.freeze({
  v: 1, name: '', base: '',
  accent: '#26428B', // 群青
  hue: null,          // 背景の色合い(0-360)。null＝アクセント色に合わせる
  tint: 45,           // 背景に乗せる色の濃さ(0-100)
  bg: null,           // 「好きな色」の背景(#RRGGBB)。指定時は明るさもこの色から決まる
  force: null,        // 明るさの固定: null(切替に従う) / 'light' / 'dark'
  grad: { on: false, shift: -30, angle: 160 },
  card: 'soft', radius: 'normal', font: 'system', fx: 'none',
  wp: null, wpDim: 35, wpBlur: 0,
});

export const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d);

/** 外部から来た値（保存データ・共有コード・バックアップ）を安全な形に整える */
export function normalizeTheme(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const g = r.grad && typeof r.grad === 'object' ? r.grad : {};
  const B = BASE_THEME;
  return {
    v: 1,
    name: typeof r.name === 'string' ? r.name.slice(0, 24) : '',
    base: typeof r.base === 'string' && /^[a-z0-9_-]{0,24}$/.test(r.base) ? r.base : '',
    accent: isHex(r.accent) ? r.accent.toUpperCase() : B.accent,
    hue: r.hue === null || r.hue === undefined ? null : num(r.hue, 0, 360, null),
    tint: num(r.tint, 0, 100, B.tint),
    bg: isHex(r.bg) ? r.bg.toUpperCase() : null,
    force: FORCES.includes(r.force) ? r.force : null,
    grad: {
      on: !!g.on,
      shift: num(g.shift, -120, 120, B.grad.shift),
      angle: num(g.angle, 0, 360, B.grad.angle),
    },
    card: CARDS.includes(r.card) ? r.card : B.card,
    radius: Object.prototype.hasOwnProperty.call(RADIUS, r.radius) ? r.radius : B.radius,
    font: Object.prototype.hasOwnProperty.call(FONTS, r.font) ? r.font : B.font,
    fx: FX_KINDS.includes(r.fx) ? r.fx : B.fx,
    wp: typeof r.wp === 'string' && /^[a-z0-9_-]{1,40}$/i.test(r.wp) ? r.wp : null,
    wpDim: num(r.wpDim, 0, 85, B.wpDim),
    wpBlur: num(r.wpBlur, 0, 24, B.wpBlur),
  };
}

/** 見た目に関わる項目だけで同じかどうか（名前・ベース名は無視）。プリセットの選択表示に使う */
export function sameLook(a, b) {
  if (!a || !b) return !a && !b;
  const strip = t => { const n = normalizeTheme(t); n.name = ''; n.base = ''; return JSON.stringify(n); };
  return strip(a) === strip(b);
}

/* ── プリセット（着せ替えの見本） ── */
const P = (id, ja, en, t) => ({ id, ja, en, theme: normalizeTheme({ ...t, base: id, name: ja }) });
export const PRESETS = [
  P('sakura', '桜', 'Sakura', { accent: '#E9578A', hue: 340, tint: 55, radius: 'round', fx: 'petals', font: 'rounded' }),
  P('mint', 'ミント', 'Mint', { accent: '#14A37F', hue: 165, tint: 45, radius: 'round', card: 'soft' }),
  P('sunset', '夕焼け', 'Sunset', { accent: '#F2603D', hue: 22, tint: 60, grad: { on: true, shift: -38, angle: 165 }, card: 'glass' }),
  P('lavender', 'ラベンダー', 'Lavender', { accent: '#8466E8', hue: 265, tint: 50, radius: 'round', grad: { on: true, shift: 28, angle: 150 } }),
  P('lemon', 'レモンスカッシュ', 'Lemon Soda', { accent: '#D9A000', hue: 50, tint: 55, card: 'flat', radius: 'pill' }),
  P('ocean', '海', 'Ocean', { accent: '#1E88E5', hue: 205, tint: 50, grad: { on: true, shift: 24, angle: 170 }, fx: 'bubbles' }),
  P('forest', '森', 'Forest', { accent: '#2F9E5B', hue: 140, tint: 45, fx: 'fireflies', font: 'serif' }),
  P('night', '夜空', 'Night Sky', { accent: '#7F86FF', hue: 240, tint: 75, force: 'dark', grad: { on: true, shift: 34, angle: 170 }, fx: 'stars', card: 'glass' }),
  P('milktea', 'ミルクティー', 'Milk Tea', { accent: '#B0794C', hue: 30, tint: 45, radius: 'round', font: 'serif', card: 'flat' }),
  P('neon', 'ネオン', 'Neon', { accent: '#FF2BD6', hue: 300, tint: 80, force: 'dark', radius: 'sharp', fx: 'fireflies', card: 'glass', grad: { on: true, shift: -40, angle: 200 } }),
  P('autumn', '紅葉', 'Autumn', { accent: '#D8532A', hue: 18, tint: 55, fx: 'petals', font: 'serif' }),
  P('winter', '雪', 'Snow', { accent: '#4A86C5', hue: 210, tint: 30, force: 'light', fx: 'snow', card: 'glass', radius: 'round' }),
  P('gold', '黄金', 'Golden', { accent: '#D4A02C', hue: 42, tint: 55, force: 'dark', fx: 'stars', font: 'serif', radius: 'sharp' }),
  P('mono', 'モノクロ', 'Mono', { accent: '#6B7280', hue: 220, tint: 5, card: 'flat', radius: 'sharp', font: 'gothic' }),
];

/** おまかせ生成: 調和する色の組み合わせをランダムに作る */
export function randomTheme() {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const hue = Math.floor(Math.random() * 360);
  const accent = hsl(hue + (Math.random() < 0.5 ? 0 : 18), 0.6 + Math.random() * 0.25, 0.48 + Math.random() * 0.08);
  return normalizeTheme({
    accent, hue, tint: 30 + Math.floor(Math.random() * 45),
    force: Math.random() < 0.3 ? 'dark' : null,
    grad: { on: Math.random() < 0.55, shift: pick([-40, -28, 28, 40]), angle: pick([135, 160, 180, 200]) },
    card: pick(['soft', 'glass', 'flat']), radius: pick(['normal', 'round', 'round', 'pill']),
    font: pick(['system', 'rounded', 'serif']), fx: pick(['none', 'none', 'stars', 'petals', 'bubbles', 'fireflies']),
    name: '',
  });
}
