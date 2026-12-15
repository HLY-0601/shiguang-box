/* ================================================================
   motion.js — Apple「Designing Fluid Interfaces」(WWDC 2018) 準拠の
   最小スプリング物理ユーティリティ。参照: tai-hub/CLAUDE.md
   「UIの設計方針: Apple Design (Fluid Interfaces)」セクション。

   tai-hubはビルドツールなしのネイティブES Modulesのため、Motion/Framer
   Motion等のnpm依存は追加せず、この1ファイルで完結する自前実装にしている。
   既存のどのファイルからもまだimportされていない、新規UIを作る際に
   使うための土台（=このファイル単体では見た目に何の変化も起きない）。

   ダンピング比(damping)とレスポンス秒数(response)からバネの物理定数
   (剛性stiffness・減衰係数dampingCoef)を導出する式は、Apple/Framer Motion
   が採用しているものと同じ標準的な変換（臨界減衰時にちょうどresponse秒で
   収束するように設計されている）。
   ================================================================ */

// 減衰比1.0=オーバーシュートなしで滑らかに収束（メニュー・フェード等の既定値）。
// 0.8前後=わずかに弾む（フリック・ドラッグ解放などモメンタムがある操作の既定値）。
const DEFAULT_DAMPING = 1.0;
const DEFAULT_RESPONSE = 0.4;

/**
 * バネアニメーションを1本走らせる。中断可能性(interruptibility)が核心：
 * redirect()を呼べば「その瞬間の現在値・現在速度」から新しい目標値へ
 * 継ぎ目なく繋がる（アニメーションを止めて最初からやり直す、をしない）。
 *
 * @param {() => number} getValue 開始時の現在値（＝表示中の値）を読む関数
 * @param {(v: number) => void} setValue 毎フレーム呼ばれる更新関数
 * @param {number} target 目標値
 * @param {{damping?: number, response?: number, velocity?: number, mass?: number, onComplete?: () => void}} opts
 */
export function animateSpring(getValue, setValue, target, opts = {}) {
  const { damping = DEFAULT_DAMPING, response = DEFAULT_RESPONSE, velocity: initialVelocity = 0, mass = 1, onComplete } = opts;
  const omega0 = (2 * Math.PI) / response;
  const stiffness = mass * omega0 * omega0;
  const dampingCoef = 2 * damping * mass * omega0;

  let current = getValue();
  let velocity = initialVelocity;
  let rafId = null;
  let lastTime = null;
  let done = false;

  function tick(now) {
    if (lastTime === null) lastTime = now;
    // タブが背面に回っていた場合等の大きなdtジャンプで暴れないようクランプ
    const dt = Math.min((now - lastTime) / 1000, 1 / 30);
    lastTime = now;

    const force = -stiffness * (current - target) - dampingCoef * velocity;
    velocity += (force / mass) * dt;
    current += velocity * dt;
    setValue(current);

    if (Math.abs(target - current) < 0.01 && Math.abs(velocity) < 0.01) {
      current = target;
      setValue(target);
      done = true;
      if (onComplete) onComplete();
      return;
    }
    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);

  return {
    // 実行中に目標値・初速を差し替える（＝ジェスチャーの再中断・方向転換用）。
    // current/velocityは引き継がれるため「ブチッと切れる」段差が出ない。
    redirect(newTarget, newVelocity) {
      target = newTarget;
      if (typeof newVelocity === 'number') velocity = newVelocity;
      if (done) { done = false; lastTime = null; rafId = requestAnimationFrame(tick); }
    },
    stop() { if (rafId !== null) cancelAnimationFrame(rafId); rafId = null; },
    get current() { return current; },
    get velocity() { return velocity; },
  };
}

/**
 * ドラッグが境界を越えた分だけ効きが弱まる「ラバーバンド」抵抗。
 * 境界のハードクランプ(Math.max/min)の代わりに使う。
 * @param {number} overshoot 境界を越えた量（符号付き、px）
 * @param {number} dimension 抵抗の基準になる長さ（要素の幅/高さ等、px）
 * @param {number} constant 大きいほど強く抵抗する（Appleのデフォルトは0.55）
 */
