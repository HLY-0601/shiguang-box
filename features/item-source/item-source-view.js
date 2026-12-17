/* ================================================================
   🔎 物品出处溯源（#/item-source）。图鉴全件点开看来源：哪季 /
   活动 / 先祖 / 商店、价格、现在还能不能拿（常驻 / 复刻中 /
   活动进行中 / 等复刻 / 已绝版）。

   逻辑借鉴 SkyGame-Planner（Silverfeelin，MIT）的物品出处思路，
   本文件为自行重写的单文件模块，未搬其代码与图标素材。数据全
   用站内现有的，运行时拼接：
     - 图鉴：features/item/data/items/*.js（event / noReprint）
     - 价格表：features/item/data/cost-data.js（source / 价格 /
       limited / revisitCost），按 id 与图鉴对齐
     - 先祖：features/season-calc/skydata/data/spirits.json，
       按节点图标文件名与图鉴物品对齐（先祖名 / 季节 / 节点价）
     - 复刻档期：features/tai-revisit/data/revisit-data.js
       （当前来访 / 下次来访 / 上次来访）
     - 活动商店：assets/data/event-shops.json（活动档期 / 商店 /
       礼包价），按英文名与图鉴对齐
   状态判定顺序：复刻中 > 活动进行中 > 常驻 > 已绝版 > 等复刻。
   ================================================================ */
import { CURRENT_LANG, escapeHtml, pickLang } from '../../js/i18n.js';
import { zhTr } from '../../js/i18n-zh.js';
import { injectStylesheet } from '../bingo/bingo-view.js';

const t = (ja, en, zh) => CURRENT_LANG === 'zh' ? (zh ?? zhTr(ja)) : pickLang(en, ja);
const RENDER_CAP = 240;
const CATS = ['outfit', 'shoes', 'mask', 'face_accessory', 'necklace', 'hairstyle',
  'hair_accessory', 'head_accessory', 'cape', 'portable_item', 'large_placeable', 'small_placeable'];
const CAT_ZH = { outfit: '服装', shoes: '鞋', mask: '面具', face_accessory: '脸饰', necklace: '项链',
  hairstyle: '发型', hair_accessory: '发饰', head_accessory: '头饰', cape: '斗篷',
  portable_item: '手持道具', large_placeable: '大型放置物', small_placeable: '小型放置物' };
const CAT_JA = { outfit: 'アウトフィット', shoes: 'シューズ', mask: 'マスク', face_accessory: 'フェイスアクセサリー',
  necklace: 'ネックレス', hairstyle: 'ヘアスタイル', hair_accessory: 'ヘアアクセサリー',
  head_accessory: 'ヘッドアクセサリー', cape: 'ケープ', portable_item: '持ち運べるアイテム',
  large_placeable: '大きい設置アイテム', small_placeable: '小さい設置アイテム' };
const CAT_EN = { outfit: 'Outfit', shoes: 'Shoes', mask: 'Mask', face_accessory: 'Face Accessory',
  necklace: 'Necklace', hairstyle: 'Hairstyle', hair_accessory: 'Hair Accessory',
  head_accessory: 'Head Accessory', cape: 'Cape', portable_item: 'Props',
  large_placeable: 'Large Placeable', small_placeable: 'Small Placeable' };
const catName = k => t(CAT_JA[k] || k, CAT_EN[k] || k, CAT_ZH[k] || k);

