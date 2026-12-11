/* ================================================================
   📝 更新履历弹窗（对齐 tai-hub 的 changelog-view.js）
   数据：js/changelog-data.js。版本判定与「立即更新」：js/app-update.js。
   打开方式：open()。任何带 data-open-changelog 的按钮都能开（版本栏的「更新履历」）。
   结构：上面是「你的版本」卡片（有新版时变醒目色 + 立即更新），下面按版本新→旧列出，
   可按种类筛选，先出 8 条，「查看更多」继续。
   ================================================================ */
import { CURRENT_LANG, escapeHtml } from '../../js/i18n.js';
import { zhTr } from '../../js/i18n-zh.js';
import { navigate } from '../../js/router.js';
import { ROUTES } from '../../js/router-registry.js';
import { APP_VERSION, compareVersion, changelogList, pendingVersions, checkForUpdate, onUpdateChanged, startUpdate, typeLabel, ensureStyles } from '../../js/app-update.js';

const ZH = {
  '更新履歴': '更新履历',
  '新しいバージョンがあります': '有新版本',
  '今すぐ更新': '立即更新',
  '保存したデータは消えません': '保存的数据不会消失',
  'お使いのバージョン': '你的版本',
  '新しいバージョンが出ると、画面の上端にお知らせが出ます。': '有新版本时，这里会显示提示。',
  '最新です': '已是最新',
  '最新か確かめる': '确认是否最新',
  '確かめています…': '确认中…',
  '開く': '打开',
  'このバージョンの変更': '本版改动',
  '公開済み': '已发布',
  '未反映（更新すると使えます）': '未生效（更新后可用）',
  'すべて': '全部',
  '種類で絞り込む': '按种类筛选',
  'もっと見る': '查看更多',
  '閉じる': '关闭',
  '更新しています…': '更新中…',
  '身長計の新版・「集いの季節」の精霊立ち絵と予告': '身高新版本、汇聚季先祖立绘与预告卡',
  'ネックレス一覧に「集いの季節」の季節パスペンダント（集いのペンダント）を追加しました。あわせて集いの季節のイベント名を一覧の絞り込み・並び順に登録し、シーズン選択が正しく出るようにしました。': '项链图鉴补上了「汇聚季」的季卡吊坠（汇聚吊坠）。同时把汇聚季登记进了活动筛选和季节排序，筛「汇聚季」能正常显示了。',
  '身長計を新しい版（SkyHeight 本体）に差し替えました。QR スクリーンショットの読み取り、初回ガイド、履歴がそのまま使えます。新版にあった初期化エラー（segEnhance 未定義）も直しています。': '身高查询换成新的版本（SkyHeight 本体）：QR 截图识别、首次使用引导、历史都能直接用。新版里有个初始化报错（segEnhance 未声明）也一并修好了。',
  '「集いの季節（Season of Gathering）」の精霊5体の立ち絵を追加しました（ガイド・見習い・森番・斥候・生徒）。プランナーの「攻略図・ノード未入力」の精霊カードにも立ち絵が出ます。': '补齐「汇聚季」5 位先祖的立绘（向导、学员、森林人、斥候、学生）。规划器里「攻略图·节点待录入」的先祖卡也能显示立绘了。',
  'プランナーの四季に「集いの季節」のカードを追加し、公式の予告画像（Beta 36.0）を使っています。日付はまだ出ていないため「テストサーバーで開始済み（Beta 36.0）」と表示します。': '规划器四季里加了「汇聚季」卡片，用的是官方 BETA 36.0 宣传图。正式日期还没公布，所以显示「测试服已开测（Beta 36.0）」。',
  '「幸運の羊マント」を「集いの季節」から旧正月イベント（新春の日々）へ移しました。': '幸运羊披风从「汇聚季」改归春节活动（新春之日）。',
  '動作ページに「声（コール）」「立ち姿（スタンス）」を動作とは別の区画として足しました。声13件・立ち姿14件で、それぞれ所持にチェックできます（動作の達成率には入りません）。': '动作页里把「叫声」和「站姿」拆成独立分区：叫声 13 件、站姿 14 件，各自能勾选所持（不计入动作达成率）。',
  '試作中のツールを絞りました。バッジを残したのは「琴の窓」「インタラクティブマップ」「楽譜メーカー」の3つで、友だちツリー・友だちツリー生成・毎日のチェックリスト・作品管理・シーズン精霊計算機は一覧から外しました。': '精简了「测试中」的工具：徽章只留琴窗、互动地图、乐谱制作 3 个；好友树、先祖好友树生成、每日检查表、创作物管理、季节先祖计算器已从列表下线。',
};
function t(ja, en) {
  if (CURRENT_LANG === 'en') return en;
  if (CURRENT_LANG === 'zh') return ZH[ja] || zhTr(ja) || ja;
  return ja;
}

