/* ================================================================
   起動処理：テーマ初期化・アイコンスプライト注入・chromeマウント・
   router.start()。

   各段は step() で隔離する。どれか1つが投げても、その段だけ
   console.error に残して次の段へ進む（1つの失敗で画面が丸ごと
   出なくなるのを避ける）。
   ================================================================ */
import { applyThemeToDOM, resolveSkyTheme, getSkyThemeMode, pfDisplayName, ensureProfilesInit, getActiveProfileId, applyProfileTint, ACTIVE_PROFILE_KEY, SKY_THEME_KEY } from './state.js';
import { injectIconSprite } from './icon-sprite.js';
import { initRouter, startRouter } from './router.js';
import { initShortcuts } from './shortcuts.js';
import * as siteDock from './chrome/site-dock.js';
import * as sidePanels from './chrome/side-panels.js';
import { initTheme } from './theme.js';
import { initSheetEngine } from './sheet-engine.js';
import { showRefreshedToastIfNeeded } from './refresh.js';
import { CURRENT_LANG, pickLang } from './i18n.js';
import { initButtonFeedback } from './motion.js';
import { CHANGELOG } from './changelog-data.js';

/** 起動の1段を実行する。失敗しても記録だけして次へ進む */
function step(name, fn) {
  try { return fn(); }
  catch (e) { console.error('[app] init step failed:', name, e); return undefined; }
}

// 🩹 applyThemeToDOM(isDark)は真偽値を受け取る（'light'/'dark'の文字列をそのまま
// 渡すと、'light'も空でない文字列なので常にtruthy判定され、常にダークになって
// しまうバグがあった。resolveSkyTheme()の返り値は必ず==='dark'で真偽値化すること
// ——state.jsのtoggleTheme()と同じ規約）
const syncStandardTheme = () => applyThemeToDOM(resolveSkyTheme(getSkyThemeMode() === 'system' ? null : getSkyThemeMode()) === 'dark');

step('theme-dom', syncStandardTheme);
step('icon-sprite', injectIconSprite);
step('theme', initTheme); // 🎨 着せ替え（保存済みなら配色・壁紙・きらめきを反映。ライト/ダーク切替にも追従）
step('shortcuts', initShortcuts);
step('sheet-engine', initSheetEngine); // ボトムシートのドラッグ/フリックで閉じる＋モーダルのフォーカストラップ

step('dock', () => {
  siteDock.render(document.getElementById('dock-root'));
  sidePanels.init(); // ワイド画面: 関連ツール(左端)・ダッシュボード(右端)の常設パネル
  const activeProfile = ensureProfilesInit().find(p => p.id === getActiveProfileId());
  siteDock.refreshProfileLabel(pfDisplayName(activeProfile));
  applyProfileTint(activeProfile && activeProfile.color); // 🎨 起動時、選択中プロフィールのアカウントカラーを反映
});

// 🍎 液态玻璃材质（hyalite 真折射，非 Chromium 自动回退毛玻璃）。
// GitHub Pages は 1ファイル単位で 503 を返すことがある。静的 import にすると
// それだけで起動グラフ全体が落ちて画面が出なくなるため、ここだけ動的 import にして握りつぶす。
step('liquid-glass', () => {
  import('./glass.js').then((m) => m.initGlass()).catch((e) => console.error('[app] liquid glass skipped:', e));
});
step('button-feedback', initButtonFeedback);
step('router-init', () => initRouter(document.getElementById('app-root')));
step('router-start', startRouter);

// 🔁 別タブ・別サイトでの変更に追従する（storageイベントは変更した当のタブでは発火しない）。
//  ・選択中のプロフィールが切り替えられた → このタブの表示・保存先が古くならないよう再読み込み
//  ・プロフィール名/アカウントカラーの編集 → ドックの名前とティントを更新
//  ・テーマ（ライト/ダーク/システム）の変更 → 即座に反映
window.addEventListener('storage', (e) => step('storage-sync', () => {
  if (e.key === ACTIVE_PROFILE_KEY) { location.reload(); return; }
  if (e.key === 'skyProfiles_v1') {
    const p = ensureProfilesInit().find(x => x.id === getActiveProfileId());
    siteDock.refreshProfileLabel(pfDisplayName(p));
    applyProfileTint(p && p.color);
  }
  if (e.key === SKY_THEME_KEY) syncStandardTheme();
}));

// 🔔 通知リマインダー: 以前オプトインして通知が許可済みの時だけ、起動時にバックグラウンドの
// チェックを始める（ダッシュボードを一度も開かなくても通知が届くように。許可の新規リクエストは
// 絶対に出さない）。無効・未許可の端末ではevent-dashboard.js自体を読み込まない（起動を重くしない）。
step('event-reminders', () => {
  if (localStorage.getItem('sky_dash_reminder_enabled') === '1' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    import('../features/shared/event-dashboard.js').then(m => m.startRemindersIfEnabled()).catch(() => {});
  }
});

