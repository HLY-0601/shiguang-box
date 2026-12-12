/* ================================================================
   「他のツール」引き出し。一覧は全サイト共通の site-links.json
   （js/site-links.js）から取得して描画する。ハブ内にあるツールは#/ハッシュ
   リンク（SPA内遷移）、無いものは外部URL。現在開いているツールの強調表示は無い。
   ================================================================ */
import { CURRENT_LANG, escapeHtml } from '../i18n.js';
import { zhTr } from '../i18n-zh.js';
import { navigate } from '../router.js';
import { initSiteLinks, refreshSiteLinks, getSiteLinks, siteLinkHref, siteLinkName, getReorderGroups, setToolOrder, isToolOrderCustom, TOOLS_ORDER_KEY } from '../site-links.js';
import { attachReorder } from './reorder-list.js';
import { refreshToLatest } from '../refresh.js';
import { versionBlockHtml, checkForUpdate, openChangelog, onUpdateChanged } from '../app-update.js';

let siteLinksStarted = false;

function t(ja, en) { return CURRENT_LANG === 'en' ? en : (CURRENT_LANG === 'zh' ? zhTr(ja) : ja); }

function ensureDom() {
  if (document.getElementById('toolsDrawerPanel')) return;
  const overlay = document.createElement('div');
  overlay.className = 'pf-drawer-overlay';
  overlay.id = 'toolsDrawerOverlay';
  overlay.addEventListener('click', close);
  document.body.appendChild(overlay);

  const drawer = document.createElement('aside');
  drawer.className = 'pf-drawer';
  drawer.id = 'toolsDrawerPanel';
  drawer.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
      <div class="pf-drawer-label"><svg class="inline-icon" width="20" height="20"><use href="#i-menu"/></svg> ${t('関連ツール', 'Related Tools')}</div>
      <button type="button" class="modal-close-btn" id="toolsDrawerCloseBtn" style="position:static;"><svg class="inline-icon" width="14" height="14"><use href="#i-close"/></svg></button>
    </div>
    <div class="pf-drawer-nav js-tools-nav"></div>`;
  document.body.appendChild(drawer);
  document.getElementById('toolsDrawerCloseBtn').addEventListener('click', close);
  renderNav();
}

// 起動時に1回だけ呼ぶ（site-dock.jsのrender()から）。キャッシュ済みの一覧を読み込み、
// 裏で最新を取得して端末に保存する（引き出しを開いていれば描画し直す）。
export function init() {
  if (siteLinksStarted) return;
  siteLinksStarted = true;
  initSiteLinks();
  refreshSiteLinks().then(changed => { if (changed) renderNav(); }).catch(() => renderNav());
  onUpdateChanged(renderNav); // 确认到新版时，底部的版本栏跟着换
  checkForUpdate();           // 启动时确认一次（30 分钟内不重复）
  window.addEventListener('storage', e => { if (e.key === TOOLS_ORDER_KEY || e.key === null) renderNav(); });
}

// 一覧の描画先は .js-tools-nav すべて（引き出し＋ワイド画面の左サイドパネル）
export function renderNav() {
  document.querySelectorAll('.js-tools-nav').forEach(nav => { if (nav.dataset.reordering !== '1') renderNavInto(nav); });
}

function linkHtml(s) {
  const { href, hubRoute } = siteLinkHref(s);
  return `<a class="pf-drawer-link${s.child ? ' is-child' : ''}" href="${href}" data-hub-route="${hubRoute}">
      <svg class="inline-icon" width="19" height="19"><use href="#${s.icon}"/></svg>
      ${s.badgeTest ? `<span class="pf-drawer-badge-test">${t('test', 'test')}</span>` : ''} ${escapeHtml(siteLinkName(s, CURRENT_LANG))}
    </a>`;
}

// 🧪 test印のツールは一覧の最後にまとめ、見出しを押すと折りたためる（引き出しと左パネルで共通の設定。端末ごと）
const TEST_COLLAPSED_KEY = 'sky_tools_test_collapsed';
function testCollapsed() { try { return localStorage.getItem(TEST_COLLAPSED_KEY) === '1'; } catch (e) { return false; } }
function testGroupHtml(list) {
  if (!list.length) return '';
  const collapsed = testCollapsed();
  return `<div class="pf-drawer-test${collapsed ? ' is-collapsed' : ''}">
      <button type="button" class="pf-drawer-test-toggle js-test-toggle" aria-expanded="${!collapsed}">
        <span>${t('テスト中のツール', 'Tools in testing')}</span><span class="pf-drawer-test-count">${list.length}</span>
        <svg class="inline-icon pf-drawer-test-chev" width="15" height="15" aria-hidden="true"><use href="#i-chevron-down"/></svg>
      </button>
      <div class="pf-drawer-test-list">${list.map(linkHtml).join('')}</div>
    </div>`;
}

function renderNavInto(nav) {
  const links = getSiteLinks();
  if (!links) {
    nav.innerHTML = `<p style="font-size:12px;color:var(--hub-text-2);padding:4px 12px;">${t('ツール一覧を読み込めませんでした', 'Could not load the tool list')}</p>`;
    return;
  }
  nav.innerHTML = `
    <div class="pf-drawer-head-row"><button type="button" class="hub-search-open js-hub-search">
      <svg class="inline-icon" width="17" height="17"><use href="#i-search"/></svg><span>${t('まとめてさがす', 'Search everything')}</span>
    </button><button type="button" class="pf-reorder-open js-tools-reorder"><svg class="inline-icon" width="16" height="16" aria-hidden="true"><use href="#i-arrow-up-down"/></svg><span>${t('並び替え', 'Reorder')}</span></button></div>` + links.filter(s => !s.badgeTest || s.child).map(linkHtml).join('') + testGroupHtml(links.filter(s => s.badgeTest && !s.child)) + `
    ${versionBlockHtml()}`;
  nav.querySelector('.js-test-toggle')?.addEventListener('click', () => {
    const next = !testCollapsed();
    try { localStorage.setItem(TEST_COLLAPSED_KEY, next ? '1' : '0'); } catch (e) { /* noop */ }
    // 引き出しと左パネルの両方へ同じ状態を反映する（描き直さずにクラスだけ切り替える）
    document.querySelectorAll('.pf-drawer-test').forEach(g => {
      g.classList.toggle('is-collapsed', next);
      g.querySelector('.js-test-toggle')?.setAttribute('aria-expanded', String(!next));
    });
  });
  nav.querySelector('.js-tools-reorder')?.addEventListener('click', () => {
    nav.dataset.reordering = '1'; renderReorderInto(nav);
    nav.querySelector('.js-reorder-done')?.focus({ preventScroll: true });
  });
  nav.querySelector('.js-hub-search').addEventListener('click', () => {
    close();
    import('./search-modal.js').then(m => m.open());
  });
  nav.querySelector('.js-hub-refresh')?.addEventListener('click', e => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.lastChild.textContent = ` ${t('更新しています…', 'Updating…')}`;
    refreshToLatest();
  });
  nav.querySelector('.js-hub-recheck')?.addEventListener('click', () => checkForUpdate(true));
  nav.querySelectorAll('[data-open-changelog]').forEach(b => b.addEventListener('click', () => {
    close();
    openChangelog();
  }));
  nav.querySelectorAll('a[data-hub-route]').forEach(a => {
    const route = a.dataset.hubRoute;
    if (!route) return;
    a.addEventListener('click', e => {
      e.preventDefault();
      navigate(route.replace(/^#\//, ''), '');
      close();
    });
  });
}

function reorderRowHtml(group) {
  const name = siteLinkName(group.tool, CURRENT_LANG);
  const kids = group.children.map(child => siteLinkName(child, CURRENT_LANG));
  return `<li class="pf-reorder-row" data-reorder-id="${escapeHtml(group.id)}">
    <span class="pf-reorder-grip" data-reorder-handle aria-hidden="true"><svg class="inline-icon" width="18" height="18"><use href="#i-grip"/></svg></span>
    <svg class="inline-icon pf-reorder-icon" width="18" height="18" aria-hidden="true"><use href="#${escapeHtml(group.tool.icon)}"/></svg>
    <span class="pf-reorder-name">${escapeHtml(name)}${kids.length ? `<small>${escapeHtml(t('兄弟機能も一緒', 'with related tools'))}</small>` : ''}</span>
    <button type="button" class="pf-reorder-move" data-reorder-move="up" aria-label="${escapeHtml(t(`${name}を上へ`, `Move ${name} up`))}"><svg class="inline-icon" width="15" height="15"><use href="#i-chevron-up"/></svg></button>
    <button type="button" class="pf-reorder-move" data-reorder-move="down" aria-label="${escapeHtml(t(`${name}を下へ`, `Move ${name} down`))}"><svg class="inline-icon" width="15" height="15"><use href="#i-chevron-down"/></svg></button></li>`;
}

function renderReorderInto(nav) {
  nav._reorder?.destroy();
  const groups = getReorderGroups();
  // 工具表还没取到时（刚打开就点排序）先取，取到再画
  if (!groups.length) {
    refreshSiteLinks().then(() => { if (nav.dataset.reordering === '1') renderReorderInto(nav); }).catch(() => {});
  }
  const hasTest = (getSiteLinks() || []).some(tool => tool.badgeTest && !tool.child);
  nav.innerHTML = `<div class="pf-reorder"><div class="pf-reorder-head"><p class="pf-reorder-title">${t('ツールの並び替え', 'Reorder tools')}</p><button type="button" class="pf-reorder-done js-reorder-done">${t('完了', 'Done')}</button></div>
    <p class="pf-reorder-hint">${t('左のつまみを上下にドラッグするか、矢印で1つずつ動かします。並びはこの端末に保存されます。', 'Drag the handle on the left, or use the arrows to move one step. The order is saved on this device.')}</p>
    <ul class="pf-reorder-list" aria-label="${t('ツールの並び', 'Tool order')}">${groups.map(reorderRowHtml).join('')}</ul>
    ${hasTest ? `<p class="pf-reorder-hint">${t('テスト中のツールは、これまでどおり一覧の最後にまとめて出します。', 'Tools in testing stay grouped at the end of the list.')}</p>` : ''}
    <button type="button" class="pf-reorder-reset js-reorder-reset"${isToolOrderCustom() ? '' : ' disabled'}>${t('最初の並びに戻す', 'Reset to default')}</button></div>`;
  const list = nav.querySelector('.pf-reorder-list');
  const reset = nav.querySelector('.js-reorder-reset');
  nav._reorder = attachReorder(list, { onChange: ids => { setToolOrder(ids); reset.disabled = !isToolOrderCustom(); renderNav(); } });
  nav.querySelector('.js-reorder-done').addEventListener('click', () => exitReorder(nav));
  reset.addEventListener('click', () => { setToolOrder(null); renderReorderInto(nav); renderNav(); nav.querySelector('.js-reorder-reset')?.focus({ preventScroll: true }); });
}

function exitReorder(nav, focus = true) {
  if (nav.dataset.reordering !== '1') return;
  nav._reorder?.destroy(); nav._reorder = null; delete nav.dataset.reordering;
  renderNavInto(nav);
  if (focus) nav.querySelector('.js-tools-reorder')?.focus({ preventScroll: true });
}

export function open() {
  ensureDom();
  checkForUpdate(); // 打开时刷新版本栏（30 分钟内不重复）
  document.getElementById('toolsDrawerOverlay').classList.add('show');
  document.getElementById('toolsDrawerPanel').classList.add('mobile-open');
}

export function close() {
  const nav = document.querySelector('#toolsDrawerPanel .js-tools-nav');
  if (nav) exitReorder(nav, false);
  document.getElementById('toolsDrawerOverlay')?.classList.remove('show');
  document.getElementById('toolsDrawerPanel')?.classList.remove('mobile-open');
}
