// shop-view.js — 游戏内商店价目（魔法店 / 道具店 / 道具铺 / 玩具店 / 染料店 / 活动摊）
//
// 数据：features/in-game-shop/data/shop-prices.js（由 skydata 的 data/shop.json 生成，静态打包，不联网）。
// 口径：只列「有明确价格」的条目；免费试用魔法、不在商店出售的、货币含义不明的都不进表。
// 名称：能对上站内物品库的用中文，其余保留内部英文名（不翻、不猜）。
// 样式自带注入，类名 igs- 前缀；不进 SW 壳、不加 css 文件。

import { escapeHtml } from '../../js/i18n.js';

// 数据文件是 34KB 的静态 JS。GitHub Pages 偶尔对个别文件回 503，一次失败就会整页空白，
// 所以这里带重试加载，失败三次再往上抛。
async function loadData() {
  let last;
  for (let i = 0; i < 3; i += 1) {
    try {
      const mod = await import('./data/shop-prices.js' + (i ? `?r=${Date.now()}` : ''));
      if (mod && Array.isArray(mod.SHOPS) && mod.SHOPS.length) return mod;
      throw new Error('bad data module');
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 400 * (i + 1)));
    }
  }
  throw last;
}

let META = { source: '', fetched: '--', raw: 0, priced: 0 };
let SHOPS = [];

const LANGS = ['zh', 'ja', 'en', 'zh-TW', 'ko'];
let LANG = 'zh';

