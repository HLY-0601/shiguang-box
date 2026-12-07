/* ================================================================
   theme/store.js — 保存データ（有効なテーマ＋お気に入り＋共有コード）

   localStorage のキーとデータ形状は変えない（既存ユーザーのテーマを
   そのまま読めることが最優先）。DOM には触らない。
   ================================================================ */
import { normalizeTheme } from './model.js';

export const THEME_KEY = 'sky_hub_theme_v1';
export const THEME_CSS_KEY = 'sky_hub_theme_css_v2';
export const MAX_FAVORITES = 24;

export function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(THEME_KEY));
    if (raw && typeof raw === 'object') {
      const favs = Array.isArray(raw.favs) ? raw.favs : [];
      // 旧した既定テーマ（インディゴ #3F51B5）だけは引き継がない。新しい既定色に載せ替える。
      const legacy = raw.active && String(raw.active.accent || '').toUpperCase() === '#3F51B5';
      return {
        active: raw.active && !legacy ? normalizeTheme(raw.active) : null,
        favs: favs.filter(f => f && typeof f.id === 'string' && /^[a-z0-9_-]{1,40}$/i.test(f.id))
          .slice(0, MAX_FAVORITES)
          .map(f => ({ id: f.id, name: typeof f.name === 'string' ? f.name.slice(0, 24) : '', theme: normalizeTheme(f.theme) })),
      };
    }
  } catch (_) { /* 破損データは初期状態として扱う */ }
  return { active: null, favs: [] };
}
export function saveState(st) {
  try { localStorage.setItem(THEME_KEY, JSON.stringify(st)); return true; }
  catch (_) { return false; }
}

export function getActiveTheme() { return loadState().active; }
export function getFavorites() { return loadState().favs; }
export function isThemeActive() { return !!loadState().active; }

function newId() { return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

export function addFavorite(name, theme) {
  const st = loadState();
  if (st.favs.length >= MAX_FAVORITES) return null;
  const t = normalizeTheme(theme);
  const nm = (name || '').trim().slice(0, 24) || t.name || 'My Theme';
  t.name = nm;
  const fav = { id: newId(), name: nm, theme: t };
  st.favs.unshift(fav);
  saveState(st);
  return fav;
}
export function renameFavorite(id, name) {
  const st = loadState();
  const f = st.favs.find(x => x.id === id);
  if (!f) return;
  f.name = (name || '').trim().slice(0, 24) || f.name;
  f.theme.name = f.name;
  saveState(st);
}
/** お気に入りから外す（データ側のみ。壁紙の掃除は theme.js 側で行う） */
export function removeFavoriteEntry(id) {
  const st = loadState();
  st.favs = st.favs.filter(x => x.id !== id);
  saveState(st);
}

/* ── 共有コード（壁紙は端末の画像なので含めない） ── */
const CODE_PREFIX = 'skyhub1:';
export function exportThemeCode(theme) {
  const t = normalizeTheme(theme);
  t.wp = null;
  const json = JSON.stringify(t);
  const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return CODE_PREFIX + b64;
}
export function importThemeCode(code) {
  const s = String(code || '').trim();
  if (!s.startsWith(CODE_PREFIX)) return null;
  try {
    const b64 = s.slice(CODE_PREFIX.length).replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(escape(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))));
    return normalizeTheme(JSON.parse(json));
  } catch (_) { return null; }
}
