/* ================================================================
   ハッシュベースのルーター。tai-info/index.html の showTab()/
   applyHashRoute()/hashchange パターン（<section>の表示切替）を、
   モジュール単位のマウント/アンマウントへ一般化したもの。

   GitHub Pages静的ホスティングにはサーバー側ルーティングが無いため
   pushStateではなくハッシュ方式を採用：どんなURLでも必ずindex.htmlに
   解決し、そこからJSがハッシュを見て正しいビューを組み立てる。

   ── 失敗に強い形 ───────────────────────────────────────────
   ・unmount / title / mount のどれが壊れても、他の画面へ移れるように
     例外はその場で収めて console.error に出すだけにする。
   ・読み込み（動的import）に失敗した時は、やり直せる簡易画面を出す
     （css/chrome.css の .placeholder-view を再利用。新しいCSSは足さない）。
   ・切り替えの世代番号（navSeq）を持ち、遅れて失敗した古い読み込みが
     今の画面を上書きしないようにする。
   ================================================================ */

import { ROUTES, DEFAULT_ROUTE } from './router-registry.js';
import { getStartRoute } from './state.js';
import { CURRENT_LANG } from './i18n.js';
import { animateEnter } from './motion.js';

let appRoot = null;
let currentRoute = null; // { toolKey, sub }
let currentEntry = null; // ROUTES[toolKey]
let navSeq = 0;

export function initRouter(rootEl) {
  appRoot = rootEl;
  window.addEventListener('hashchange', applyRoute);
}

export function startRouter() {
  applyRoute();
}

export function navigate(toolKey, sub) {
  const hash = '#/' + toolKey + (sub ? '/' + sub : '');
  if (location.hash === hash) { applyRoute(); return; }
  location.hash = hash;
}

function parseHashRoute() {
  // 旧サイトのコーデ共有リンク（item/#coord=<code>）は、ハブでは #/item/coord=<code> に読み替える
  if (/^#coord=/.test(location.hash)) history.replaceState(null, '', '#/item/' + location.hash.slice(1));
  const raw = location.hash.replace(/^#\/?/, '');
  const [toolKey, sub] = raw.split('/');
  return { toolKey: toolKey || '', sub: sub || '' };
}

/* ── 壊れた実装が他を巻き込まないための包み ── */
function safeUnmount(entry, route) {
  if (!entry || typeof entry.unmount !== 'function') return;
  try { entry.unmount(); }
  catch (e) { console.error('[router] unmount failed:', route && route.toolKey, e); }
}

function safeTitle(entry, sub, fallback) {
  try { return entry.title ? entry.title(sub) : fallback; }
  catch (e) { console.error('[router] title failed:', e); return fallback; }
}

const ERROR_TEXT = {
  ja: { title: 'ツールを開けませんでした', msg: '読み込みに失敗しました。通信環境を確認して、もう一度お試しください。', retry: '再試行' },
  en: { title: 'Could not open this tool', msg: 'Loading failed. Check your connection and try again.', retry: 'Try again' },
  zh: { title: '无法打开该工具', msg: '加载失败。请检查网络后重试。', retry: '重试' },
};

/** 読み込み失敗時の簡易画面（.placeholder-view は css/chrome.css に既にあるもの） */
function renderError(seq, toolKey) {
  if (!appRoot || seq !== navSeq) return; // 既に別の画面へ移っている
  const t = ERROR_TEXT[CURRENT_LANG] || ERROR_TEXT.ja;
  appRoot.innerHTML = '';
  const view = document.createElement('div');
  view.className = 'placeholder-view';
  const icon = document.createElement('div');
  icon.className = 'placeholder-icon';
  icon.textContent = '⚠️';
  const title = document.createElement('div');
  title.className = 'placeholder-title';
  title.textContent = t.title;
  const msg = document.createElement('div');
  msg.className = 'placeholder-msg';
  msg.textContent = t.msg;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'settings-btn';
  retry.textContent = t.retry;
  retry.style.marginTop = '16px';
  // 読み込みに失敗したモジュールは同じURLだとブラウザ側で再試行されないため、
  // もう一度読み込み直す（ハッシュは残るので同じ画面に戻る）
  retry.addEventListener('click', () => location.reload());
  view.append(icon, title, msg, retry);
  appRoot.appendChild(view);
  document.title = `${t.title} - Voidborn`;
}

function applyRoute() {
  const seq = ++navSeq;
  let { toolKey, sub } = parseHashRoute();
  // 🏠 ハッシュ無しで開いた時だけ、設定した「起動時に開くツール」を使う（以後のURLにも反映する。
  // replaceStateはhashchangeを起こさないので二重マウントにならない）
  if (!toolKey) {
    const start = getStartRoute();
    if (start && ROUTES[start]) {
      toolKey = start; sub = '';
      history.replaceState(null, '', '#/' + start);
    }
  }
  if (!ROUTES[toolKey]) { toolKey = DEFAULT_ROUTE; sub = ''; }
  const entry = ROUTES[toolKey];

  // 同じツールのサブルート再マウント時にも必ずunmount()を通し、
  // グローバルリスナー・タイマーの重複登録（リーク）を防ぐ。
  safeUnmount(currentEntry, currentRoute);
  // ツールを描く外枠（#app-root の子）は、画面を切り替えるたびに新しい空の要素に取り替える。
  // ツールが外枠そのものに付けた処理（addEventListener）は innerHTML='' では消えず、開き直すたびに重なって
  // 1回のタップで2回動く不具合になっていた（精霊ツリー管理の「保留」など。2026-12-02）
  const fresh = appRoot.cloneNode(false); // 子要素も処理も写さない（id・classだけ）
  appRoot.replaceWith(fresh);
  appRoot = fresh;
  // 実際に切り替えた先を先に記録しておく（mount が途中で失敗しても、
  // 次の unmount は「今の画面」に対して呼ばれる）
  currentEntry = entry;
  currentRoute = { toolKey, sub };

  document.title = safeTitle(entry, sub, 'Voidborn');

  let ret;
  try { ret = entry.mount(appRoot, sub); }
  catch (err) {
    console.error('[router] mount threw:', toolKey, err);
    renderError(seq, toolKey);
    return;
  }
  // 遅延ロードのビューは Promise を返す（読み込み失敗を画面に出す）
  if (ret && typeof ret.then === 'function') {
    ret.then(() => { if (seq === navSeq) animateEnter(appRoot); },
      err => { console.error('[router] mount rejected:', toolKey, err); renderError(seq, toolKey); });
  } else {
    animateEnter(appRoot);
  }
}

export function getCurrentRoute() {
  return currentRoute;
}
