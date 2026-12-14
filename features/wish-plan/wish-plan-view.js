/* ================================================================
   🎯 ほしいもの計画（#/wish-plan）。アイテム所持管理の「欲しいもの」に入れたアイテムに順番を付け、
   上から順に「今のキャンドルであと何本か」「1日◯本集めると、いつ手に入るか」を並べる。
   期限（季節の終わり・再訪・日々イベント・来訪団の終わり・好きな日）までに全部そろえるには1日何本必要かも逆算する。
   期限はゲームの日付で数える（deadline.js）。

   - 欲しいもの: wish_<catKey>（アイテム所持管理と共通。ここで外すと向こうからも外れる）
   - 価格: features/item/data/cost-data.js（楽譜は music-sheets-data.js の price）
   - 所持キャンドル・ハート: wishOwnCurrency（ノマキャン計算機・アイテム所持管理と共通）
   - このツールだけのデータ（プロフィールごと）:
       wishPlanOrder_v1: ['catKey:id', …]（上ほど先に欲しい。載っていないものは最後に元の順で並ぶ）
       wishPlanSettings_v1: { deadline: 'season'|'revisit'|'days'|'group'|'date', event: 日々イベントの名前, date: 'YYYY-MM-DD'（ゲームの日付）, perDay: 1日に集める本数 }
   キャンドル以外（課金・チケット・価格不明）のアイテムは、順番には並べるが本数の計算からは外す。
   ================================================================ */
import { CURRENT_LANG, escapeHtml, pickLang, trEvent } from '../../js/i18n.js';
import { zhTr } from '../../js/i18n-zh.js';
import { nsKey, getWishIds, removeWishItem, getCategoryState } from '../../js/state.js';
import { navigate } from '../../js/router.js';
import { CATEGORY_REGISTRY } from '../item/data/categories.js';
import { DEADLINE_KINDS, deadlineOptions, resolveDeadline, gameDay, daysLeftTo, dayParts, dayToIso, nextReset } from './deadline.js';
import { injectStylesheet } from '../bingo/bingo-view.js';
import { toast } from '../shared/share-image.js';

const t = (ja, en) => (CURRENT_LANG === 'en' ? en : (CURRENT_LANG === 'zh' ? zhTr(ja) : ja));
// 动态串（数字/名字插进去的）用三语版，免得中文回退成日文
const L = (ja, en, zh) => (CURRENT_LANG === 'en' ? en : (CURRENT_LANG === 'zh' ? zh : ja));
const ORDER_KEY = 'wishPlanOrder_v1';
const SETTINGS_KEY = 'wishPlanSettings_v1';
const DAY = 86400000;

let containerEl = null;
let costData = null;
let music = null;
const images = {};
let rows = [];
let settings = null;
let token = 0;
let confirmId = null;
let updatingCurrency = false;

function readJson(key, fb) { try { const v = JSON.parse(localStorage.getItem(nsKey(key))); return v == null ? fb : v; } catch (e) { return fb; } }
function writeJson(key, v) { try { localStorage.setItem(nsKey(key), JSON.stringify(v)); } catch (e) { /* noop */ } }

export function mount(container) {
  injectStylesheet();
  containerEl = container;
  confirmId = null;
  const s = readJson(SETTINGS_KEY, {});
  settings = {
    deadline: DEADLINE_KINDS.includes(s.deadline) ? s.deadline : 'season',
    event: typeof s.event === 'string' ? s.event : '',
    date: /^\d{4}-\d{2}-\d{2}$/.test(s.date || '') ? s.date : '',
    perDay: Number.isFinite(s.perDay) && s.perDay > 0 ? Math.min(999, s.perDay) : 15,
  };
  container.innerHTML = `<div class="wish-plan-view fun-view"><div class="fun-wrap"><div class="rc-loading"><span class="rt-spinner"></span></div></div></div>`;
  const my = ++token;
  Promise.all([import('../item/data/cost-data.js'), import('../item/data/music-sheets-data.js')]).then(([c, m]) => {
    if (my !== token || !containerEl) return;
    costData = c.ITEM_COST_DATA; music = m.MUSIC_SHEETS;
    buildRows(); render();
    root().addEventListener('click', onClick);
    root().addEventListener('change', onChange);
    loadImages(my);
  });
}
export function unmount() { token++; containerEl = null; }
function root() { return containerEl && containerEl.querySelector('.wish-plan-view'); }