const STR = {
  zh: {
    title: '游戏内商店价目',
    sub: '魔法店 · 道具店 · 道具铺 · 玩具店 · 染料店（{n} 条有价条目）',
    all: '全部',
    shopSpell: '魔法店',
    shopItem: '道具店',
    shopProp: '道具铺',
    shopMischief: '捣蛋节',
    shopDye: '染料店',
    shopToy: '玩具店',
    shopEvent: '活动摊',
    shopOther: '其它',
    search: '搜名字…',
    evAll: '全部活动',
    perCycle: '每次上限',
    candle: '蜡烛',
    heart: '爱心',
    season: '季蜡',
    rsDaily: '每日刷新',
    rsWeekly: '每周刷新',
    rsMonthly: '每月刷新',
    rsYearly: '常驻 / 每年刷新',
    empty: '没有符合条件的条目。',
    dyeRot: '染料轮换',
    propRot: '道具轮换',
    radiance: '染光活动',
    quest: '任务奖励',
    seasonShop: '季节商店',
    note: '来源：skydata 的游戏内商店数据（{d} 抓取，原始 {raw} 条）。只收录有明确价格的 {n} 条；同一条道具在多个每周轮换里出现会重复列出。名称对不上站内物品库的，保留游戏内部的英文名。',
  },
  ja: {
    title: 'ゲーム内ショップ価格表',
    sub: 'スペルショップ・アイテムショップ・プロップショップ・おもちゃ屋・染料屋（価格あり {n} 件）',
    all: 'すべて',
    shopSpell: 'スペルショップ',
    shopItem: 'アイテムショップ',
    shopProp: 'プロップショップ',
    shopMischief: 'いたずらな日々',
    shopDye: '染料屋',
    shopToy: 'おもちゃ屋',
    shopEvent: 'イベント屋台',
    shopOther: 'その他',
    search: '名前で検索…',
    evAll: 'すべてのイベント',
    perCycle: '1回の上限',
    candle: 'キャンドル',
    heart: 'ハート',
    season: 'シーズンキャンドル',
    rsDaily: '毎日リセット',
    rsWeekly: '毎週リセット',
    rsMonthly: '毎月リセット',
    rsYearly: '常設 / 毎年リセット',
    empty: '条件に合うものはありません。',
    dyeRot: '染料ローテーション',
    propRot: 'プロップローテーション',
    radiance: '光に染まるイベント',
    quest: 'クエスト報酬',
    seasonShop: 'シーズンショップ',
    note: '出典：skydata のゲーム内ショップデータ（{d} 取得、元 {raw} 件）。価格がはっきりしている {n} 件のみ掲載しています。同じアイテムが複数の毎週ローテーションに出る場合は重複して並びます。名前が照合できなかったものはゲーム内部の英語名のままです。',
  },
  en: {
    title: 'In-game Shop Prices',
    sub: 'Spell shop · Item shop · Prop shop · Toy shop · Dye shop ({n} priced entries)',
    all: 'All',
    shopSpell: 'Spell shop',
    shopItem: 'Item shop',
    shopProp: 'Prop shop',
    shopMischief: 'Mischief',
    shopDye: 'Dye shop',
    shopToy: 'Toy shop',
    shopEvent: 'Event stall',
    shopOther: 'Other',
    search: 'Search names…',
    evAll: 'All events',
    perCycle: 'Limit per cycle',
    candle: 'candles',
    heart: 'hearts',
    season: 'season candles',
    rsDaily: 'Resets daily',
    rsWeekly: 'Resets weekly',
    rsMonthly: 'Resets monthly',
    rsYearly: 'Permanent / yearly',
    empty: 'Nothing matches these filters.',
    dyeRot: 'Dye rotation',
    propRot: 'Prop rotation',
    radiance: 'Radiant Light event',
    quest: 'Quest reward',
    seasonShop: 'Season shop',
    note: 'Source: skydata in-game shop data (fetched {d}, {raw} entries). Only the {n} entries with a real price are listed; an item that appears in several weekly rotations is listed more than once. Names that could not be matched to our item catalog are kept as the game’s internal English name.',
  },
  'zh-TW': {
    title: '遊戲內商店價目',
    sub: '魔法店 · 道具店 · 道具鋪 · 玩具店 · 染料店（{n} 筆有價條目）',
    all: '全部',
    shopSpell: '魔法店',
    shopItem: '道具店',
    shopProp: '道具鋪',
    shopMischief: '搗蛋節',
    shopDye: '染料店',
    shopToy: '玩具店',
    shopEvent: '活動攤',
    shopOther: '其它',
    search: '搜名字…',
    evAll: '全部活動',
    perCycle: '每次上限',
    candle: '蠟燭',
    heart: '愛心',
    season: '季蠟',
    rsDaily: '每日刷新',
    rsWeekly: '每週刷新',
    rsMonthly: '每月刷新',
    rsYearly: '常駐 / 每年刷新',
    empty: '沒有符合條件的條目。',
    dyeRot: '染料輪換',
    propRot: '道具輪換',
    radiance: '染光活動',
    quest: '任務獎勵',
    seasonShop: '季節商店',
    note: '來源：skydata 的遊戲內商店資料（{d} 抓取，原始 {raw} 筆）。只收錄有明確價格的 {n} 筆；同一道具出現在多個每週輪換會重複列出。名稱對不上站內物品庫的，保留遊戲內部的英文名。',
  },
  ko: {
    title: '게임 내 상점 가격표',
    sub: '주문 상점 · 아이템 상점 · 소품 상점 · 장난감 가게 · 염료 가게 (가격 {n}건)',
    all: '전체',
    shopSpell: '주문 상점',
    shopItem: '아이템 상점',
    shopProp: '소품 상점',
    shopMischief: '장난의 날들',
    shopDye: '염료 가게',
    shopToy: '장난감 가게',
    shopEvent: '이벤트 노점',
    shopOther: '기타',
    search: '이름 검색…',
    evAll: '모든 이벤트',
    perCycle: '회차당 한도',
    candle: '양초',
    heart: '하트',
    season: '시즌 양초',
    rsDaily: '매일 초기화',
    rsWeekly: '매주 초기화',
    rsMonthly: '매월 초기화',
    rsYearly: '상시 / 매년 초기화',
    empty: '조건에 맞는 항목이 없습니다.',
    dyeRot: '염료 로테이션',
    propRot: '소품 로테이션',
    radiance: '빛물 이벤트',
    quest: '퀘스트 보상',
    seasonShop: '시즌 상점',
    note: '출처: skydata 게임 내 상점 데이터({d} 수집, 원본 {raw}건). 가격이 명확한 {n}건만 수록했습니다. 같은 아이템이 여러 주간 로테이션에 나오면 중복으로 표시됩니다. 이름을 대조하지 못한 항목은 게임 내부 영어 이름 그대로입니다.',
  },
};

