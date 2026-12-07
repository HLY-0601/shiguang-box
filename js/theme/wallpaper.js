/* ================================================================
   theme/wallpaper.js — 壁紙（端末の画像。IndexedDBに保存。
   localStorageの容量を圧迫しないため）

   DB 名・ストア名・保存形式（≤1400px / JPEG 0.8）は変えない。
   ================================================================ */
import { loadState } from './store.js';

const DB_NAME = 'sky_hub_theme_db';

function openDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error('no idb')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('wp');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idb(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('wp', mode);
    const objStore = tx.objectStore('wp');
    const req = fn(objStore);
    tx.oncomplete = () => { db.close(); resolve(req && req.result); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

export function wallpaperSupported() { return !!window.indexedDB; }

const wpUrlCache = new Map();

/** 端末に保存した壁紙をすべて消す（「全データを削除」から呼ぶ） */
export function wipeWallpapers() {
  wpUrlCache.forEach(u => URL.revokeObjectURL(u));
  wpUrlCache.clear();
  try { if (window.indexedDB) indexedDB.deleteDatabase(DB_NAME); } catch (_) { /* 何もしない */ }
}

/** 画像ファイルを縮小してJPEGにし、保存したIDを返す */
export async function saveWallpaperFile(file) {
  const bmp = await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
    img.src = url;
  });
  const max = 1400;
  const k = Math.min(1, max / Math.max(bmp.naturalWidth, bmp.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.naturalWidth * k));
  c.height = Math.max(1, Math.round(bmp.naturalHeight * k));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((resolve, reject) => c.toBlob(b => (b ? resolve(b) : reject(new Error('enc'))), 'image/jpeg', 0.8));
  const id = 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await idb('readwrite', s => s.put(blob, id));
  return id;
}

/** 保存済み壁紙の表示用URL（無ければnull）。スタジオのサムネイルにも使う */
export async function getWallpaperUrl(id) {
  if (wpUrlCache.has(id)) return wpUrlCache.get(id);
  const blob = await idb('readonly', s => s.get(id));
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  wpUrlCache.set(id, url);
  return url;
}

// どのテーマ（有効・お気に入り）からも参照されなくなった壁紙を消す
export async function pruneWallpapers() {
  if (!wallpaperSupported()) return;
  try {
    const st = loadState();
    const used = new Set();
    if (st.active && st.active.wp) used.add(st.active.wp);
    st.favs.forEach(f => { if (f.theme.wp) used.add(f.theme.wp); });
    const keys = await idb('readonly', s => s.getAllKeys());
    for (const k of keys || []) {
      if (!used.has(k)) {
        await idb('readwrite', s => s.delete(k));
        const u = wpUrlCache.get(k);
        if (u) { URL.revokeObjectURL(u); wpUrlCache.delete(k); }
      }
    }
  } catch (_) { /* 壁紙が使えない環境では何もしない */ }
}