function buildRows() {
  const list = [];
  CATEGORY_REGISTRY.forEach(cat => {
    const { owned } = getCategoryState(cat.key);
    getWishIds(cat.key).forEach(id => {
      if (owned[id]) return;
      if (cat.key === 'music_sheet') {
        const m = music.find(x => x.id === id);
        if (m) list.push({ key: `${cat.key}:${id}`, cat, id, name: m.name, img: m.img, cost: typeof m.price === 'number' ? { type: 'candle', value: m.price } : { type: 'unknown' }, source: m.season });
        return;
      }
      const e = (costData[cat.key] || []).find(x => x.id === id);
      if (e) list.push({ key: `${cat.key}:${id}`, cat, id, name: pickLang((e.nameEn || e.name), e.name), cost: e.cost || { type: 'unknown' }, source: e.source || '' });
    });
  });
  const order = readJson(ORDER_KEY, []);
  const pos = new Map((Array.isArray(order) ? order : []).map((k, i) => [k, i]));
  rows = list.map((r, i) => ({ r, i })).sort((a, b) => {
    const pa = pos.has(a.r.key) ? pos.get(a.r.key) : 1e6 + a.i;
    const pb = pos.has(b.r.key) ? pos.get(b.r.key) : 1e6 + b.i;
    return pa - pb;
  }).map(x => x.r);
}
function saveOrder() { writeJson(ORDER_KEY, rows.map(r => r.key)); }

async function loadImages(my) {
  const cats = [...new Set(rows.filter(r => r.cat.key !== 'music_sheet').map(r => r.cat.key))];
  for (const key of cats) {
    try {
      const mod = await import(`../item/data/items/${key}.js`);
      images[key] = Object.fromEntries((mod.ITEMS || []).map(it => [it.id, it.img]));
    } catch (e) { /* 画像が無くても表は出す */ }
  }
  if (my !== token || !containerEl) return;
  root().querySelectorAll('[data-img-key]').forEach(el => {
    const [cat, id] = el.dataset.imgKey.split(':');
    const src = images[cat] && images[cat][id];
    if (src && !el.querySelector('img')) el.innerHTML = `<img src="${escapeHtml(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`;
  });
}

function currency() {
  const c = readJson('wishOwnCurrency', {});
  return { candle: Math.max(0, Number(c.candle) || 0), heart: Math.max(0, Number(c.heart) || 0), seasonHeart: Math.max(0, Number(c.seasonHeart) || 0) };
}
function setCurrency(field, value) {
  const c = readJson('wishOwnCurrency', {});
  c[field] = Math.max(0, Math.floor(Number(value) || 0));
  writeJson('wishOwnCurrency', c);
}