const EVENT_LABEL = {
  global_halloween: { zh: '捣蛋节', ja: 'いたずらな日々', en: 'Mischief', 'zh-TW': '搗蛋節', ko: '장난의 날들' },
  global_feast: { zh: '宴会节', ja: '宴会節', en: 'Feast', 'zh-TW': '宴會節', ko: '연회 축제' },
  global_rainbow: { zh: '彩虹日', ja: 'レインボー', en: 'Rainbow', 'zh-TW': '彩虹日', ko: '무지개' },
  global_summer: { zh: '夏日', ja: '夏', en: 'Summer', 'zh-TW': '夏日', ko: '여름' },
  global_skyfest: { zh: '天空节', ja: 'スカイフェスト', en: 'SkyFest', 'zh-TW': '天空節', ko: '스카이페스트' },
  global_bloom: { zh: '花憩节', ja: '花憩り', en: 'Bloom', 'zh-TW': '花憩節', ko: '꽃휴식' },
  global_nature_2026: { zh: '自然日', ja: '自然の日', en: 'Nature', 'zh-TW': '自然日', ko: '자연의 날' },
  global_moonlight: { zh: '月光日', ja: '月光', en: 'Moonlight', 'zh-TW': '月光日', ko: '달빛' },
  global_competition: { zh: '竞技日', ja: '競技', en: 'Competition', 'zh-TW': '競技日', ko: '경쟁' },
  global_personality: { zh: '个性日', ja: '個性', en: 'Personality', 'zh-TW': '個性日', ko: '개성' },
  global_daysoflove: { zh: '友之日', ja: '愛の日々', en: 'Days of Love', 'zh-TW': '友之日', ko: '사랑의 날들' },
  global_daysoffortune: { zh: '幸运日', ja: '福の日々', en: 'Fortune', 'zh-TW': '幸運日', ko: '행운의 날들' },
  global_fashion: { zh: '时装日', ja: 'ファッション', en: 'Fashion', 'zh-TW': '時裝日', ko: '패션' },
  global_music: { zh: '音乐日', ja: '音楽', en: 'Music', 'zh-TW': '音樂日', ko: '음악' },
  global_treasure: { zh: '寻宝日', ja: '宝探し', en: 'Treasure', 'zh-TW': '尋寶日', ko: '보물찾기' },
  global_twinribbon: { zh: '双丝带日', ja: 'ツインリボン', en: 'Twin Ribbon', 'zh-TW': '雙絲帶日', ko: '트윈리본' },
  global_cafe: { zh: '甜品咖啡', ja: 'カフェ', en: 'Café', 'zh-TW': '甜品咖啡', ko: '카페' },
  global_weekend_shop: { zh: '周末商店', ja: '週末ショップ', en: 'Weekend shop', 'zh-TW': '週末商店', ko: '주말 상점' },
  global_office_shop: { zh: '办公室商店', ja: 'オフィスショップ', en: 'Office shop', 'zh-TW': '辦公室商店', ko: '사무실 상점' },
  global_pc_launch: { zh: 'PC 版上线', ja: 'PC版', en: 'PC launch', 'zh-TW': 'PC 版上線', ko: 'PC 출시' },
  global_ugc_get_ready: { zh: '筑巢工房', ja: '巣作り工房', en: 'Nest Workshop', 'zh-TW': '築巢工房', ko: '둥지 공방' },
  global_sunlight_challenge: { zh: '阳光挑战', ja: 'サンライト', en: 'Sunlight', 'zh-TW': '陽光挑戰', ko: '햇빛' },
  global_feast_wonderland: { zh: '宴会节·奇境', ja: '宴会節ワンダー', en: 'Feast Wonderland', 'zh-TW': '宴會節·奇境', ko: '연회 축제 원더' },
  feast_toyvendorforever: { zh: '宴会节玩具摊', ja: '宴会節おもちゃ', en: 'Feast toys', 'zh-TW': '宴會節玩具攤', ko: '연회 축제 장난감' },
};

