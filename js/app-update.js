/* ================================================================
   🆕 版本栏 / 更新履历（对齐 tai-hub 2026.12.05 的「版本 ○○ ✓ 最新版です」）
   ・现在的版本 = js/changelog-data.js 的第一条 version（2026.12.05）。
   ・「是否最新」= 带 ?fresh= 重新读一遍同一个文件再比版本（绕过 Service Worker 存着的旧版）。
   ・相关工具列表底部出「版本 / 最新版です / 新版有 / 最新更新 / 更新履歴」，见 js/chrome/tools-drawer.js。
   ・更新履歴弹窗在 features/changelog/changelog-view.js。
   ・「最新更新」用 js/refresh.js 的 refreshToLatest()：清掉存着的旧版再取，用户数据不删。
   不带「页顶横幅」和「启动时自动换版」两步——这两个是 tai-hub 额外的花样，本站在版本栏里手动更新即可。
   ================================================================ */
import { CHANGELOG } from './changelog-data.js';
import { CURRENT_LANG, escapeHtml } from './i18n.js';
import { zhTr } from './i18n-zh.js';
import { refreshToLatest } from './refresh.js';

// 本站新增的界面文案的中文表（字典里没有的补在这里）
const ZH = {
  'バージョン': '版本',
  '最新版です': '最新版',
  '確認中…': '确认中…',
  '確認できませんでした': '没能确认',
  '再確認': '再确认',
  '今すぐ更新': '立即更新',
  '最新に更新': '更新为最新',
  '更新履歴': '更新履历',
  '画面が古いままのときは「最新に更新」を押してください。保存したデータは消えません。': '画面停留在旧状态时请点「更新为最新」。保存的数据不会消失。',
  '新しいバージョンがあります': '有新版本',
  'お使いのバージョン': '你的版本',
  '新しいバージョンが出ると、画面の上端にお知らせが出ます。': '有新版本时，这里会显示提示。',
  '最新です': '已是最新',
  '最新か確かめる': '确认是否最新',
  '確かめています…': '确认中…',
  '今すぐ更新': '立即更新',
  '開く': '打开',
  'このバージョンの変更': '本版改动',
  '公開済み': '已发布',
  '未反映（更新すると使えます）': '未生效（更新后可用）',
  'すべて': '全部',
  '種類で絞り込む': '按种类筛选',
  'もっと見る': '查看更多',
  '新機能': '新功能',
  '改善': '改进',
  '修正': '修复',
  '削除': '删除',
  '更新しています…': '更新中…',
  '閉じる': '关闭',
};
function t(ja, en) {
  if (CURRENT_LANG === 'en') return en;
  if (CURRENT_LANG === 'zh') return ZH[ja] || zhTr(ja) || ja;
  return ja;
}

const TYPES = { new: { ja: '新機能', en: 'New' }, improve: { ja: '改善', en: 'Improved' }, fix: { ja: '修正', en: 'Fixed' }, remove: { ja: '削除', en: 'Removed' } };
export function typeLabel(type) { const l = TYPES[type] || TYPES.improve; return t(l.ja, l.en); }

/** 版号按数字逐段比较（'2026.12.05.10' > '2026.12.05.9'） */
export function compareVersion(a, b) {
  const pa = String(a || '').split('.').map(Number), pb = String(b || '').split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}
export const APP_VERSION = (CHANGELOG[0] && CHANGELOG[0].version) || '';

const CHECK_EVERY = 30 * 60 * 1000;
const STATUS_KEY = 'sky_hub_update_status_at'; // 上次确认的时间（30 分钟内的不重复确认）
let remote = null;      // 线上最新的一版（确认到的时候才填）
let status = '';        // '' | 'checking' | 'latest' | 'stale' | 'error'
let checking = null;
let lastCheck = 0;
const listeners = new Set();
export function onUpdateChanged(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { listeners.forEach((fn) => { try { fn(); } catch (e) { /* noop */ } }); }

/** 比现在这版新的版本（新的在前）。没确认过、没有新版时返回 [] */
export function pendingVersions() {
  if (!remote) return [];
  return remote.filter((v) => v && typeof v.version === 'string' && compareVersion(v.version, APP_VERSION) > 0);
}
export function updateStatus() { return status; }
/** 展示用履历：确认到线上版就用线上那份，否则用同梱的 */
export function changelogList() { return pendingVersions().length ? remote : CHANGELOG; }

/** 样式只注入一次（版本栏 + 更新履历弹窗共用 css/app-update.css） */
const STYLE_ID = 'sgb-app-update-style';
export function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const link = document.createElement('link');
  link.id = STYLE_ID;
  link.rel = 'stylesheet';
  link.href = new URL('../css/app-update.css', import.meta.url).href;
  document.head.appendChild(link);
}