const TYPES = ['new', 'improve', 'fix', 'remove'];
const FIRST_SHOWN = 8;
const OVERLAY_ID = 'changelogModalOverlay';
let overlayEl = null;
let filter = '';
let showAll = false;
let checkState = '';
let offUpdate = null;

export function open() {
  ensureStyles();
  document.getElementById(OVERLAY_ID)?.remove();
  filter = '';
  showAll = false;
  checkState = '';
  overlayEl = document.createElement('div');
  overlayEl.className = 'modal-overlay';
  overlayEl.id = OVERLAY_ID;
  overlayEl.innerHTML = `<div class="modal-card changelog-card" role="dialog" aria-modal="true" aria-labelledby="changelogTitle">
      <button type="button" class="modal-close-btn" data-act="close" aria-label="${t('閉じる', 'Close')}"><svg class="inline-icon" width="16" height="16"><use href="#i-close"/></svg></button>
      <div class="modal-title" id="changelogTitle">${t('更新履歴', 'Changelog')}</div>
      <div class="changelog-view fun-view"></div>
    </div>`;
  overlayEl.addEventListener('click', (e) => { if (e.target === overlayEl) close(); });
  overlayEl.addEventListener('click', onClick);
  document.body.appendChild(overlayEl);
  if (offUpdate) offUpdate();
  offUpdate = onUpdateChanged(render);
  render();
  requestAnimationFrame(() => overlayEl && overlayEl.classList.add('open'));
  checkForUpdate();
}
export function close() {
  overlayEl?.classList.remove('open');
  if (offUpdate) offUpdate();
  offUpdate = null;
}

function root() { return overlayEl && overlayEl.querySelector('.changelog-view'); }

const WD = ['日', '一', '二', '三', '四', '五', '六'];
function fmtDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return '';
  if (CURRENT_LANG === 'ja') {
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }
  if (CURRENT_LANG === 'zh') return `${+m[1]}年${+m[2]}月${+m[3]}日`;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' });
}

function statusHtml() {
  const pending = pendingVersions();
  if (pending.length) {
    const n = pending.reduce((s, v) => s + (v.items || []).length, 0);
    return `<section class="cl-status is-update" role="status">
      <span class="cl-status-ic" aria-hidden="true"><svg class="inline-icon" width="22" height="22"><use href="#i-sparkle"/></svg></span>
      <div class="cl-status-text">
        <p class="cl-status-title">${t('新しいバージョンがあります', 'A new version is available')}</p>
        <p class="cl-status-sub">Ver.${escapeHtml(pending[0].version)}（${n}）／${t('お使いのバージョン', 'You are on')} Ver.${escapeHtml(APP_VERSION)}</p>
      </div>
      <button type="button" class="cl-update-btn" data-act="update"><svg class="inline-icon" width="16" height="16"><use href="#i-sync"/></svg>${t('今すぐ更新', 'Update now')}</button>
      <p class="cl-status-note">${t('保存したデータは消えません', 'Your saved data is kept')}</p>
    </section>`;
  }
  const checkLabel = checkState === 'checking' ? t('確かめています…', 'Checking…') : checkState === 'done' ? t('最新です', 'Up to date') : t('最新か確かめる', 'Check for updates');
  return `<section class="cl-status">
    <span class="cl-status-ic" aria-hidden="true"><svg class="inline-icon" width="20" height="20"><use href="#i-check"/></svg></span>
    <div class="cl-status-text">
      <p class="cl-status-title">${t('お使いのバージョン', 'Your version')} <span class="cl-ver">Ver.${escapeHtml(APP_VERSION)}</span></p>
      <p class="cl-status-sub">${t('新しいバージョンが出ると、画面の上端にお知らせが出ます。', 'A new version appears here when it ships.')}</p>
    </div>
    <button type="button" class="fun-btn small" data-act="check"${checkState === 'checking' ? ' disabled' : ''}><svg class="inline-icon" width="13" height="13"><use href="#i-sync"/></svg>${checkLabel}</button>
  </section>`;
}