const SHOP_ORDER = ['spell', 'item', 'prop', 'mischief', 'dye', 'toy', 'event', 'other'];
const SHOP_LABEL_KEY = {
  spell: 'shopSpell', item: 'shopItem', prop: 'shopProp', mischief: 'shopMischief',
  dye: 'shopDye', toy: 'shopToy', event: 'shopEvent', other: 'shopOther',
};

function t() { return STR[LANGS.includes(LANG) ? LANG : 'zh'] || STR.zh; }

// 内部轮换编号（weekly_prop_rotation_03 之类）不是活动名，折成一句人话
function evLabel(code) {
  if (!code) return '';
  const L = LANGS.includes(LANG) ? LANG : 'zh';
  const row = EVENT_LABEL[code];
  if (row) return row[L] || row.en;
  const s = t();
  if (/^weekly_dye_rotation/.test(code)) return s.dyeRot;
  if (/^weekly_prop_rotation/.test(code)) return s.propRot;
  if (/^radiance_/.test(code)) return s.radiance;
  if (/^quest_/.test(code)) return s.quest;
  if (/^season_/.test(code)) return s.seasonShop;
  return code.replace(/^global_/, '').replace(/_/g, ' ');
}

const state = { shop: 'all', event: 'all', q: '' };
let root = null;

const DYE = {
  red: { zh: '红色染料', ja: '赤の染料', en: 'Red dye', 'zh-TW': '紅色染料', ko: '빨강 염료' },
  blue: { zh: '蓝色染料', ja: '青の染料', en: 'Blue dye', 'zh-TW': '藍色染料', ko: '파랑 염료' },
  green: { zh: '绿色染料', ja: '緑の染料', en: 'Green dye', 'zh-TW': '綠色染料', ko: '초록 염료' },
  cyan: { zh: '青色染料', ja: '水色の染料', en: 'Cyan dye', 'zh-TW': '青色染料', ko: '하늘 염료' },
  magenta: { zh: '洋红染料', ja: 'マゼンタの染料', en: 'Magenta dye', 'zh-TW': '洋紅染料', ko: '자홍 염료' },
  yellow: { zh: '黄色染料', ja: '黄の染料', en: 'Yellow dye', 'zh-TW': '黃色染料', ko: '노랑 염료' },
  black: { zh: '黑色染料', ja: '黒の染料', en: 'Black dye', 'zh-TW': '黑色染料', ko: '검정 염료' },
  white: { zh: '白色染料', ja: '白の染料', en: 'White dye', 'zh-TW': '白色染料', ko: '흰색 염료' },
  orange: { zh: '橙色染料', ja: '橙の染料', en: 'Orange dye', 'zh-TW': '橙色染料', ko: '주황 염료' },
  pink: { zh: '粉色染料', ja: 'ピンクの染料', en: 'Pink dye', 'zh-TW': '粉色染料', ko: '분홍 염료' },
  purple: { zh: '紫色染料', ja: '紫の染料', en: 'Purple dye', 'zh-TW': '紫色染料', ko: '보라 염료' },
};
function nameOf(row) {
  const m = /^color[\s_]([a-z]+)/i.exec(String(row.n));
  if (m) {
    const d = DYE[m[1].toLowerCase()];
    if (d) return { text: d[LANGS.includes(LANG) ? LANG : 'zh'] || d.en, en: false };
  }
  return { text: row.n, en: !row.z };
}