/* spirits.json 分组名（英文季节名）→ 中文 */
const GROUP_ZH = {
  '常駐先祖': '常驻先祖', '長老': '长老', '活動': '活动', '特殊': '特殊',
  'Season of Gratitude': '感恩季', 'Season of Lightseekers': '追光季', 'Season of Belonging': '归属季',
  'Season of Rhythm': '音韵季', 'Season of Enchantment': '魔法季', 'Season of Sanctuary': '圣岛季',
  'Season of Prophecy': '预言季', 'Season of Dreams': '梦想季', 'Season of Assembly': '集结季',
  'Season of The Little Prince': '小王子季', 'Season of Flight': '飞行季', 'Season of Abyss': '潜海季',
  'Season of Performance': '表演季', 'Season of Shattering': '破晓季', 'Season of AURORA': '欧若拉季',
  'Season of Remembrance': '追忆季', 'Season of Passage': '拾光季', 'Season of Moments': '瞬光季',
  'Season of Revival': '复古季', 'Season of the Nine-Colored Deer': '九色鹿季',
  'Season of Nesting': '筑巢季', 'Season of Duets': '二重奏季', 'Season of Moomin': '姆明季',
  'Season of Radiance': '染光季', 'Season of the Blue Bird': '青鸟季',
  'Season of The Two Embers - Part 1': '双灯火季前篇', 'Season of Migration': '迁徙季',
  'Season of Lightmending': '补光季', 'Season of Carnival': '嘉年华季', 'Dear Van Gogh': '梵高季',
  'Season of Pearl': '珍珠季', 'Season of Gathering': '汇聚季',
};
const groupName = g => CURRENT_LANG === 'zh' ? (GROUP_ZH[g] || zhTr(g)) : g;

const STATUSES = [
  { key: 'all', ja: 'すべて', en: 'All', zh: '全部' },
  { key: 'visiting', ja: '再訪中', en: 'Visiting now', zh: '复刻中' },
  { key: 'event', ja: 'イベント開催中', en: 'Event live', zh: '活动进行中' },
  { key: 'permanent', ja: '常駐', en: 'Permanent', zh: '常驻可拿' },
  { key: 'waiting', ja: '再訪待ち', en: 'Awaiting return', zh: '等复刻' },
  { key: 'ultimate', ja: '究極の贈り物・未返場', en: 'Ultimate Gift, not yet returned', zh: '毕业礼未返场' },
  { key: 'limited', ja: '限定・未返場', en: 'Limited, not yet returned', zh: '联动限定未返场' },
  { key: 'gone', ja: '入手不可', en: 'Unavailable', zh: '已绝版' },
  { key: 'unknown', ja: '入手方法未確認', en: 'Availability unconfirmed', zh: '入手未确认' },
];
const statusLabel = k => { const s = STATUSES.find(x => x.key === k); return s ? t(s.ja, s.en, s.zh) : k; };
const STATUS_ORDER = { visiting: 0, event: 1, permanent: 2, waiting: 3, ultimate: 4, limited: 5, gone: 6, unknown: 7 };

let containerEl = null;
let token = 0;
let items = null;      // 拼接后的全件
let loadError = false;
let query = '';
let statusFilter = 'all';
let catFilter = 'all';
let selectedId = null;

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const normName = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const baseName = p => String(p || '').split('/').pop();

export function mount(container) {
  injectStylesheet();
  injectStyles();
  containerEl = container;
  query = ''; statusFilter = 'all'; catFilter = 'all'; selectedId = null;
  container.innerHTML = `<div class="item-source-view fun-view"><div class="fun-wrap"></div></div>`;
  render();
  root().addEventListener('click', onClick);
  root().addEventListener('input', onInput);
  const my = ++token;
  load().then(list => {
    if (my !== token || !containerEl) return;
    items = list;
    const first = list.find(i => i.status === 'visiting') || list.find(i => i.status === 'event') || list[0];
    selectedId = first ? first.uid : null;
    render();
  }).catch(() => {
    if (my !== token || !containerEl) return;
    loadError = true;
    render();
  });
}
export function unmount() { token++; containerEl = null; }
function root() { return containerEl && containerEl.querySelector('.item-source-view'); }