// 🔔 ノマキャン計算機プロの通知（黒シャード発生前／デイリーリセット前）: オン＋許可済みの時だけ、
// 起動時に予約を始める（ハブは1つのタブで全ツールを行き来するため、ツールを開いていなくても届くように）。
step('nomacan-notify', () => {
  const shardOn = localStorage.getItem('sky_shard_notify_enabled') === '1';
  const resetOn = localStorage.getItem('sky_dailyreset_notify_enabled') === '1';
  if ((shardOn || resetOn) && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    import('../features/tai-nomacan-pro/nomacan-pro-notify.js').then(m => m.startIfEnabled()).catch(() => {});
  }
});

// 🔄 関連ツール一覧の「最新の状態に更新」で読み込み直した直後なら、短く知らせる
step('refreshed-toast', () => showRefreshedToastIfNeeded(pickLang('Updated to the latest version', '最新の状態にしました')));

// 📲 Service Worker（オフライン対応・起動の高速化。service-worker.js、stale-while-revalidate方式）。
// 開発中に「更新したのに古い画面が出る」混乱を避けるため、localhost系では ?sw=1 を付けた時だけ登録する。
// 🔁 強制更新：新版公開後は開いている全端末を即座に新版へ切り替える（待たせない）。
//  ・ページ表示/フォーカス/復帰/オンライン復帰のたび＋5分ごとに更新確認し、
//    待機中・インストール中の新 SW があれば即 SKIP_WAITING → 有効化で全ページ再読込。
//  ・版号校验：index 内嵌版号・実行中 changelog 版号と、ネットワーク直行で取った
//    最新 changelog 版号を比べ、古ければキャッシュを消して1回だけ強制再読込
//    （sessionStorage の版号ガードでループ防止）。
step('service-worker', () => {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (isLocal && !/[?&]sw=1\b/.test(location.search)) return;
  let refreshing = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing || !hadController) return;
    refreshing = true;
    window.location.reload();
  });

  const cmpVer = (a, b) => {
    const pa = String(a || '').split('.').map(Number), pb = String(b || '').split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d;
    }
    return 0;
  };
  const forceReloadOnce = async (remoteVersion) => {
    try {
      if (sessionStorage.getItem('voidborn-force-update') === remoteVersion) return;
      sessionStorage.setItem('voidborn-force-update', remoteVersion);
    } catch (e) { /* sessionStorage 不可でも1回は更新する */ }
    try {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith('tai-hub-')).map((n) => caches.delete(n)));
    } catch (e) { /* 消せなくても再読込はする */ }
    if (!refreshing) { refreshing = true; window.location.reload(); }
  };
  let lastVersionCheck = 0;
  const checkVersion = async () => {
    const now = Date.now();
    if (now - lastVersionCheck < 60 * 1000) return;
    lastVersionCheck = now;
    try {
      const res = await fetch('js/changelog-data.js?fresh=' + now, { cache: 'no-store' });
      if (!res.ok) return;
      const m = (await res.text()).match(/version:\s*'([^']+)'/);
      if (!m) return;
      const remote = m[1];
      const embedded = (document.querySelector('meta[name="app-version"]') || {}).content || '';
      const running = (CHANGELOG[0] && CHANGELOG[0].version) || '';
      if (cmpVer(remote, running) > 0 || (embedded && cmpVer(remote, embedded) > 0)) {
        await forceReloadOnce(remote);
      }
    } catch (e) { /* オフライン時は次回確認に任せる */ }
  };

  const registerSw = () => navigator.serviceWorker
    .register('service-worker.js', { updateViaCache: 'none' })
    .then((reg) => {
      const kickWaiting = () => {
        if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      };
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) kickWaiting();
        });
      });
      let lastCheck = 0;
      const checkUpdate = () => {
        const now = Date.now();
        if (now - lastCheck < 10 * 1000) return;
        lastCheck = now;
        kickWaiting();
        reg.update().then(kickWaiting).catch(() => {});
        checkVersion();
      };
      checkUpdate();
      setInterval(checkUpdate, 5 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkUpdate();
      });
      window.addEventListener('focus', checkUpdate);
      window.addEventListener('pageshow', checkUpdate);
      window.addEventListener('online', checkUpdate);
    })
    .catch(err => console.warn('service worker registration failed', err));
  if (document.readyState === 'complete') registerSw();
  else window.addEventListener('load', registerSw);
});