function currencyLabel(c) { const s = t(); return c === 'heart' ? s.heart : (c === 'season' ? s.season : s.candle); }
function resetLabel(r) {
  const s = t();
  return { d: s.rsDaily, w: s.rsWeekly, m: s.rsMonthly, y: s.rsYearly }[r] || '';
}

function passes(row) {
  if (state.q) {
    const q = state.q.toLowerCase();
    if (!String(row.n).toLowerCase().includes(q)) return false;
  }
  return true;
}

function listHtml() {
  const s = t();
  const shops = SHOPS.filter((g) => state.shop === 'all' || g.key === state.shop);
  let total = 0;
  const blocks = shops.map((g) => {
    const rows = g.rows.filter((r) => (state.event === 'all' || evLabel(r.e) === state.event) && passes(r));
    if (!rows.length) return '';
    total += rows.length;
    return `
      <div class="igs-group">
        <h3>${escapeHtml(s[SHOP_LABEL_KEY[g.key]] || g.key)} <span class="igs-cnt">${rows.length}</span></h3>
        <div class="igs-grid">
          ${rows.map((r) => `
          <div class="igs-row">
            <span class="igs-name${nameOf(r).en ? ' igs-name--en' : ''}">${escapeHtml(nameOf(r).text)}</span>
            <span class="igs-price"><b>${r.p}</b> ${escapeHtml(currencyLabel(r.c))}</span>
            <span class="igs-meta">${r.m > 1 ? `${escapeHtml(s.perCycle)} ${r.m}` : ''}${r.m > 1 && r.r !== 'y' ? ' · ' : ''}${escapeHtml(resetLabel(r.r))}${r.e ? ` · ${escapeHtml(evLabel(r.e))}` : ''}</span>
          </div>`).join('')}
        </div>
      </div>`;
  }).filter(Boolean).join('');
  return total ? blocks : `<p class="igs-empty">${escapeHtml(s.empty)}</p>`;
}