async function load() {
  const [costMod, revisitMod, spirits, eventShops, ...catMods] = await Promise.all([
    import('../item/data/cost-data.js'),
    import('../tai-revisit/data/revisit-data.js'),
    fetch('features/season-calc/skydata/data/spirits.json').then(r => r.ok ? r.json() : null).catch(() => null),
    fetch('assets/data/event-shops.json').then(r => r.ok ? r.json() : null).catch(() => null),
    ...CATS.map(c => import(`../item/data/items/${c}.js`)),
  ]);
  const today = todayStr();

  /* 先祖节点：图标文件名 → {group, spirit, node} */
  const spiritByImg = new Map();
  const langData = spirits && (spirits[CURRENT_LANG === 'zh' ? 'zh' : CURRENT_LANG === 'en' ? 'en' : 'zh-hant'] || spirits.zh);
  if (langData) {
    Object.entries(langData).forEach(([group, sps]) => {
      Object.values(sps || {}).forEach(sp => {
        (sp.items || []).forEach(node => {
          const b = baseName(node.image);
          if (b && !spiritByImg.has(b)) {
            spiritByImg.set(b, { group, spiritName: sp.name, spiritJa: sp.nameJa || '', priceType: sp.priceType || '', node });
          }
        });
      });
    });
  }

  /* 复刻档期：日文名 / 英文名 → 来访信息 */
  const revisitByKey = new Map();
  const addRevisit = list => (list || []).forEach(sp => {
    const visits = (sp.visits || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    const current = visits.find(v => v.date <= today && (v.endDate || v.date) >= today) || null;
    const next = visits.find(v => v.date > today) || null;
    const past = visits.filter(v => (v.endDate || v.date) < today);
    const info = { season: sp.season, current, next, last: past.length ? past[past.length - 1] : null, visits };
    if (sp.nameJa) revisitByKey.set('ja:' + sp.nameJa, info);
    if (sp.nameEn) revisitByKey.set('en:' + normName(sp.nameEn), info);
  });
  addRevisit(revisitMod.REVISIT_DATA);
  addRevisit(revisitMod.NEVER_REVISITED_DATA);

  /* 活动商店：英文名 → 商店记录（活动档期 / 礼包 / 常驻商店） */
  const shopByName = new Map();
  if (eventShops) {
    const itemByGuid = new Map((eventShops.items || []).map(i => [i.g, i]));
    const iapByGuid = new Map((eventShops.iaps || []).map(i => [i.g, i]));
    const shopByGuid = new Map((eventShops.shops || []).map(s => [s.g, s]));
    const eventByGuid = new Map((eventShops.events || []).map(e => [e.g, e]));
    const pushRec = (itemGuid, rec) => {
      const it = itemByGuid.get(itemGuid);
      if (!it || !it.n) return;
      const k = normName(it.n);
      if (!shopByName.has(k)) shopByName.set(k, []);
      shopByName.get(k).push(rec);
    };
    const inInstances = new Set();
    (eventShops.instances || []).forEach(inst => {
      const ev = eventByGuid.get(inst.e);
      (inst.sh || []).forEach(sg => {
        inInstances.add(sg);
        const shop = shopByGuid.get(sg);
        if (!shop) return;
        (shop.i || []).forEach(ig => {
          const iap = iapByGuid.get(ig);
          if (!iap) return;
          (iap.i || []).forEach(itemGuid => pushRec(itemGuid, {
            eventName: (ev && ev.n) || inst.n || '', recurring: !!(ev && ev.r),
            start: inst.d, end: inst.end, shopName: shop.n || '', iapName: iap.n || '', price: iap.p,
          }));
        });
      });
    });
    /* 不在任何活动档期里的商店里，只有明确的常驻柜台算常驻可买；
       模特（Mannequin）只是展示、Beta/Limited 等不是常驻渠道 */
    const PERM_SHOP = /^(Harmony Hall|Nesting Workshop|The Pearl|Loyalty Store|Aviary Event Store|Premium Candle Store \(Switch\))/;
    (eventShops.shops || []).forEach(shop => {
      if (inInstances.has(shop.g) || !PERM_SHOP.test(shop.n || '')) return;
      (shop.i || []).forEach(ig => {
        const iap = iapByGuid.get(ig);
        if (!iap) return;
        (iap.i || []).forEach(itemGuid => pushRec(itemGuid, {
          eventName: '', recurring: false, start: '', end: '',
          shopName: shop.n || '', iapName: iap.n || '', price: iap.p, permanentShop: true,
        }));
      });
    });
  }

  const out = [];
  CATS.forEach((cat, ci) => {
    const costMap = new Map(((costMod.ITEM_COST_DATA || {})[cat] || []).map(e => [e.id, e]));
    ((catMods[ci] && catMods[ci].ITEMS) || []).forEach(it => {
      const cost = costMap.get(it.id) || null;
      const spirit = spiritByImg.get(baseName(it.img)) || null;
      const revisit = (spirit && spirit.spiritJa && revisitByKey.get('ja:' + spirit.spiritJa))
        || (cost && revisitByKey.get('ja:' + String(cost.name || '').split(/[　 ]/)[0]))
        || null;
      const shopRecs = shopByName.get(normName(it.nameEn)) || [];
      const liveRec = shopRecs.find(r => r.start && r.start <= today && r.end >= today) || null;
      const permShop = shopRecs.find(r => r.permanentShop) || null;

      /* 「已绝版」核对（2026-12-17 二次核，Sky Wiki / 官方公告）：
         官方从未承诺毕业礼/吊坠永不返场——Help Center 现行 FAQ 仍写
         「计划以其他方式带回、未定案」，只是不随复刻先祖回来；
         联动礼包的「暂无返场计划」已被小王子（2025 Encore）、
         九色鹿（2026 月光节）、AURORA、Alice 的返场推翻，国服
         网易云音乐（2026-11 第五期）、中国绊爱（2022）也返过。
         所以三档拆分：毕业礼未返场 / 联动限定未返场 / 真绝版。
         真绝版只剩官方明说当年限定或一次性发放的：周年编号帽、
         五周年发带/T恤/线框斗篷原版、测试版斗篷（官方明说不补发）、
         治愈罂粟（慈善一次性，与 2026 年常驻的 Flower 发饰是两件）、国服合服纪念。秘密区域/常驻商店礼包（支持者礼包、TGC 吉他、FlOw 斗篷、Flower 发饰等）为常驻。 */
      const src = (cost && cost.source) || '';
      const isUltimate = src.includes('究極の贈り物');
      const recurringEvent = ['聖なる星の日々', 'お洒落な日々', 'AURORAの季節', 'AURORAアンコール・コンサート'].includes(it.event);
      /* 已有返场实绩的联动（非毕业礼部分）：小王子 2025 Encore、
         九色鹿 2026 Days of Moonlight、中国绊爱 2022 国服返场、
         网易云音乐国服多期返场（最近 2026-11-14〜27） */
      const returnedCollab = ['星の王子さまの季節', '九色の鹿の季節', '中国キズナアイコラボ', 'NetEase Cloud Musicコラボ'].includes(it.event);
      const cnFestival = (String(it.event).includes('国服') || src.includes('国服'))
        && !/联动|コラボ|キズナ|ケンタッキー|合服/.test(`${it.event} ${src}`);
      const upcoming = ['集いの季節', 'ふたつの灯火の季節　後編'].includes(it.event);
      const liveSeason = it.event === '遥かなる真珠の季節' && today <= '2026-12-31';
      const trueGone = /Anniversary (Hat|Headband|T-shirt)|Birthday Hat|SkyFest Wireframe Cape/.test(it.nameEn || '')
        || it.nameEn === 'Beta Cape' || it.nameEn === 'Days of Healing Poppy'
        || String(it.event).startsWith('合服記念');
      /* 姆明向导的绘本服装/一家肖像画季后常驻兑换；记忆放映机官方明说季后常设 */
      const moominGuidePerm = it.event === 'ムーミンの季節' && !isUltimate
        && (/季節の案内人）$/.test(src) || src.includes('ガイドアイテム'));

      let status;
      if (revisit && revisit.current) status = 'visiting';
      else if (liveRec || liveSeason) status = 'event';
      else if (it.event === '恒常精霊' || it.event === '初期装備' || it.event === '巣づくり工房'
        || (spirit && (spirit.group === '常駐先祖' || spirit.group === '長老'))
        || permShop || src.includes('常時引き換え可能') || it.nameEn === 'Projector of Memories' || moominGuidePerm
        || it.event === '常設ショップ' || (it.event === '秘密のエリア' && it.nameEn !== 'Beta Cape')) status = 'permanent';
      else if (upcoming || cnFestival || ((recurringEvent || returnedCollab) && !isUltimate)) status = 'waiting';
      else if (trueGone) status = 'gone';
      else if (isUltimate) status = 'ultimate';
      else if (it.noReprint || (cost && cost.limited)) status = 'limited';
      else if (it.event || (cost && cost.source) || spirit) status = 'waiting';
      else status = 'unknown';

      out.push({
        uid: `${cat}:${it.id}`, cat, id: it.id, img: it.img,
        name: CURRENT_LANG === 'zh' ? (it.nameZh || zhTr(it.name) || it.nameEn || it.name)
          : pickLang(it.nameEn || it.name, it.name),
        nameEn: it.nameEn || '', nameJa: it.name || '',
        event: it.event || '', noReprint: !!it.noReprint, dye: !!it.dye,
        cost, spirit, revisit, shopRecs, liveRec, permShop, status,
        search: [it.nameZh, it.name, it.nameEn, it.event, cost && cost.source,
          spirit && spirit.spiritName, spirit && spirit.spiritJa, spirit && spirit.group]
          .filter(Boolean).join(' ').toLowerCase(),
      });
    });
  });
  out.sort((a, b) => (STATUS_ORDER[a.status] - STATUS_ORDER[b.status]) || a.name.localeCompare(b.name));
  return out;
}

function fmtCost(c) {
  if (!c || !c.type) return '';
  const v = c.value;
  switch (c.type) {
    case 'candle': return `${v} ${t('キャンドル', 'Candles', '蜡烛')}`;
    case 'heart': return `${v} ${t('ハート', 'Hearts', '爱心')}`;
    case 'starCandle': return `${v} ${t('星のキャンドル', 'Ascended Candles', '升华蜡烛')}`;
    case 'seasonCandle': return `${v} ${t('季節キャンドル', 'Season Candles', '季蜡')}`;
    case 'seasonHeart': return `${v} ${t('季節ハート', 'Season Hearts', '季心')}`;
    case 'ticket': return v ? `${v} ${t('イベントチケット', 'Event Tickets', '活动票')}` : t('イベントチケット', 'Event Tickets', '活动票');
    case 'point': return v ? `${v} ${t('ポイント', 'Points', '点数')}` : t('ポイント', 'Points', '点数');
    case 'money': return v ? `¥${Number(v).toLocaleString()}` : t('課金', 'Paid', '课金');
    case 'reward': return t('季節パス報酬', 'Season Pass reward', '季票奖励');
    case 'free': return t('無料', 'Free', '免费');
    default: return t('不明', 'Unknown', '未知');
  }
}
function spiritNodeCost(node) {
  if (!node) return '';
  const parts = [];
  if (node.cst > 0) parts.push(fmtCost({ type: node.cur === 'sc' ? 'seasonCandle' : 'candle', value: node.cst }));
  const heart = /♥\s*(\d+)/.exec(node.nm || ''); if (heart) parts.push(fmtCost({ type: 'heart', value: Number(heart[1]) }));
  const star = /✦\s*(\d+)/.exec(node.nm || ''); if (star) parts.push(fmtCost({ type: 'starCandle', value: Number(star[1]) }));
  const ticket = /🎟\s*(\d+)/.exec(node.nm || ''); if (ticket) parts.push(fmtCost({ type: 'ticket', value: Number(ticket[1]) }));
  return parts.join(' + ');
}
const fmtDate = s => s ? s.replace(/-/g, '/') : '';

function statusNote(it) {
  const r = it.revisit;
  switch (it.status) {
    case 'visiting':
      return t(`再訪中（${fmtDate(r.current.date)}〜${fmtDate(r.current.endDate || r.current.date)}）`,
        `Visiting now (${fmtDate(r.current.date)}–${fmtDate(r.current.endDate || r.current.date)})`,
        `复刻中（${fmtDate(r.current.date)}–${fmtDate(r.current.endDate || r.current.date)}），现在就能换`);
    case 'event': {
      const end = it.liveRec ? it.liveRec.end : '2026-12-31';
      return t(`イベント開催中（〜${fmtDate(end)}）`,
        `Event live (until ${fmtDate(end)})`,
        `活动进行中（到 ${fmtDate(end)}），现在就能拿`);
    }
    case 'permanent':
      return t('いつでも入手できます', 'Available anytime', '常驻，现在就能拿');
    case 'ultimate':
      return t('究極の贈り物・吊坠はまだ返場していません（公式は別の形で戻す計画と案内中）',
        'Ultimate Gifts and pendants have not returned yet (officially planned to return in another form)',
        '毕业礼/吊坠至今未返场（官方称计划以其他方式带回，未定案）');
    case 'limited':
      return t('限定品で、まだ返場していません（返場計画は未発表）',
        'Limited item, not yet returned (no return announced)',
        '联动/限定物品，至今未返场（暂无返场计划）');
    case 'gone':
      return t('現在は入手できません（当年限定・一度きり）', 'Currently unavailable (one-time / that-year only)', '已绝版，现在拿不到（当年限定/一次性）');
    case 'waiting': {
      if (r && r.next) return t(`次回再訪 ${fmtDate(r.next.date)}〜`, `Next visit from ${fmtDate(r.next.date)}`, `下次复刻 ${fmtDate(r.next.date)} 开始`);
      if (r && r.last) return t(`前回再訪 ${fmtDate(r.last.date)}。次回は未定`, `Last visited ${fmtDate(r.last.date)}; next return TBA`, `上次复刻 ${fmtDate(r.last.date)}，下次未定`);
      return t('再訪・再開催待ち', 'Awaiting a return', '等复刻 / 活动再开');
    }
    default:
      return t('入手方法は未確認', 'Availability unconfirmed', '入手方式未确认');
  }
}

function detailHtml(it) {
  if (!it) return '';
  const rows = [];
  const row = (label, val) => { if (val) rows.push(`<div class="is-row"><span>${escapeHtml(label)}</span><b>${val}</b></div>`); };

  row(t('状態', 'Status', '现在还能拿吗'),
    `<span class="is-badge is-${it.status}">${escapeHtml(statusLabel(it.status))}</span> ${escapeHtml(statusNote(it))}`);
  const src = (it.cost && it.cost.source) || it.event;
  row(t('出どころ', 'Source', '来源'),
    escapeHtml(CURRENT_LANG === 'zh' ? zhTr(src) : src));
  if (it.spirit) {
    row(t('精霊', 'Spirit', '先祖'),
      escapeHtml(`${it.spirit.spiritName}${it.spirit.spiritJa && it.spirit.spiritJa !== it.spirit.spiritName ? `（${it.spirit.spiritJa}）` : ''} · ${groupName(it.spirit.group)}`));
  }
  const price = it.cost ? fmtCost(it.cost.cost) : spiritNodeCost(it.spirit && it.spirit.node);
  row(t('価格', 'Price', '价格'), escapeHtml(price));
  if (it.cost && it.cost.revisitCost) {
    row(t('再訪時の価格', 'Price on return', '复刻价'), escapeHtml(fmtCost(it.cost.revisitCost)));
  }
  if (it.cost && it.cost.cost && (it.cost.cost.note || it.cost.cost.noteEn)) {
    row(t('備考', 'Note', '备注'),
      escapeHtml(CURRENT_LANG === 'en' ? (it.cost.cost.noteEn || it.cost.cost.note) : CURRENT_LANG === 'zh' ? zhTr(it.cost.cost.note || '') : it.cost.cost.note));
  }
  /* 商店记录：进行中的优先，其次最近一期，再常驻商店 */
  const recs = it.shopRecs.slice().sort((a, b) => String(b.start).localeCompare(String(a.start)));
  const rec = it.liveRec || recs.find(r => r.start) || it.permShop;
  if (rec) {
    const bits = [rec.eventName, rec.shopName, rec.iapName].filter(Boolean).join(' · ');
    const when = rec.permanentShop
      ? t('常駐商店', 'Permanent shop', '常驻商店')
      : `${fmtDate(rec.start)}–${fmtDate(rec.end)}${rec.recurring ? ` · ${t('毎年開催', 'Recurring', '每年复刻')}` : ''}`;
    row(t('商店', 'Shop', '商店'),
      escapeHtml(`${bits}${rec.price ? ` · $${rec.price}` : ''}（${when}）`));
  }
  if (it.revisit && it.revisit.visits.length) {
    row(t('再訪履歴', 'Visit history', '复刻记录'),
      escapeHtml(it.revisit.visits.map(v => fmtDate(v.date)).join(' / ')));
  }
  row(t('分類', 'Category', '分类'),
    escapeHtml(catName(it.cat) + (it.dye ? ` · ${t('染色可', 'Dyeable', '可染色')}` : '')));

  return `<section class="fun-panel is-card is-detail">
    <div class="is-detail-head">
      <img src="${escapeHtml(it.img)}" alt="">
      <div>
        <h2 class="is-detail-name">${escapeHtml(it.name)}</h2>
        <p class="is-detail-sub">${escapeHtml([it.nameEn, it.nameJa].filter(x => x && x !== it.name).join(' · '))}</p>
      </div>
    </div>
    ${rows.join('')}
  </section>`;
}

function render() {
  const wrap = root() && root().querySelector('.fun-wrap');
  if (!wrap) return;
  const head = `
    <div class="fun-head">
      <h1 class="fun-h1"><svg class="inline-icon" width="24" height="24" aria-hidden="true"><use href="#i-search"/></svg>${t('アイテムの出どころ', 'Item Source', '物品出处溯源')}</h1>
      <p class="fun-lead">${t('図鑑のアイテムをタップすると、出どころ（季節・イベント・精霊・商店）と価格、今入手できるかが出ます。', 'Tap any catalog item to see where it comes from (season, event, spirit or shop), its price, and whether you can get it now.', '点图鉴任意物品，看它出自哪季 / 活动 / 先祖 / 商店、价格多少、现在还能不能拿。')}</p>
    </div>`;
  if (!items) {
    wrap.innerHTML = head + `<section class="fun-panel is-card"><p class="is-empty">${loadError
      ? `${t('データの読み込みに失敗しました', 'Failed to load data', '数据加载失败')} <button class="is-btn" data-act="retry">${t('再試行', 'Retry', '重试')}</button>`
      : t('読み込み中…', 'Loading…', '加载中…')}</p></section>`;
    return;
  }

  const counts = {};
  items.forEach(i => { counts[i.status] = (counts[i.status] || 0) + 1; });
  const chips = STATUSES.map(s => {
    const n = s.key === 'all' ? items.length : (counts[s.key] || 0);
    if (s.key !== 'all' && !n) return '';
    return `<button class="is-chip ${statusFilter === s.key ? 'active' : ''}" data-status="${s.key}">${escapeHtml(statusLabel(s.key))} <small>${n}</small></button>`;
  }).join('');
  const catChips = [`<button class="is-chip ${catFilter === 'all' ? 'active' : ''}" data-cat="all">${t('全分類', 'All categories', '全部分类')}</button>`]
    .concat(CATS.map(c => `<button class="is-chip ${catFilter === c ? 'active' : ''}" data-cat="${c}">${escapeHtml(catName(c))}</button>`)).join('');

  const q = query.trim().toLowerCase();
  const visible = items.filter(i =>
    (statusFilter === 'all' || i.status === statusFilter)
    && (catFilter === 'all' || i.cat === catFilter)
    && (!q || i.search.includes(q)));
  const grid = visible.slice(0, RENDER_CAP).map(i => `
    <button class="is-item ${selectedId === i.uid ? 'sel' : ''}" data-pick="${escapeHtml(i.uid)}" title="${escapeHtml(i.name)}">
      <img src="${escapeHtml(i.img)}" alt="" loading="lazy">
      <span class="is-item-name">${escapeHtml(i.name)}</span>
      <span class="is-badge is-${i.status}">${escapeHtml(statusLabel(i.status))}</span>
    </button>`).join('');

  const selected = items.find(i => i.uid === selectedId) || null;
  wrap.innerHTML = head + detailHtml(selected) + `
    <section class="fun-panel is-card">
      <div class="is-chips">${chips}</div>
      <div class="is-chips is-cats">${catChips}</div>
      <input id="isSearch" class="is-input" type="search" placeholder="${t('検索…（名前・季節・精霊）', 'Search… (name, season, spirit)', '搜索…（名字 / 季节 / 先祖）')}" value="${escapeHtml(query)}" autocomplete="off">
      <div class="is-grid">${grid || `<p class="is-empty">${t('該当なし', 'No matches', '没有匹配的')}</p>`}</div>
      ${visible.length > RENDER_CAP ? `<p class="is-empty">${visible.length} ${t(`点中${RENDER_CAP}点を表示。検索で絞ってください`, `items, showing ${RENDER_CAP}. Search to narrow down`, `件，只显示前 ${RENDER_CAP} 件，用搜索或筛选缩小范围`)}</p>` : ''}
    </section>`;
}

function onInput(e) {
  if (e.target.id !== 'isSearch') return;
  query = e.target.value;
  render();
  const s = root().querySelector('#isSearch');
  if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
}
function onClick(e) {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.status) { statusFilter = btn.dataset.status; render(); return; }
  if (btn.dataset.cat) { catFilter = btn.dataset.cat; render(); return; }
  if (btn.dataset.pick) {
    selectedId = btn.dataset.pick;
    render();
    const d = root().querySelector('.is-detail');
    if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (btn.dataset.act === 'retry') {
    loadError = false; render();
    load().then(list => { items = list; render(); }).catch(() => { loadError = true; render(); });
  }
}

function injectStyles() {
  if (document.getElementById('item-source-styles')) return;
  const st = document.createElement('style');
  st.id = 'item-source-styles';
  st.textContent = `
    .item-source-view .is-card{margin-top:14px}
    .item-source-view .is-detail-head{display:flex;gap:14px;align-items:center;margin-bottom:6px}
    .item-source-view .is-detail-head img{width:76px;height:76px;object-fit:contain;background:radial-gradient(circle at 50% 42%,#3a4a6b,#1d2740);border-radius:16px;padding:6px;box-sizing:border-box}
    .item-source-view .is-detail-name{font-size:18px;margin:0}
    .item-source-view .is-detail-sub{font-size:12px;opacity:.65;margin:4px 0 0;word-break:break-word}
    .item-source-view .is-row{display:flex;gap:10px;padding:7px 0;border-top:1px solid var(--hub-border,rgba(128,128,128,.18));font-size:13px}
    .item-source-view .is-row span:first-child{flex:0 0 96px;opacity:.65}
    .item-source-view .is-row b{font-weight:600;word-break:break-word}
    .item-source-view .is-badge{display:inline-block;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:700;line-height:1.7}
    .item-source-view .is-visiting{background:#1d9e75;color:#fff}
    .item-source-view .is-event{background:#e8590c;color:#fff}
    .item-source-view .is-permanent{background:#4a98e9;color:#fff}
    .item-source-view .is-waiting{background:rgba(128,128,128,.25);color:inherit}
    .item-source-view .is-ultimate,.item-source-view .is-limited{background:rgba(128,128,128,.2);color:inherit}
    .item-source-view .is-gone,.item-source-view .is-unknown{background:rgba(128,128,128,.15);color:inherit;opacity:.75}
    .item-source-view .is-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
    .item-source-view .is-cats .is-chip{font-size:12px;padding:5px 10px}
    .item-source-view .is-chip{padding:7px 12px;border-radius:999px;border:1px solid var(--hub-border,rgba(128,128,128,.3));background:transparent;color:inherit;cursor:pointer;font-size:13px}
    .item-source-view .is-chip.active{background:var(--hub-accent,#4a98e9);color:#fff;border-color:transparent}
    .item-source-view .is-chip small{opacity:.7}
    .item-source-view .is-input{width:100%;box-sizing:border-box;padding:9px 12px;border-radius:10px;border:1px solid var(--hub-border,rgba(128,128,128,.3));background:transparent;color:inherit;font-size:14px;margin:2px 0 10px}
    .item-source-view .is-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px;max-height:460px;overflow:auto}
    .item-source-view .is-item{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px;border-radius:12px;border:1px solid transparent;background:transparent;color:inherit;cursor:pointer}
    .item-source-view .is-item.sel{border-color:var(--hub-accent,#4a98e9);background:rgba(74,152,233,.12)}
    .item-source-view .is-item img{width:48px;height:48px;object-fit:contain;background:radial-gradient(circle at 50% 42%,#3a4a6b,#1d2740);border-radius:10px;padding:3px;box-sizing:border-box}
    .item-source-view .is-item-name{font-size:10px;text-align:center;word-break:break-word;opacity:.9}
    .item-source-view .is-btn{padding:9px 14px;border-radius:10px;border:1px solid var(--hub-border,rgba(128,128,128,.3));background:transparent;color:inherit;cursor:pointer;font-size:13px}
    .item-source-view .is-empty{font-size:13px;opacity:.7;margin:8px 0}
  `;
  document.head.appendChild(st);
}
