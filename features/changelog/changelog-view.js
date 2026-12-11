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
  'GitHub Pages の 503 で画面がスピナーのまま止まった時、自動で1回読み直すようにしました（続けて2回まで、正常に開けたら何もしません）。': 'GitHub Pages 返 503 导致页面卡在转圈时，现在会自动重载一次（连续最多 2 次，正常打开就不动作）。',
  'GitHub Pages が1ファイルだけ 503 を返した時に、画面が真っ白のまま止まることがあるのを直しました。ガラス質感の読み込みは失敗しても他の画面を止めないようにし、初回キャッシュは1件ずつ取り直して 503 を再試行します。': '修了 GitHub Pages 偶尔单个文件返回 503 时页面卡在白屏的问题：玻璃质感改成单独加载，失败不影响其他页面；首次缓存改成逐个下载并重试 503。',
  '精霊ツリーの詳しい画面を「季節の交換図」風に見やすくしました。段ごとに残りのコストと進み具合（0/3 など）を出し、ノードにアイテム名を添え、季節パスのノードには ✦ の印を付けています。ハートと季之心のアイコンは実機のアイコンに差し替えました。': '先祖树的详情页改成「季节兑换图」那种排版：每一段显示剩余花费和完成度（0/3 这样），节点下面带物品名，季卡节点右上角标 ✦；爱心和季之心的图标也换成实机图。',
  '楽譜づくりを新版に、精霊ツリーの価格を補正、画面にガラス感': '乐谱制作换新版、先祖树价格修正、界面加玻璃质感',
  '楽譜づくりを作り直しました。ゲームパッドでの演奏と入力、弾いたフレーズの録音、譜面の全画面表示（PDF印刷）、演奏中の画面消灯防止、段落の目印、範囲のコピー・反転・上下反転・移調・繰り返し貼り付け、MIDI（複数楽器）の読み込みに対応しています。これまでの練習記録はそのまま引き継ぎます。': '乐谱制作重做了一版：支持手柄演奏与输入、把弹的乐句录成新曲、谱面全屏（可打印 PDF）、演奏时防止熄屏、段落标记，以及范围的复制、逆转、上下翻转、移调、重复粘贴，还能导入 MIDI（可含多种乐器）。原来的练习记录会继续沿用。',
  '精霊ツリーの価格を47か所直しました（42件のハートのノードにキャンドル3本を追加、Blue Birdの案内人の5件をハート払いに）。ノードのIDは変わっていないので、所持のチェックはそのまま使えます。あわせて「集いの季節」の5体の精霊ツリーを、他の季節と同じ3列の形で足しました（案内人の帽子はキャンドル32＋無料のハート、季節パスのツリーはマスクとマントが各シーズンハート2、ペンダントは無料）。': '修了先祖树里 47 处价格（42 个爱心节点补上 3 根蜡烛，Blue Bird 向导 5 件改成爱心价）。节点 id 没变，勾选进度照样能用。另外把「汇聚季」5 位先祖的树按其他季节同样的三列结构补齐（向导帽子 32 蜡烛 + 免费爱心，季卡树的面具和披风各 2 季之心，吊坠免费）。',
  '画面の一部にガラス風の質感を入れました（下のバー、ポップアップや下から出るシート、ツールの引き出し、トースト）。深色・浅色の両方に対応し、壁紙を自分で設定している時は重ねません。ガラスが使えない環境では従来のすりガラス、動きを減らす設定では不透明のまま表示します。': '界面一部分加了玻璃质感（底部栏、弹窗和从下往上出的面板、工具栏抽屉、提示条）。深浅色都适配，自己设了壁纸时不叠加。不支持玻璃的环境退回原来的毛玻璃，开启减少动态/透明效果时保持不透明。',
  '中国語表示に残っていた短い日本語（今日の目標・お気に入りが空の時の案内・光の翼の説明・ダッシュボードを表示 など20数か所）をまとめて中国語にしました。': '把中文界面里残留的短句日文（今日目标、收藏为空时的提示、光之翼说明、「显示仪表盘」等 20 多处）统一译成中文。',
  'ほしいもの計画で季之心（シーズンハート）を扱えるようにしました。欲しいものに季卡の究極の贈り物を入れると、1件ずつ「あと季之心が何個か」を出し、合計（必要な数と足りない数）もまとめて表示します。所持季之心の入力欄も足しました。': '心愿计划支持季之心了：把季卡终极礼物加进心愿，会逐件显示「还差几颗季之心」，并汇总合计（需要多少、还缺多少）；另外加了「持有季之心」输入框。',
  '中国語表示に残っていた日本語を直しました（カテゴリ名の「〜チェック」→「〜清单」、戻るリンク、アイテム別コストの説明文をまるごと中国語に。通貨の説明には季之心も足しています）。': '清理了中文界面残留的日文：分类名「〜チェック」改成「〜清单」、返回链接、物品成本整段说明都译成中文，货币说明里补上了季之心。',
  'コスト表にシーズンハート、絞り込みを少ない手数に、ツール名を整理': '成本表加入季之心、筛选更省事、工具名整理',
  '累計消費コストに「シーズンハート」を足しました。季節の案内人の「究極の贈り物」（ペンダント・服・楽譜など71件）をシーズンハートの個数で表示し、通貨の絞り込みにも「シーズンハート」を選べます。': '累计消费成本里加入「季之心」：季卡终极礼物（吊坠、衣服、乐谱等 71 件）按季之心个数显示，货币筛选里也能选「季之心」。',
  'これまで「価格不明」「対象外」だった48件の無課金アイテムに、実際の価格を入れました（季節中の季節キャンドル価格・シーズンパスの報酬・精霊ツリーで無料・ロイヤリティクラブのポイントなど）。「価格不明」は残り1件だけです。': '之前标着「价格未知」「不适用」的 48 件免课金物品补上了真实价格（季内季卡蜡烛价、季票奖励、先祖树免费、会员俱乐部点数等）。「价格未知」只剩 1 件。',
  '「課金/無課金」の絞り込みを、無課金の中の通貨（キャンドル・ハート・星のキャンドル・チケット・季節キャンドル・シーズンハート・シーズンパスの報酬・無料）で選べるようにしました。アイテム一覧・カテゴリ・検索の3か所で同じように使えます。': '「付费/免课金」筛选可以再按免课金货币细分（蜡烛、爱心、季节蜡烛、票券、季卡蜡烛、季之心、季票奖励、免费）。物品总览、分类页、搜索三处都能用。',
  'カテゴリ画面の絞り込みを、名前検索と所持の切り替え（すべて／未所持／所持）だけ常に出し、残りは「詳しい絞り込み・並び替え」に畳みました。条件別の達成率は既定で閉じ、精霊ツリー管理のコスト表示は既定で開きます。': '分类页筛选只常驻名称搜索和持有切换（全部/未持有/已持有），其余收进「更多筛选·排序」。条件达成率默认收起，先祖树管理的成本显示默认打开。',
  '「羽トラッカー」を「光の翼管理」に改名しました（URL・保存データ・英語名は変わりません）。': '「羽翼追踪器」改名为「光之翼管理」（网址、存档数据、英文名都没变）。',
  'ツールを開き直した後に1回のタップが2回分に数えられることがあったのを直しました。あわせて、幅320pxほどの画面で精霊同行ツールの所持欄と再訪精霊データベースの「ツリーを管理」の行が横にはみ出さないようにし、再訪精霊データベースの普通の旅の精霊の期間を特別来訪（緑）と区別して灰色で出すようにしました。': '修好了重开工具后一次点击被算成两次的问题。另外，320px 窄屏下先祖同行工具的持有栏、复刻先祖库的「管理树」行不再横向溢出；复刻先祖库里普通旅行先祖的日期改成灰色，与特别来访（绿色）区分。',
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