const WD_JA = '日月火水木金土', WD_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// ゲームの日付（deadline.js の通し番号）を「12月20日(日)」の形で
const WD_ZH = '日一二三四五六';
function fmtDay(n) { const p = dayParts(n); return L(`${p.month}月${p.date}日(${WD_JA[p.weekday]})`, `${WD_EN[p.weekday]} ${p.month}/${p.date}`, `${p.month}月${p.date}日(周${WD_ZH[p.weekday]})`); }
function fmtDayShort(n) { const p = dayParts(n); return L(`${p.month}/${p.date}(${WD_JA[p.weekday]})`, `${p.month}/${p.date}`, `${p.month}/${p.date}(周${WD_ZH[p.weekday]})`); }
function fmtDate(d) { return t(`${d.getMonth() + 1}月${d.getDate()}日`, `${d.getMonth() + 1}/${d.getDate()}`); }
// 期限の名前（大きい数字の見出し用）
function deadlineName(dl) {
  if (!dl) return '';
  if (dl.kind === 'revisit') return dl.spiritJa ? L(`再訪（${dl.spiritJa}）`, `Traveling Spirit (${dl.spiritEn})`, `复刻（${dl.spiritJa}）`) : t('再訪', 'Traveling Spirit');
  if (dl.kind === 'days') return trEvent(dl.name);
  if (dl.kind === 'group') return t('来訪団', 'Spirit Troupe');
  if (dl.kind === 'season') return t('季節の終わり', 'Season end');
  return t('期限', 'Deadline');
}
// 「1日何本あれば間に合うか」の見出し
function deadlineLabel(dl, daysLeft) {
  if (!dl) {
    if (settings.deadline === 'group') return L('来訪団の予定はまだ出ていません', 'No Spirit Troupe scheduled yet', '来访团还没排出日程');
    if (settings.deadline === 'revisit') return L('再訪の予定が見つかりません', 'No Traveling Spirit scheduled', '没找到复刻日程');
    if (settings.deadline === 'days') return L('日々イベントの予定はまだ出ていません', 'No Days event scheduled yet', '节日活动还没排出日程');
    return L('期限なし', 'No deadline', '无期限');
  }
  const name = deadlineName(dl);
  if (!daysLeft) return L(`${name}の期限（${fmtDay(dl.day)}）を過ぎています`, `${name}: deadline ${fmtDay(dl.day)} has passed`, `${name}的期限（${fmtDay(dl.day)}）已经过了`);
  return L(`${name}（${fmtDay(dl.day)}）まで 今日を含めて${daysLeft}日`, `${daysLeft} days incl. today to ${name} (${fmtDay(dl.day)})`, `到${name}（${fmtDay(dl.day)}）含今天还有 ${daysLeft} 天`);
}
// 期限のボタン。イベントのボタンにはその期限（最後に稼げる日）を添える
function deadlineChipsHtml(opts) {
  const on = (kind, ev) => settings.deadline === kind && (kind !== 'days' || ev === (opts.days.find(x => x.name === settings.event) || opts.days[0] || {}).name);
  const chip = (kind, label, day, ev) => `<button type="button" class="fun-chip${on(kind, ev) ? ' on' : ''}" data-act="dl" data-kind="${kind}"${ev ? ` data-event="${escapeHtml(ev)}"` : ''}${on(kind, ev) ? ' aria-pressed="true"' : ''}>${escapeHtml(label)}${day != null ? `<small class="wp-dl-day">${escapeHtml(fmtDayShort(day))}</small>` : ''}</button>`;
  const out = [];
  if (opts.season) out.push(chip('season', t('季節の終わり', 'Season end'), opts.season.day));
  if (opts.revisit) out.push(chip('revisit', opts.revisit.active ? t('再訪', 'Traveling Spirit') : L('次の再訪', 'Next Traveling Spirit', '下次复刻'), opts.revisit.day));
  opts.days.forEach(ev => out.push(chip('days', trEvent(ev.name), ev.day, ev.name)));
  out.push(opts.group ? chip('group', L('来訪団', 'Spirit Troupe', '来访团'), opts.group.day)
    : `<button type="button" class="fun-chip" disabled title="${L('来訪団の予定はまだ出ていません', 'No Spirit Troupe is scheduled yet', '来访团还没排出日程')}">${L('来訪団', 'Spirit Troupe', '来访团')}<small class="wp-dl-day">${L('予定なし', 'none yet', '暂无安排')}</small></button>`);
  out.push(`<button type="button" class="fun-chip${settings.deadline === 'date' ? ' on' : ''}" data-act="dl" data-kind="date"${settings.deadline === 'date' ? ' aria-pressed="true"' : ''}>${t('日付を選ぶ', 'Pick a date')}</button>`);
  return out.join('');
}
function deadlineHintHtml() {
  const r = nextReset();
  const hm = `${r.getHours()}:${String(r.getMinutes()).padStart(2, '0')}`;
  return `<p class="fun-hint wp-dl-hint">${L(
    `期限はゲームの日付で数え、最後にキャンドルを稼げる日にします。再訪の精霊は月曜日の更新で帰るので、期限はその前の日曜日です。イベントのボタンはこの日に合わせてあり、日付は毎日${hm}の更新で切り替わります。`,
    `Deadlines use game days and mark the last day you can still earn candles. Traveling Spirits leave at Monday's reset, so their deadline is the Sunday before. The event buttons already use that day, and the game day changes at ${hm} your time.`,
    `期限按游戏日算，取最后一天还能赚蜡烛的日子。复刻先祖周一刷新就走，所以期限是它前面那个周日。活动按钮已经按这个日子对好了；游戏日每天 ${hm} 切换。`)}</p>`;
}
function costLabel(c) {
  if (c.type === 'candle') return L(`キャンドル ${c.value}`, `${c.value} candles`, `蜡烛 ${c.value}`);
  if (c.type === 'heart') return L(`ハート ${c.value}`, `${c.value} hearts`, `爱心 ${c.value}`);
  if (c.type === 'seasonHeart') return pickLang(`${c.value} Season Hearts`, `季之心 ${c.value} 颗`);
  if (c.type === 'reward') return pickLang('Season Pass reward', '季卡奖励');
  if (c.type === 'money') return c.value ? t(`課金 ${Number(c.value).toLocaleString()}円`, `Paid ¥${Number(c.value).toLocaleString()}`) : t('課金', 'Paid');
  if (c.type === 'ticket') return t('チケット', 'Tickets');
  if (c.type === 'na') return t('交換なし', 'Not purchasable');
  return t('価格不明', 'Unknown price');
}

function render() {
  const r = root();
  if (!r) return;
  const cur = currency();
  const opts = deadlineOptions();
  const dl = resolveDeadline(settings, Date.now(), opts);
  const daysLeft = dl ? daysLeftTo(dl.day) : null;
  const today = gameDay(Date.now());
  let cumC = 0, cumH = 0, cumSeasonHeart = 0;
  const perDay = settings.perDay;
  const now = new Date();
  const lines = rows.map((row, idx) => {
    let status = '', cls = '';
    if (row.cost.type === 'candle' || row.cost.type === 'heart') {
      const isC = row.cost.type === 'candle';
      if (isC) cumC += Number(row.cost.value) || 0; else cumH += Number(row.cost.value) || 0;
      const need = isC ? cumC - cur.candle : cumH - cur.heart;
      if (need <= 0) { status = t('今のぶんで手に入ります', 'Affordable now'); cls = 'ok'; }
      else if (isC) {
        const days = Math.ceil(need / perDay);
        const when = new Date(now.getTime() + days * DAY);
        const inTime = !dl || when <= dl;
        status = L(`あと${need}本・${fmtDate(when)}ごろ（${days}日後）`, `${need} more · around ${fmtDate(when)} (${days}d)`, `还差 ${need} 根・约 ${fmtDate(when)}（${days} 天后）`);
        cls = inTime ? 'soon' : 'late';
      } else { status = L(`あとハート${need}`, `${need} more hearts`, `还差爱心 ${need}`); cls = 'soon'; }
    } else if (row.cost.type === 'seasonHeart') {
      cumSeasonHeart += Number(row.cost.value) || 0;
      const need = Math.max(0, cumSeasonHeart - cur.seasonHeart);
      status = need > 0 ? pickLang(`${need} more Season Hearts`, `尚缺季之心 ${need} 颗`) : pickLang('Enough Season Hearts', '季之心已足够');
      cls = need > 0 ? 'soon' : 'ok';
    } else { status = t('本数の計算には入りません', 'Not counted in candles'); cls = 'other'; }
    const first = idx === 0, last = idx === rows.length - 1;
    return `<li class="wp-row ${cls}">
      <span class="wp-rank">${idx + 1}</span>
      <span class="wp-thumb" data-img-key="${escapeHtml(row.key)}">${row.img ? `<img src="${escapeHtml(row.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>
      <div class="wp-main">
        <div class="wp-name">${escapeHtml(row.name)}</div>
        <div class="wp-meta">${escapeHtml(pickLang(row.cat.nameEn, row.cat.name))}・${escapeHtml(costLabel(row.cost))}</div>
        <div class="wp-status">${escapeHtml(status)}</div>
      </div>
      <div class="wp-move">
        <button type="button" class="fun-icon-btn" data-act="up" data-key="${escapeHtml(row.key)}"${first ? ' disabled' : ''} aria-label="${t('上へ', 'Move up')}"><svg class="inline-icon" width="14" height="14" style="transform:rotate(180deg)"><use href="#i-chevron-down"/></svg></button>
        <button type="button" class="fun-icon-btn" data-act="down" data-key="${escapeHtml(row.key)}"${last ? ' disabled' : ''} aria-label="${t('下へ', 'Move down')}"><svg class="inline-icon" width="14" height="14"><use href="#i-chevron-down"/></svg></button>
        <button type="button" class="fun-icon-btn${confirmId === row.key ? ' is-confirm' : ''}" data-act="remove" data-key="${escapeHtml(row.key)}" aria-label="${confirmId === row.key ? t('もう一度押すと外します', 'Tap again to remove') : t('欲しいものから外す', 'Remove from wishlist')}"><svg class="inline-icon" width="14" height="14"><use href="#i-close"/></svg></button>
      </div>
    </li>`;
  }).join('');
  const needC = Math.max(0, cumC - cur.candle);
  const pace = daysLeft ? Math.ceil(needC / daysLeft) : null;
  const allDays = Math.ceil(needC / perDay);
  r.innerHTML = `<div class="fun-wrap">
    <header class="fun-head">
      <h1 class="fun-h1"><svg class="inline-icon" width="22" height="22" aria-hidden="true"><use href="#i-cart"/></svg>${t('ほしいもの計画', 'Wishlist Plan')}</h1>
      <p class="fun-lead">${t('アイテム所持管理の「欲しいもの」に順番を付けて、上から順にいつ手に入るかを計算します。期限までにそろえるには1日何本必要かもわかります。', 'Put your wishlist in order and see when you can get each item, and how many candles a day you need.')}</p>
    </header>

    <section class="wp-summary">
      <label class="wp-field"><span>${t('いまのキャンドル', 'Candles now')}</span><input class="fun-input" type="number" inputmode="numeric" min="0" data-cur="candle" value="${cur.candle}"></label>
      <label class="wp-field"><span>${t('いまのハート', 'Hearts now')}</span><input class="fun-input" type="number" inputmode="numeric" min="0" data-cur="heart" value="${cur.heart}"></label>
      <label class="wp-field"><span>${pickLang('Season Hearts now', '持有季之心')}</span><input class="fun-input" type="number" inputmode="numeric" min="0" data-cur="seasonHeart" value="${cur.seasonHeart}"></label>
      <label class="wp-field"><span>${t('1日に集める本数', 'Candles per day')}</span><input class="fun-input" type="number" inputmode="numeric" min="1" max="999" data-set="perDay" value="${perDay}"></label>
      <div class="wp-field"><span>${t('期限', 'Deadline')}</span>
        <div class="fun-chips">${deadlineChipsHtml(opts)}</div>
        ${settings.deadline === 'date' ? `<label class="wp-dl-date"><input class="fun-input" type="date" data-set="date" value="${settings.date}"><span>${L('最後にキャンドルを稼げる日を選んでください', 'Pick the last day you can earn candles', '选最后一天还能赚蜡烛的日子')}</span></label>` : ''}
        ${deadlineHintHtml()}
      </div>
    </section>

    ${rows.length ? `<section class="wp-result">
      <div class="wp-big" style="grid-column:1/-1"><span>${pickLang('Season Hearts total', '季之心合计')}</span><b id="wpSumSeasonHeart">${cumSeasonHeart.toLocaleString()}</b><small>${pickLang(`${Math.max(0, cumSeasonHeart - cur.seasonHeart)} short`, `尚缺 ${Math.max(0, cumSeasonHeart - cur.seasonHeart)} 颗`)}</small></div>
      <p class="wp-note" style="grid-column:1/-1">${pickLang('Season Hearts are counted separately. Daily candle estimates apply to candle exchanges only.', '季之心单独计算；每日蜡烛收集量与预计日期仅适用于蜡烛兑换物品。')}</p>
      <div class="wp-big"><span>${t('全部そろえるのに', 'To get everything')}</span><b>${needC.toLocaleString()}</b><small>${L('本たりません', 'candles short', '根不够')}</small></div>
      ${needC > 0 ? `<div class="wp-big"><span>${escapeHtml(deadlineLabel(dl, daysLeft))}</span><b>${pace != null ? pace.toLocaleString() : '—'}</b><small>${L('本／日 あれば間に合います', 'candles/day needed', '根/天 就赶得上')}</small></div>
      <p class="wp-note">${L(`1日${perDay}本なら、今日から${allDays}日（${fmtDay(today + allDays - 1)}ごろ）で全部そろいます。`, `At ${perDay}/day, you’ll have everything in ${allDays} days (around ${fmtDay(today + allDays - 1)}).`, `每天 ${perDay} 根的话，从今天起 ${allDays} 天（约 ${fmtDay(today + allDays - 1)}）就能全部集齐。`)}${pace != null && pace > perDay ? t(' このままだと期限に間に合わないものがあります。', ' Some items won’t make the deadline at this pace.') : ''}</p>` : `<p class="wp-note ok">${t('今のキャンドルで、欲しいもの（キャンドルで交換できるもの）が全部そろいます！', 'You can afford everything on your list right now!')}</p>`}
    </section>
    <ol class="wp-list">${lines}</ol>
    <p class="fun-hint">${t('↑↓で順番を入れ替えられます。所持にしたアイテムは自動で一覧から外れます。', 'Reorder with ↑↓. Items you mark as owned drop off automatically.')}</p>`
    : `<div class="fun-empty"><svg class="inline-icon" width="30" height="30"><use href="#i-cart"/></svg><p>${t('欲しいものリストが空です。アイテム所持管理で、欲しいアイテムのリボンを押して追加してください。', 'Your wishlist is empty. Add items from the item tracker.')}</p><button type="button" class="fun-btn" data-act="go-item">${t('アイテム所持管理を開く', 'Open item tracker')}</button></div>`}
  </div>`;
}