/** 确认线上最新版（force=false 时 30 分钟内不重复确认） */
export function checkForUpdate(force = false) {
  if (checking) return checking;
  if (!force && Date.now() - lastCheck < CHECK_EVERY) return Promise.resolve(pendingVersions());
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(pendingVersions());
  lastCheck = Date.now();
  try { localStorage.setItem(STATUS_KEY, String(lastCheck)); } catch (e) { /* noop */ }
  status = 'checking';
  emit();
  // 每次（或每 30 分钟）换一个查询串，避免模块缓存拿到旧的那份
  const stamp = force ? Date.now() : Math.floor(Date.now() / CHECK_EVERY);
  checking = import(`./changelog-data.js?fresh=${stamp}`)
    .then((m) => {
      if (Array.isArray(m.CHANGELOG)) {
        remote = m.CHANGELOG;
        status = pendingVersions().length ? 'stale' : 'latest';
        emit();
      }
      return pendingVersions();
    })
    .catch(() => { status = 'error'; emit(); return pendingVersions(); })
    .finally(() => { checking = null; });
  return checking;
}

/** 版本栏的 HTML（相关工具列表底部用这个） */
export function versionBlockHtml() {
  ensureStyles();
  const pending = pendingVersions();
  const st = status;
  let statusHtml = '';
  if (st === 'checking') statusHtml = `<span class="hub-ver-status">${t('確認中…', 'Checking…')}</span>`;
  else if (st === 'latest') statusHtml = `<span class="hub-ver-status is-ok"><svg class="inline-icon" width="13" height="13" aria-hidden="true"><use href="#i-check"/></svg>${t('最新版です', 'Up to date')}</span>`;
  else if (st === 'stale') statusHtml = `<span class="hub-ver-status is-warn"><svg class="inline-icon" width="13" height="13" aria-hidden="true"><use href="#i-warning"/></svg>${escapeHtml(`新 Ver.${pending[0].version}`)}</span>`;
  else if (st === 'error') statusHtml = `<span class="hub-ver-status">${t('確認できませんでした', 'Could not check')}</span><button type="button" class="hub-ver-btn js-hub-recheck">${t('再確認', 'Retry')}</button>`;
  return `<div class="hub-refresh${pending.length ? ' has-update' : ''}">
      <p class="hub-ver-line"><span>${t('バージョン', 'Version')} <b>${escapeHtml(APP_VERSION)}</b></span>${statusHtml}</p>
      <div class="hub-ver-actions">
        <button type="button" class="hub-ver-btn${pending.length ? ' is-primary' : ''} js-hub-refresh">
          <svg class="inline-icon" width="14" height="14"><use href="#i-sync"/></svg> ${pending.length ? t('今すぐ更新', 'Update now') : t('最新に更新', 'Refresh')}
        </button>
        <button type="button" class="hub-ver-btn js-hub-changelog" data-open-changelog aria-haspopup="dialog">
          <svg class="inline-icon" width="14" height="14"><use href="#i-edit"/></svg>${t('更新履歴', 'Changelog')}
        </button>
      </div>
      <p class="hub-refresh-hint">${t('画面が古いままのときは「最新に更新」を押してください。保存したデータは消えません。', 'If the page looks out of date, tap Refresh. Your saved data is kept.')}</p>
    </div>`;
}

/** 切到最新版（清缓存 + 重新载入） */
export function startUpdate() { refreshToLatest(); }

/** 打开更新履歴弹窗（点的时候才加载） */
export function openChangelog() {
  import('../features/changelog/changelog-view.js').then((m) => m.open()).catch(() => {});
}
