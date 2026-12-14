/* ================================================================
   🎯 ほしいもの計画（#/wish-plan）。アイテム所持管理の「欲しいもの」に入れたアイテムに順番を付け、
   上から順に「今のキャンドルであと何本か」「1日◯本集めると、いつ手に入るか」を並べる。
   期限（季節・再訪・日々イベント・来訪団・好きな日）までに全部そろえるには1日何本必要かも逆算する。
   期限と入手予測は国際版のゲームの日付（太平洋時間0時切替、今日を含む）で数える。

   - 欲しいもの: wish_<catKey>（アイテム所持管理と共通。ここで外すと向こうからも外れる）
   - 価格: features/item/data/cost-data.js（楽譜は music-sheets-data.js の price）
   - 所持キャンドル・ハート: wishOwnCurrency（ノマキャン計算機・アイテム所持管理と共通）
   - このツールだけのデータ（プロフィールごと）:
       wishPlanOrder_v1: ['catKey:id', …]（上ほど先に欲しい。載っていないものは最後に元の順で並ぶ）
       wishPlanSettings_v1: { deadline: 'season'|'revisit'|'days'|'group'|'date', event: 日々イベント名, date: 'YYYY-MM-DD'（ゲームの日付）, perDay: 1日に集める本数 }
   キャンドル以外（課金・チケット・価格不明）のアイテムは、順番には並べるが本数の計算からは外す。
   ================================================================ */
import { CURRENT_LANG, escapeHtml, pickLang, trEvent } from '../../js/i18n.js';
import { zhTr } from '../../js/i18n-zh.js';
import { nsKey, getWishIds, removeWishItem, getCategoryState } from '../../js/state.js';
import { navigate } from '../../js/router.js';
import { CATEGORY_REGISTRY } from '../item/data/categories.js';
import { CURRENT_SEASON, EVENT_SCHEDULE, REVISIT_SPIRIT_SCHEDULES, isSeasonLikeEvent } from '../item/data/season-data.js';
import { ptParts, cycleIndexAt, cycleBounds } from '../../js/pacific-time.js';
import { injectStylesheet } from '../bingo/bingo-view.js';
import { toast } from '../shared/share-image.js';