function itemHtml(i) {
  const route = i.route && ROUTES[i.route] && i.route !== 'changelog' ? i.route : '';
  return `<li class="cl-item">
    <span class="cl-badge is-${escapeHtml(TYPES.includes(i.type) ? i.type : 'improve')}">${escapeHtml(typeLabel(i.type))}</span>
    <span class="cl-item-text">${escapeHtml(t(i.ja, i.en || i.ja))}</span>
    ${route ? `<button type="button" class="cl-open" data-act="open" data-route="${escapeHtml(route)}"${i.sub ? ` data-sub="${escapeHtml(i.sub)}"` : ''}>${t('開く', 'Open')}<svg class="inline-icon" width="12" height="12"><use href="#i-chevron-right"/></svg></button>` : ''}
  </li>`;
}

function versionHtml(v) {
  const items = (v.items || []).filter((i) => !filter || i.type === filter);
  if (!items.length) return '';
  const isCurrent = v.version === APP_VERSION;
  const isPending = compareVersion(v.version, APP_VERSION) > 0;
  return `<article class="cl-ver-card${isPending ? ' is-pending' : ''}${isCurrent ? ' is-current' : ''}">
    <header class="cl-ver-head">
      <time class="cl-ver-date" datetime="${escapeHtml(v.date || '')}">${escapeHtml(fmtDate(v.date))}</time>
      <span class="cl-tag${isPending ? ' is-pending' : isCurrent ? ' is-current' : ''}">${isPending ? t('未反映（更新すると使えます）', 'Not applied yet') : isCurrent ? t('このバージョンの変更', 'This version') : t('公開済み', 'Released')}</span>
      <span class="cl-ver-name">Ver.${escapeHtml(v.version)}</span>
    </header>
    ${v.title ? `<h2 class="cl-ver-title">${escapeHtml(t(v.title.ja, v.title.en || v.title.ja))}</h2>` : ''}
    <ul class="cl-items">${items.map(itemHtml).join('')}</ul>
  </article>`;
}

function render() {
  const r = root();
  if (!r) return;
  const list = changelogList();
  const counts = {};
  list.forEach((v) => (v.items || []).forEach((i) => { counts[i.type] = (counts[i.type] || 0) + 1; }));
  const visible = list.filter((v) => (v.items || []).some((i) => !filter || i.type === filter));
  const shown = showAll ? visible : visible.slice(0, FIRST_SHOWN);
  r.innerHTML = `<div class="cl-wrap">
    ${statusHtml()}
    <div class="fun-chips cl-filter" role="group" aria-label="${t('種類で絞り込む', 'Filter by type')}">
      <button type="button" class="fun-chip${!filter ? ' on' : ''}" data-act="filter" data-type="">${t('すべて', 'All')}</button>
      ${TYPES.filter((k) => counts[k]).map((k) => `<button type="button" class="fun-chip${filter === k ? ' on' : ''}" data-act="filter" data-type="${k}"><span class="cl-dot is-${k}" aria-hidden="true"></span>${escapeHtml(typeLabel(k))}<span class="cl-chip-n">${counts[k]}</span></button>`).join('')}
    </div>
    <div class="cl-list">${shown.map(versionHtml).join('')}</div>
    ${!showAll && visible.length > FIRST_SHOWN ? `<button type="button" class="fun-btn cl-more" data-act="more">${t('もっと見る', 'Show more')}（${visible.length - FIRST_SHOWN}）</button>` : ''}
  </div>`;
}

function onClick(e) {
  const btn = e.target.closest('[data-act]');
  if (!btn || !overlayEl || !overlayEl.contains(btn)) return;
  const act = btn.dataset.act;
  if (act === 'close') { close(); return; }
  if (act === 'filter') { filter = btn.dataset.type || ''; render(); return; }
  if (act === 'more') { showAll = true; render(); return; }
  if (act === 'open') { close(); navigate(btn.dataset.route, btn.dataset.sub || ''); return; }
  if (act === 'update') {
    btn.disabled = true;
    btn.lastChild.textContent = t('更新しています…', 'Updating…');
    startUpdate();
    return;
  }
  if (act === 'check') {
    checkState = 'checking';
    render();
    checkForUpdate(true).then(() => { checkState = 'done'; render(); });
  }
}