function onClick(e) {
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  const { act, key } = btn.dataset;
  if (act === 'go-item') { navigate('item', ''); return; }
  if (act === 'dl') {
    const kind = btn.dataset.kind;
    if (!DEADLINE_KINDS.includes(kind)) return;
    settings.deadline = kind;
    if (kind === 'days') settings.event = btn.dataset.event || '';
    // 日付を初めて選ぶ時は、今の期限（無ければ30日後）を入れておく
    if (kind === 'date' && !settings.date) {
      const cur = resolveDeadline({ ...settings, deadline: 'season' });
      settings.date = dayToIso(cur ? cur.day : gameDay(Date.now()) + 30);
    }
    writeJson(SETTINGS_KEY, settings); render(); return;
  }
  const i = rows.findIndex(r => r.key === key);
  if (i < 0) return;
  if (act === 'up' || act === 'down') {
    const j = act === 'up' ? i - 1 : i + 1;
    [rows[i], rows[j]] = [rows[j], rows[i]];
    saveOrder(); render();
    root().querySelector(`[data-act="${act}"][data-key="${CSS.escape(key)}"]`)?.focus();
    return;
  }
  if (act === 'remove') {
    if (confirmId !== key) { confirmId = key; render(); setTimeout(() => { if (confirmId === key && containerEl) { confirmId = null; render(); } }, 3500); return; }
    confirmId = null;
    removeWishItem(rows[i].cat.key, rows[i].id);
    rows.splice(i, 1); saveOrder(); render();
    toast(t('欲しいものから外しました', 'Removed from wishlist'));
  }
}
function onChange(e) {
  const el = e.target;
  if (el.dataset.cur) {
    // 重建输入区会触发原输入框的 blur/change，避免在 innerHTML 更新中再次重绘。
    if (updatingCurrency) return;
    updatingCurrency = true;
    try { setCurrency(el.dataset.cur, el.value); render(); }
    finally { updatingCurrency = false; }
    return;
  }
  if (el.dataset.set === 'perDay') { settings.perDay = Math.min(999, Math.max(1, Math.floor(Number(el.value) || 1))); writeJson(SETTINGS_KEY, settings); render(); return; }
  if (el.dataset.set === 'date') { settings.date = el.value; writeJson(SETTINGS_KEY, settings); render(); }
}