const t = (ja, en, zh) => CURRENT_LANG === 'zh' ? (zh ?? zhTr(ja)) : pickLang(en, ja);
const ORDER_KEY = 'wishPlanOrder_v1';
const SETTINGS_KEY = 'wishPlanSettings_v1';
const DAY = 86400000;
const DEADLINE_KINDS = ['season', 'revisit', 'days', 'group', 'date'];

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
  injectDeadlineStyles();
  containerEl = container;
  confirmId = null;
  const s = readJson(SETTINGS_KEY, {});
  settings = {
    deadline: DEADLINE_KINDS.includes(s.deadline) ? s.deadline : 'season',
    event: typeof s.event === 'string' ? s.event.slice(0, 80) : '',
    date: dayFromIso(s.date) != null ? s.date : '',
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

// 上游 deadline.js 的逻辑留在本文件；日序号只用于日期运算，不是实际时刻。
function gameDay(ms) {
  const p = ptParts(ms);
  return Date.UTC(p.year, p.month - 1, p.day) / DAY;
}
function dayToIso(day) { return new Date(day * DAY).toISOString().slice(0, 10); }
function dayFromIso(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(ms) && dayToIso(ms / DAY) === value ? ms / DAY : null;
}
// 兼容结束日 PT 23:59:59 和次日 PT 00:00 两种写法。
function lastDayOf(end) { return gameDay(new Date(end).getTime() - 1000); }
function daysLeftTo(day, now) { return Math.max(0, day - gameDay(now) + 1); }

function isGroupSchedule(s) {
  if (s.labelJa || s.labelEn) return true;
  // 本地旧数据没有 labelJa：超过普通四日复刻、无单个先祖名的独立排期视作来访团。
  // 与 Days 活动共用起止时间的是活动兑换物（如月灯），不能当作来访团。
  return !s.intervalDays && !s.spiritJa && !s.spiritEn && s.start && s.end
    && lastDayOf(s.end) - gameDay(new Date(s.start).getTime()) >= 4
    && !EVENT_SCHEDULE.some(ev => +new Date(ev.start) === +new Date(s.start) && +new Date(ev.end) === +new Date(s.end));
}
function deadlineOptions(now = Date.now()) {
  const today = gameDay(now);
  const revisits = [], groups = [];
  REVISIT_SPIRIT_SCHEDULES.forEach(s => {
    if (isGroupSchedule(s)) {
      if (s.start && s.end && lastDayOf(s.end) >= today) groups.push({ day: lastDayOf(s.end), active: +new Date(s.start) <= now });
      return;
    }
    if (s.intervalDays) {
      if (!s.anchorStart || !s.anchorEnd) return;
      let k = cycleIndexAt(s, now);
      let b = cycleBounds(s, k);
      if (lastDayOf(b.end) < today) { k++; b = cycleBounds(s, k); }
      revisits.push({ day: lastDayOf(b.end), active: b.start.getTime() <= now,
        spiritJa: k === 0 ? s.spiritJa || '' : '', spiritEn: k === 0 ? s.spiritEn || s.spiritJa || '' : '' });
    } else if ((s.spiritJa || s.spiritEn) && s.start && s.end && lastDayOf(s.end) >= today) {
      revisits.push({ day: lastDayOf(s.end), active: +new Date(s.start) <= now, spiritJa: s.spiritJa || '', spiritEn: s.spiritEn || s.spiritJa || '' });
    }
  });
  const earliest = list => list.sort((a, b) => a.day - b.day)[0] || null;
  const days = EVENT_SCHEDULE
    .filter(ev => ev.name.includes('日々') && !isSeasonLikeEvent(ev.name) && ev.end && lastDayOf(ev.end) >= today
      && (!ev.start || +new Date(ev.start) - now <= 31 * DAY))
    .sort((a, b) => +new Date(a.end) - +new Date(b.end))
    .map(ev => ({ name: ev.name, day: lastDayOf(ev.end), active: !ev.start || +new Date(ev.start) <= now }));
  const season = CURRENT_SEASON?.endDate && lastDayOf(CURRENT_SEASON.endDate) >= today
    ? { day: lastDayOf(CURRENT_SEASON.endDate), name: CURRENT_SEASON.name } : null;
  return { season, revisit: earliest(revisits), group: earliest(groups), days };
}
function resolveDeadline(s, opts) {
  const kind = s.deadline;
  if (kind === 'date') { const day = dayFromIso(s.date); return day == null ? null : { kind, day }; }
  const option = kind === 'days' ? opts.days.find(ev => ev.name === s.event) || opts.days[0] : opts[kind];
  return option ? { kind, ...option } : null;
}

const WD_JA = '日月火水木金土', WD_ZH = '日一二三四五六', WD_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function fmtDay(day) {
  const d = new Date(day * DAY), m = d.getUTCMonth() + 1, date = d.getUTCDate(), w = d.getUTCDay();
  return t(`${m}月${date}日(${WD_JA[w]})`, `${WD_EN[w]} ${m}/${date}`, `${m}月${date}日（周${WD_ZH[w]}）`);
}
function deadlineName(dl) {
  if (dl.kind === 'season') return t('季節の終わり', 'Season end');
  if (dl.kind === 'days') return trEvent(dl.name);
  if (dl.kind === 'group') return t('来訪団', 'Spirit Troupe', '来访先祖团');
  if (dl.kind === 'revisit') {
    const label = t('再訪', 'Traveling Spirit', '复刻先祖');
    const name = pickLang(dl.spiritEn || '', dl.spiritJa || '');
    return name ? `${label} (${name})` : label;
  }
  return t('期限', 'Deadline');
}
function deadlineLabel(dl, daysLeft) {
  if (!dl) return settings.deadline === 'date'
    ? t('期限の日付を選んでください', 'Pick a deadline date', '请选择期限日期')
    : t('選んだ種類の予定はありません', 'No schedule for this deadline', '所选期限类型暂无排期');
  const label = `${deadlineName(dl)} (${fmtDay(dl.day)})`;
  return daysLeft ? t(`${label}まで 今日を含めて${daysLeft}日`, `${daysLeft} days incl. today to ${label}`, `${label}，含今天还可攒 ${daysLeft} 天`)
    : t(`${label}の期限を過ぎています`, `${label}: deadline has passed`, `${label}，期限已过`);
}
function deadlineChipsHtml(opts) {
  const selected = resolveDeadline(settings, opts);
  const chip = (kind, label, option, event) => {
    const on = settings.deadline === kind && (kind !== 'days' || selected?.name === event);
    return `<button type="button" class="fun-chip${on ? ' on' : ''}" data-act="dl" data-kind="${kind}" aria-pressed="${on}"${event ? ` data-event="${escapeHtml(event)}"` : ''}${!option && kind !== 'date' ? ' disabled' : ''}>${escapeHtml(label)}<small class="wp-dl-day">${option ? escapeHtml(fmtDay(option.day)) : kind === 'date' ? '' : t('予定なし', 'none yet', '暂无排期')}</small></button>`;
  };
  return [chip('season', t('季節の終わり', 'Season end'), opts.season),
    chip('revisit', opts.revisit?.active ? t('再訪', 'Traveling Spirit', '复刻先祖') : t('次の再訪', 'Next Traveling Spirit', '下次复刻先祖'), opts.revisit),
    ...opts.days.map(ev => chip('days', trEvent(ev.name), ev, ev.name)),
    ...(!opts.days.length ? [chip('days', t('日々イベント', 'Days event', 'Days 活动'), null)] : []),
    chip('group', t('来訪団', 'Spirit Troupe', '来访先祖团'), opts.group),
    chip('date', t('日付を選ぶ', 'Pick a date'), null)].join('');
}
function deadlineHintHtml() {
  return `<p class="fun-hint wp-dl-hint">${t(
    '自動の予定は国際版です。期限は最後にキャンドルを稼げるゲームの日で、太平洋時間0時に切り替わります。今日を含めて数えます。再訪は月曜の更新で帰るため日曜が期限です。中国版は公式の予定を確認して日付を選んでください（手動の日付もPT基準）。',
    'Automatic schedules are for the global server. Deadlines mark the last game day you can earn candles; days reset at midnight Pacific Time and include today. Traveling Spirits leave at Monday’s reset, so their deadline is Sunday. For the China server, check its announcements and pick a date manually (manual dates also use PT).',
    '自动排期为国际服。期限指最后还能攒蜡烛的游戏日，按太平洋时间 0 点换日，天数包含今天。复刻先祖在周一刷新时离开，因此周日截止。国服请以国服公告为准手动选日（手动日期也按 PT 游戏日计算）。')}</p>`;
}
function injectDeadlineStyles() {
  if (document.getElementById('wish-plan-deadline-styles')) return;
  const style = document.createElement('style');
  style.id = 'wish-plan-deadline-styles';
  style.textContent = `
    .wish-plan-view .wp-dl-day { margin-left: 4px; font-size: 11px; font-weight: 600; }
    .wish-plan-view .wp-dl-date { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
    .wish-plan-view .wp-dl-date .fun-input { width: auto; }
    .wish-plan-view .wp-dl-hint { margin: 2px 2px 0; font-weight: 400; }
    .wish-plan-view .fun-chip:disabled { opacity: 0.5; cursor: default; }`;
  document.head.appendChild(style);
}
function costLabel(c) {
  if (c.type === 'candle') return t(`キャンドル ${c.value}`, `${c.value} candles`);
  if (c.type === 'heart') return t(`ハート ${c.value}`, `${c.value} hearts`);
  if (c.type === 'seasonHeart') return t(`シーズンハート ${c.value}`, `${c.value} Season Hearts`, `季之心 ${c.value} 颗`);
  if (c.type === 'reward') return t('シーズンパスの報酬', 'Season Pass reward', '季卡奖励');
  if (c.type === 'money') return c.value ? t(`課金 ${Number(c.value).toLocaleString()}円`, `Paid ¥${Number(c.value).toLocaleString()}`) : t('課金', 'Paid');
  if (c.type === 'ticket') return t('チケット', 'Tickets');
  if (c.type === 'na') return t('交換なし', 'Not purchasable');
  return t('価格不明', 'Unknown price');
}

function render() {
  const r = root();
  if (!r) return;
  const cur = currency();
  const now = Date.now();
  const today = gameDay(now);
  const opts = deadlineOptions(now);
  const dl = resolveDeadline(settings, opts);
  const daysLeft = dl ? daysLeftTo(dl.day, now) : null;
  let cumC = 0, cumH = 0, cumSeasonHeart = 0;
  const perDay = settings.perDay;
  const lines = rows.map((row, idx) => {
    let status = '', cls = '';
    if (row.cost.type === 'candle' || row.cost.type === 'heart') {
      const isC = row.cost.type === 'candle';
      if (isC) cumC += Number(row.cost.value) || 0; else cumH += Number(row.cost.value) || 0;
      const need = isC ? cumC - cur.candle : cumH - cur.heart;
      if (need <= 0) { status = t('今のぶんで手に入ります', 'Affordable now'); cls = 'ok'; }
      else if (isC) {
        const days = Math.ceil(need / perDay);
        const when = today + days - 1;
        const inTime = !dl || when <= dl.day;
        status = days === 1 ? t(`あと${need}本・今日のうちにそろいます`, `${need} more · today`, `还差 ${need} 根，今天可攒够`)
          : t(`あと${need}本・${fmtDay(when)}ごろ（今日から${days}日）`, `${need} more · around ${fmtDay(when)} (${days} days incl. today)`, `还差 ${need} 根，预计 ${fmtDay(when)} 攒够（含今天 ${days} 天）`);
        cls = inTime ? 'soon' : 'late';
      } else { status = t(`あとハート${need}`, `${need} more hearts`); cls = 'soon'; }
    } else if (row.cost.type === 'seasonHeart') {
      cumSeasonHeart += Number(row.cost.value) || 0;
      const need = Math.max(0, cumSeasonHeart - cur.seasonHeart);
      status = need > 0 ? t(`あとシーズンハート${need}`, `${need} more Season Hearts`, `尚缺季之心 ${need} 颗`) : t('シーズンハートは足りています', 'Enough Season Hearts', '季之心已足够');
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
      <label class="wp-field"><span>${t('いまのシーズンハート', 'Season Hearts now', '持有季之心')}</span><input class="fun-input" type="number" inputmode="numeric" min="0" data-cur="seasonHeart" value="${cur.seasonHeart}"></label>
      <label class="wp-field"><span>${t('1日に集める本数', 'Candles per day')}</span><input class="fun-input" type="number" inputmode="numeric" min="1" max="999" data-set="perDay" value="${perDay}"></label>
      <div class="wp-field"><span>${t('期限', 'Deadline')}</span>
        <div class="fun-chips">${deadlineChipsHtml(opts)}</div>
        ${settings.deadline === 'date' ? `<label class="wp-dl-date"><input class="fun-input" type="date" data-set="date" value="${settings.date}" aria-label="${t('期限の日付（ゲームの日付）', 'Deadline (game day)', '期限日期（游戏日）')}"><span>${t('最後にキャンドルを稼げる日を選んでください', 'Pick the last day you can earn candles', '请选择最后还能攒蜡烛的游戏日')}</span></label>` : ''}
        ${deadlineHintHtml()}
      </div>
    </section>

    ${rows.length ? `<section class="wp-result">
      <div class="wp-big" style="grid-column:1/-1"><span>${t('シーズンハートの合計', 'Season Hearts total', '季之心合计')}</span><b id="wpSumSeasonHeart">${cumSeasonHeart.toLocaleString()}</b><small>${t(`あと${Math.max(0, cumSeasonHeart - cur.seasonHeart)}個`, `${Math.max(0, cumSeasonHeart - cur.seasonHeart)} short`, `尚缺 ${Math.max(0, cumSeasonHeart - cur.seasonHeart)} 颗`)}</small></div>
      <p class="wp-note" style="grid-column:1/-1">${t('シーズンハートは別に数えます。1日のキャンドル数と入手予測はキャンドルで交換するアイテムだけに使います。', 'Season Hearts are counted separately. Daily candle estimates apply to candle exchanges only.', '季之心单独计算；每日蜡烛收集量与预计日期仅适用于蜡烛兑换物品。')}</p>
      <div class="wp-big"><span>${t('全部そろえるのに', 'To get everything')}</span><b>${needC.toLocaleString()}</b><small>${t('本たりません', 'candles short')}</small></div>
      ${needC > 0 ? `<div class="wp-big"><span>${escapeHtml(deadlineLabel(dl, daysLeft))}</span><b>${pace != null ? pace.toLocaleString() : '—'}</b><small>${t('本／日 あれば間に合います', 'candles/day needed')}</small></div>
      <p class="wp-note">${allDays === 1 ? t(`1日${perDay}本なら、今日のうちに全部そろいます。`, `At ${perDay}/day, you’ll have everything today.`, `每天 ${perDay} 根，今天即可攒够全部蜡烛。`)
        : t(`1日${perDay}本なら、今日から${allDays}日（${fmtDay(today + allDays - 1)}ごろ）で全部そろいます。`, `At ${perDay}/day, you’ll have everything in ${allDays} days incl. today (around ${fmtDay(today + allDays - 1)}).`, `每天 ${perDay} 根，含今天 ${allDays} 天可攒够全部蜡烛（预计 ${fmtDay(today + allDays - 1)}）。`)}${(daysLeft === 0 || (pace != null && pace > perDay)) ? t(' このままだと期限に間に合わないものがあります。', ' Some items won’t make the deadline at this pace.') : ''}</p>` : `<p class="wp-note ok">${t('今のキャンドルで、欲しいもの（キャンドルで交換できるもの）が全部そろいます！', 'You can afford everything on your list right now!')}</p>`}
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
    const opts = deadlineOptions();
    const previous = resolveDeadline(settings, opts);
    settings.deadline = kind;
    if (kind === 'days') settings.event = btn.dataset.event || '';
    if (kind === 'date' && !settings.date) settings.date = dayToIso(previous ? previous.day : gameDay(Date.now()) + 30);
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