function render() {
  const s = t();
  const events = new Set();
  SHOPS.forEach((g) => g.rows.forEach((r) => { if (r.e) events.add(r.e); }));
  const evOpts = ['<option value="all">' + escapeHtml(s.evAll) + '</option>']
    .concat([...new Set([...events].map(evLabel))].sort((a, b) => a.localeCompare(b))
      .map((label) => `<option value="${escapeHtml(label)}"${state.event === label ? ' selected' : ''}>${escapeHtml(label)}</option>`));

  const chips = ['<button class="igs-chip igs-chip--on" data-shop="all">' + escapeHtml(s.all) + '</button>'];
  SHOPS.forEach((g) => {
    chips.push(`<button class="igs-chip" data-shop="${g.key}">${escapeHtml(s[SHOP_LABEL_KEY[g.key]] || g.key)}</button>`);
  });

  root.innerHTML = `
    <section class="igs-wrap">
      <header class="igs-head">
        <h1>${escapeHtml(s.title)}</h1>
        <p>${escapeHtml(s.sub.replace('{n}', META.priced))}</p>
      </header>
      <div class="igs-bar">
        <div class="igs-chips">${chips.join('')}</div>
        <div class="igs-tools">
          <input class="igs-search" type="search" placeholder="${escapeHtml(s.search)}" value="${escapeHtml(state.q)}">
          <select class="igs-select">${evOpts.join('')}</select>
        </div>
      </div>
      <div class="igs-list">${listHtml()}</div>
      <p class="igs-foot">${escapeHtml(s.note.replace('{d}', META.fetched).replace('{raw}', META.raw).replace('{n}', META.priced))}</p>
    </section>
    <style>
      .igs-wrap { padding: 24px 20px 56px; max-width: 980px; margin: 0 auto; }
      .igs-head h1 { margin: 0 0 6px; font-size: 22px; }
      .igs-head p { margin: 0 0 16px; font-size: 12.5px; color: var(--muted, #6b7280); }
      .igs-bar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 14px; }
      .igs-chips { display: flex; flex-wrap: wrap; gap: 6px; }
      .igs-chip { font: inherit; font-size: 12px; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--line, #e5e7eb); background: var(--card, #fff); color: var(--muted, #4b5563); cursor: pointer; }
      .igs-chip--on { background: var(--chip, #eef2f7); color: inherit; font-weight: 600; border-color: transparent; }
      .igs-tools { display: flex; gap: 8px; }
      .igs-search, .igs-select { font: inherit; font-size: 12.5px; padding: 5px 9px; border-radius: 8px; border: 1px solid var(--line, #e5e7eb); background: var(--card, #fff); color: inherit; }
      .igs-search { width: 150px; }
      .igs-group { margin: 18px 0; }
      .igs-group h3 { font-size: 13.5px; margin: 0 0 6px; color: var(--muted, #4b5563); }
      .igs-cnt { font-weight: 500; font-size: 11.5px; opacity: .7; margin-left: 4px; }
      .igs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 2px 18px; }
      .igs-row { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 8px; padding: 7px 0; border-bottom: 1px solid var(--line, #f0f2f5); font-size: 13px; }
      .igs-name { flex: 1 1 auto; min-width: 0; }
      .igs-name--en { color: var(--muted, #6b7280); }
      .igs-price { flex: 0 0 auto; white-space: nowrap; }
      .igs-price b { font-weight: 700; }
      .igs-meta { flex: 1 1 100%; font-size: 11px; line-height: 1.4; color: var(--muted, #6b7280); }
      .igs-empty { font-size: 13px; color: var(--muted, #6b7280); padding: 18px 0; }
      .igs-foot { font-size: 11.5px; line-height: 1.6; color: var(--muted, #6b7280); margin-top: 22px; border-top: 1px solid var(--line, #e5e7eb); padding-top: 10px; }
      @media (max-width: 560px) {
        .igs-grid { grid-template-columns: 1fr; }
        .igs-tools { width: 100%; }
        .igs-search { flex: 1 1 auto; width: auto; }
        .igs-select { flex: 0 0 auto; max-width: 45%; }
        .igs-row { font-size: 12.5px; }
      }
    </style>`;

  root.querySelectorAll('.igs-chip').forEach((b) => b.addEventListener('click', () => {
    state.shop = b.dataset.shop;
    root.querySelectorAll('.igs-chip').forEach((x) => x.classList.toggle('igs-chip--on', x.dataset.shop === state.shop));
    root.querySelector('.igs-list').innerHTML = listHtml();
  }));
  const sel = root.querySelector('.igs-select');
  if (sel) sel.addEventListener('change', () => { state.event = sel.value; root.querySelector('.igs-list').innerHTML = listHtml(); });
  const inp = root.querySelector('.igs-search');
  if (inp) {
    let timer = 0;
    inp.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => { state.q = inp.value.trim(); root.querySelector('.igs-list').innerHTML = listHtml(); }, 120);
    });
  }
}

export async function mount(container) {
  root = container;
  try {
    const d = await loadData();
    META = d.META;
    SHOPS = d.SHOPS;
  } catch {
    root.innerHTML = '<section class="igs-wrap"><p class="igs-empty">データを読み込めませんでした。再読み込みしてください。 / Could not load the data. Please reload.</p></section>';
    return;
  }
  try {
    const m = await import('../../js/i18n.js');
    LANG = m.CURRENT_LANG || (typeof m.getLang === 'function' ? m.getLang() : 'zh') || 'zh';
  } catch { LANG = 'zh'; }
  render();
}

export function unmount() { root = null; }