export function rubberband(overshoot, dimension, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

/**
 * フリック（指を離した瞬間の速度）から、慣性で落ち着く先の位置を予測する。
 * Appleの実装は物理教科書のv²/(2·decel)ではなく指数減衰モデル。
 * @param {number} initialVelocity 解放時点の速度（px/秒）
 * @param {number} decelerationRate 0.998=通常のスクロール感、0.99=キビキビ
 */
export function project(initialVelocity, decelerationRate = 0.998) {
  return ((initialVelocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/**
 * pointermoveの履歴から離脱速度(px/秒)を推定する。「最後の2点」ではなく
 * 直近の短い履歴(既定80ms)から算出し、最後の1フレームのノイズに引っ張られ
 * にくくする。呼び出し側はpointermoveのたびに{t: performance.now(), v: 値}
 * を配列にpushし続け、pointerup時にこの関数へ渡す。
 * @param {{t: number, v: number}[]} history 時系列順の{time, value}履歴
 * @param {number} windowMs 直近何msぶんを速度推定に使うか
 */
export function velocityFromHistory(history, windowMs = 80) {
  if (history.length < 2) return 0;
  const last = history[history.length - 1];
  const cutoff = last.t - windowMs;
  let base = history[0];
  for (let i = history.length - 2; i >= 0; i--) {
    if (history[i].t <= cutoff) { base = history[i]; break; }
    base = history[i];
  }
  const dt = (last.t - base.t) / 1000;
  if (dt <= 0) return 0;
  return (last.v - base.v) / dt;
}

/* ================================================================
   統一動效層（2026-12-15）：anime.js CDN ESM を動的 import し、
   ページ入場・リスト stagger・ボタン feedback・ルート切替を一元化。
   CDN 失敗時は WAAPI フォールバック、それも無ければ無アニメで通常表示。
   prefers-reduced-motion では一切動かさない。
   ================================================================ */
const ANIME_CDN = 'https://cdn.jsdelivr.net/npm/animejs@4/+esm';
/* CDN を待つ上限。これを超えたら今回は WAAPI で即開始する。
   待たせ続けると、内容が一度見えた後に opacity 0 へ戻して再入場する
   「二次入場」のちらつきになる（初回・キャッシュ更新直後に顕著）。
   下層の import 自体は続くので、読み込み終われば次のルートから anime を使う。 */
const ANIME_WAIT_MS = 150;
let animePromise = null;
export function prefersReducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}
function loadAnime() {
  if (!animePromise) {
    animePromise = import(/* @vite-ignore */ ANIME_CDN)
      .then((m) => m.animate || m.default?.animate || null)
      .catch(() => null);
  }
  // 既に読み込み済みなら race は即解決し、タイマーは発火前に捨てられる。
  return Promise.race([
    animePromise,
    new Promise((resolve) => setTimeout(() => resolve(null), ANIME_WAIT_MS)),
  ]);
}
/** hover 系の常駐スタイルを一度だけ注入（色 token は使わず影・変位のみ）。 */
let styleInjected = false;
function injectMotionStyles() {
  if (styleInjected || prefersReducedMotion()) return;
  styleInjected = true;
  const st = document.createElement('style');
  st.id = 'motion-layer-styles';
  st.textContent = `
@media (hover:hover) and (prefers-reduced-motion: no-preference) {
  #app-root .card, #app-root [class*="-card"], #app-root [class*="tile"] {
    transition: transform .35s cubic-bezier(.22,1,.36,1), box-shadow .35s ease;
  }
  #app-root .card:hover, #app-root [class*="-card"]:hover, #app-root [class*="tile"]:hover {
    transform: translateY(-5px);
    box-shadow: 0 14px 34px rgba(30,27,75,.20), 0 3px 10px rgba(30,27,75,.12);
  }
  aside a, aside button, nav a, nav button, .dock-tools a, .dock-tools button {
    transition: transform .28s cubic-bezier(.22,1,.36,1), background-color .28s ease;
  }
  aside a:hover, aside button:hover, nav a:hover, nav button:hover,
  .dock-tools a:hover, .dock-tools button:hover { transform: translateX(7px); }
  button, [role="button"] { transition: transform .18s ease, box-shadow .25s ease; }
  button:hover, [role="button"]:hover { transform: translateY(-1px); }
}`;
  document.head.appendChild(st);
}
/** 数字だけの表示（達成率・件数等）を 0 から数え上げる。 */
function countUp(root) {
  const els = [...root.querySelectorAll('*')].filter((el) =>
    !el.children.length && /^\d{1,6}(\.\d+)?%?$/.test(el.textContent.trim())).slice(0, 40);
  for (const el of els) {
    const raw = el.textContent.trim();
    const pct = raw.endsWith('%');
    const target = parseFloat(raw);
    if (!isFinite(target) || target === 0) continue;
    const dec = (raw.split('.')[1] || '').replace('%', '').length;
    const t0 = performance.now(), dur = 900;
    const step = (now) => {
      if (!el.isConnected) return;
      const k = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      el.textContent = (target * eased).toFixed(dec) + (pct ? '%' : '');
      if (k < 1) requestAnimationFrame(step);
      else el.textContent = raw;
    };
    requestAnimationFrame(step);
  }
}
/* 入場アニメが inline に残す transform の形。これが祖先に残ると
   position:fixed の子孫（モーダル等）の包含ブロックがその祖先になり、
   inset:0 がページ全高に広がってカードが画面外中央に置かれる
   （2026-12-15 精霊ツリー詳細が暗転だけになる不具合）。終了時・
   ユーザー操作時に必ず剥がす。 */
const ENTER_TRANSFORM_RE = /^translateY\([^)]*\) scale\([^)]*\)$/;
let enterSeq = 0;
function clearEnterStyles(els) {
  for (const el of els) {
    if (el.style && ENTER_TRANSFORM_RE.test(el.style.transform)) {
      el.style.transform = '';
      el.style.opacity = '';
    }
  }
}
/** ルート切替後の入場：整页淡入上移 + 子要素 stagger（幅度加大版）。 */
export async function animateEnter(root) {
  if (!root || prefersReducedMotion()) return;
  injectMotionStyles();
  const targets = [...root.querySelectorAll(':scope > *, :scope > * > *')].slice(0, 36);
  if (!targets.length) return;
  countUp(root);
  const animate = await loadAnime();
  if (!root.isConnected) return;
  const seq = ++enterSeq;
  const els = [root, ...targets];
  const anims = [];
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.removeEventListener('pointerdown', interrupt, true);
    if (seq === enterSeq) clearEnterStyles(els);
  };
  /* 入場の途中で触られたら即終了させる。click より先に走るので、
     そのクリックで開くモーダルが変形中の祖先に捕まらない。 */
  const interrupt = () => {
    for (const a of anims) { try { a.cancel(); } catch { /* noop */ } }
    cleanup();
  };
  document.addEventListener('pointerdown', interrupt, true);
  const watch = (a) => {
    if (!a) return;
    anims.push(a);
    const done = a.finished || (typeof a.then === 'function' ? a : null);
    if (done) Promise.resolve(done).then(() => {
      if (anims.every((x) => x === a || x.playState === 'finished' || x.completed)) cleanup();
    }, () => {});
  };
  if (animate) {
    try {
      watch(animate(root, { opacity: [0, 1], translateY: [36, 0], scale: [.985, 1], duration: 620, ease: 'outCubic' }));
      watch(animate(targets, {
        opacity: [0, 1], translateY: [34, 0], scale: [.97, 1],
        duration: 680, delay: (el, i) => 60 + i * 65, ease: 'outBack(1.4)',
      }));
      /* stagger 全体の完了を待つ保険（then が解決しない実装でも剥がす）。 */
      setTimeout(cleanup, 60 + targets.length * 65 + 680 + 120);
      return;
    } catch { /* WAAPI へ */ }
  }
  try {
    watch(root.animate(
      [{ opacity: 0, transform: 'translateY(36px) scale(.985)' }, { opacity: 1, transform: 'none' }],
      { duration: 620, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }));
  } catch { /* noop */ }
  targets.forEach((el, i) => {
    try {
      watch(el.animate(
        [{ opacity: 0, transform: 'translateY(34px) scale(.97)' },
         { opacity: 1, transform: 'translateY(-3px) scale(1.005)', offset: .7 },
         { opacity: 1, transform: 'none' }],
        { duration: 680, delay: 60 + i * 65, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' },
      ));
    } catch { /* 無アニメで通常表示 */ }
  });
  setTimeout(cleanup, 60 + targets.length * 65 + 680 + 120);
}
/** ボタン押下 feedback：深く沈んで回弹（委譲・一度だけ登録）。 */
let feedbackBound = false;
export function initButtonFeedback() {
  if (feedbackBound || prefersReducedMotion()) return;
  feedbackBound = true;
  injectMotionStyles();
  document.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest?.('button, [role="button"], a.card, .dock-item');
    if (!btn || btn.disabled) return;
    try {
      btn.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(.90)', offset: .35 },
         { transform: 'scale(1.05)', offset: .7 }, { transform: 'scale(1)' }],
        { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)' },
      );
    } catch { /* noop */ }
  }, { passive: true });
}
