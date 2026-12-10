// shop-view.js — 游戏内商店一览（卡片版）
//
// 数据：features/in-game-shop/data/shop-prices.js（由 skydata 的 data/shop.json 生成，静态打包）。
// 上架状态：运行时按 skydata 的 data/events.json（活动时间窗，epoch 秒）算，取不到就标「—」，不猜。
// 口径：价格 0 的是免费试用/赠品类，默认隐藏，可勾选显示；名称对不上站内物品库的保留英文整理名。
// 样式自带注入，类名 igs- 前缀。

import { escapeHtml } from '../../js/i18n.js';

const LANGS = ['zh', 'ja', 'en', 'zh-TW', 'ko'];
const ICON_BASE = 'https://skyinfoweb.pages.dev';
let LANG = 'zh';

async function importWithRetry(path, test) {
  let last;
  for (let i = 0; i < 3; i += 1) {
    try {
      const mod = await import(path + (i ? `?r=${Date.now()}` : ''));
      if (test(mod)) return mod;
      throw new Error('bad module');
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw last;
}

const EVENTS_URLS = [
  'https://voidcipher3.github.io/skydata/data/events.json',
  'https://cdn.jsdelivr.net/gh/VoidCipher3/skydata@main/data/events.json',
];

const STR = {
  zh: {
    title: '游戏内商店一览',
    sub: '魔法店 · 道具店 · 道具铺 · 玩具店 · 染料店 · 活动摊（共 {n} 条，含免费）',
    tabAll: '全部', tabPacks: '礼包', tabPrice: '游戏内价目',
    packGift: '可赠送', packTier: 'Tier {n}', packContains: '内容物：', packPlatform: '限 {p}',
    all: '全部',
    shopSpell: '魔法店', shopItem: '道具店', shopProp: '道具铺', shopMischief: '捣蛋节',
    shopDye: '染料店', shopToy: '玩具店', shopEvent: '活动摊', shopOther: '其它',
    search: '搜名字…',
    fCurrency: '币别',
    evAll: '全部活动', stAll: '全部状态',
    stPermanent: '常驻', stOn: '上架中', stSoon: '即将上架', stOff: '已下架', stUnknown: '—',
    typeAll: '全部类别',
    typeConsumable: '消耗品', typeUnlock: '物品', typeUpgrade: '升级', typeCurrency: '货币', typeLoot: '宝箱',
    sortDefault: '预设', sortPriceAsc: '价格低→高', sortPriceDesc: '价格高→低', sortName: '名称',
    hideFree: '隐藏免费项目',
    perCycle: '每次上限 {n}',
    content: '内容物',
    free: '免费',
    candle: '蜡烛', heart: '爱心', season: '季蜡', dye: '染料', prestige: '升华', otherCur: '—',
    rsDaily: '每日刷新', rsWeekly: '每周刷新', rsMonthly: '每月刷新', rsYearly: '常驻／每年刷新',
    cdEnd: '剩 {d} 天 {h} 小时 结束于 {t}',
    cdEndShort: '剩 {h} 小时 {m} 分 结束于 {t}',
    cdStart: '{d} 天后开始 开始于 {t}',
    cdStartShort: '{h} 小时后开始 开始于 {t}',
    permLine: '长期在售',
    count: '共 {n} 条',
    empty: '没有符合条件的条目。',
    loadFail: '数据加载失败，请刷新重试。',
    note: '来源：skydata 的游戏内商店数据（{d} 抓取，原始 {raw} 条）。价格为游戏内货币；价格 0 的是免费试用/赠品类，默认隐藏。上架状态按活动时间窗实时判断（JST），时间窗未收录的标「—」。名称对不上站内物品库的保留游戏内部英文名；币别标签按上游原始代码生成：candles／heart／prestige／color_*，以及 event_candle_days_of_某某（如「甜品咖啡蜡烛」）。',
  },
  ja: {
    title: 'ゲーム内ショップ一覧',
    sub: 'スペルショップ・アイテムショップ・プロップショップ・おもちゃ屋・染料屋・イベント屋台（全 {n} 件・無料含む）',
    tabAll: 'すべて', tabPacks: 'セット', tabPrice: 'ショップ価格',
    packGift: 'ギフト可', packTier: 'Tier {n}', packContains: '内容物：', packPlatform: '{p} のみ',
    all: 'すべて',
    shopSpell: 'スペルショップ', shopItem: 'アイテムショップ', shopProp: 'プロップショップ', shopMischief: 'いたずらな日々',
    shopDye: '染料屋', shopToy: 'おもちゃ屋', shopEvent: 'イベント屋台', shopOther: 'その他',
    search: '名前で検索…',
    fCurrency: '通貨',
    evAll: 'すべてのイベント', stAll: 'すべての状態',
    stPermanent: '常設', stOn: '販売中', stSoon: '販売予定', stOff: '終了', stUnknown: '—',
    typeAll: 'すべての種類',
    typeConsumable: '消耗品', typeUnlock: 'アイテム', typeUpgrade: 'アップグレード', typeCurrency: '通貨', typeLoot: '宝箱',
    sortDefault: '既定', sortPriceAsc: '価格が安い順', sortPriceDesc: '価格が高い順', sortName: '名前',
    hideFree: '無料を隠す',
    perCycle: '1回の上限 {n}',
    content: '内容物',
    free: '無料',
    candle: 'キャンドル', heart: 'ハート', season: 'シーズンキャンドル', dye: '染料', prestige: '昇華', otherCur: '—',
    rsDaily: '毎日リセット', rsWeekly: '毎週リセット', rsMonthly: '毎月リセット', rsYearly: '常設／毎年リセット',
    cdEnd: '残り {d} 日 {h} 時間 終了 {t}',
    cdEndShort: '残り {h} 時間 {m} 分 終了 {t}',
    cdStart: '{d} 日後に開始 開始 {t}',
    cdStartShort: '{h} 時間後に開始 開始 {t}',
    permLine: '常時販売',
    count: '全 {n} 件',
    empty: '条件に合うものはありません。',
    loadFail: 'データを読み込めませんでした。再読み込みしてください。',
    note: '出典：skydata のゲーム内ショップデータ（{d} 取得、元 {raw} 件）。価格はゲーム内通貨です。価格 0 は無料のお試し／配布系で、既定では隠しています。販売状態はイベントの時間帯からリアルタイムに判定（JST）し、時間帯が未収録のものは「—」です。名前が照合できなかったものはゲーム内部の英語名のまま、通貨 prestige は「昇華」と表示しています。',
  },
  en: {
    title: 'In-game Shop List',
    sub: 'Spell shop · Item shop · Prop shop · Toy shop · Dye shop · Event stall ({n} entries, free included)',
    tabAll: 'All', tabPacks: 'Packs', tabPrice: 'Shop prices',
    packGift: 'Giftable', packTier: 'Tier {n}', packContains: 'Includes: ', packPlatform: 'Only {p}',
    all: 'All',
    shopSpell: 'Spell shop', shopItem: 'Item shop', shopProp: 'Prop shop', shopMischief: 'Mischief',
    shopDye: 'Dye shop', shopToy: 'Toy shop', shopEvent: 'Event stall', shopOther: 'Other',
    search: 'Search names…',
    fCurrency: 'Currency',
    evAll: 'All events', stAll: 'All statuses',
    stPermanent: 'Permanent', stOn: 'On sale', stSoon: 'Coming soon', stOff: 'Ended', stUnknown: '—',
    typeAll: 'All types',
    typeConsumable: 'Consumable', typeUnlock: 'Item', typeUpgrade: 'Upgrade', typeCurrency: 'Currency', typeLoot: 'Loot box',
    sortDefault: 'Default', sortPriceAsc: 'Price low→high', sortPriceDesc: 'Price high→low', sortName: 'Name',
    hideFree: 'Hide free items',
    perCycle: 'Limit {n} per cycle',
    content: 'Contents',
    free: 'Free',
    candle: 'candles', heart: 'hearts', season: 'season candles', dye: 'dye', prestige: 'ascended', otherCur: '—',
    rsDaily: 'Resets daily', rsWeekly: 'Resets weekly', rsMonthly: 'Resets monthly', rsYearly: 'Permanent / yearly',
    cdEnd: '{d}d {h}h left · ends {t}',
    cdEndShort: '{h}h {m}m left · ends {t}',
    cdStart: 'Starts in {d}d · {t}',
    cdStartShort: 'Starts in {h}h · {t}',
    permLine: 'Always available',
    count: '{n} entries',
    empty: 'Nothing matches these filters.',
    loadFail: 'Could not load the data. Please reload.',
    note: 'Source: skydata in-game shop data (fetched {d}, {raw} entries). Prices are in-game currencies. Entries priced 0 are free trial / gift items and are hidden by default. Sale status is computed live from event time windows (JST); entries without windows show “—”. Names that could not be matched to our item catalog keep the game’s internal English name; the prestige currency is shown as “ascended”.',
  },
  'zh-TW': {
    title: '遊戲內商店一覽',
    sub: '魔法店 · 道具店 · 道具鋪 · 玩具店 · 染料店 · 活動攤（共 {n} 筆，含免費）',
    tabAll: '全部', tabPacks: '禮包', tabPrice: '遊戲內價目',
    packGift: '可贈送', packTier: 'Tier {n}', packContains: '內容物：', packPlatform: '限 {p}',
    all: '全部',
    shopSpell: '魔法店', shopItem: '道具店', shopProp: '道具鋪', shopMischief: '搗蛋節',
    shopDye: '染料店', shopToy: '玩具店', shopEvent: '活動攤', shopOther: '其它',
    search: '搜名字…',
    fCurrency: '幣別',
    evAll: '全部活動', stAll: '全部狀態',
    stPermanent: '常駐', stOn: '上架中', stSoon: '即將上架', stOff: '已下架', stUnknown: '—',
    typeAll: '全部類別',
    typeConsumable: '消耗品', typeUnlock: '物品', typeUpgrade: '升級', typeCurrency: '貨幣', typeLoot: '寶箱',
    sortDefault: '預設', sortPriceAsc: '價格低→高', sortPriceDesc: '價格高→低', sortName: '名稱',
    hideFree: '隱藏免費項目',
    perCycle: '每次上限 {n}',
    content: '內容物',
    free: '免費',
    candle: '蠟燭', heart: '愛心', season: '季蠟', dye: '染料', prestige: '昇華', otherCur: '—',
    rsDaily: '每日刷新', rsWeekly: '每週刷新', rsMonthly: '每月刷新', rsYearly: '常駐／每年刷新',
    cdEnd: '剩 {d} 天 {h} 小時 結束於 {t}',
    cdEndShort: '剩 {h} 小時 {m} 分 結束於 {t}',
    cdStart: '{d} 天後開始 開始於 {t}',
    cdStartShort: '{h} 小時後開始 開始於 {t}',
    permLine: '長期在售',
    count: '共 {n} 筆',
    empty: '沒有符合條件的條目。',
    loadFail: '資料載入失敗，請重新整理。',
    note: '來源：skydata 的遊戲內商店資料（{d} 抓取，原始 {raw} 筆）。價格為遊戲內貨幣；價格 0 的是免費試用／贈品類，預設隱藏。上架狀態依活動時間窗即時判斷（JST），缺時間窗的標「—」。名稱對不上站內物品庫的保留遊戲內部英文名；幣別裡的 prestige 顯示為「昇華」。',
  },
  ko: {
    title: '게임 내 상점 목록',
    sub: '주문 상점 · 아이템 상점 · 소품 상점 · 장난감 가게 · 염료 가게 · 이벤트 노점 ({n}건, 무료 포함)',
    tabAll: '전체', tabPacks: '패키지', tabPrice: '상점 가격표',
    packGift: '선물 가능', packTier: 'Tier {n}', packContains: '내용물: ', packPlatform: '{p} 전용',
    all: '전체',
    shopSpell: '주문 상점', shopItem: '아이템 상점', shopProp: '소품 상점', shopMischief: '장난의 날들',
    shopDye: '염료 가게', shopToy: '장난감 가게', shopEvent: '이벤트 노점', shopOther: '기타',
    search: '이름 검색…',
    fCurrency: '재화',
    evAll: '모든 이벤트', stAll: '모든 상태',
    stPermanent: '상시', stOn: '판매 중', stSoon: '판매 예정', stOff: '종료', stUnknown: '—',
    typeAll: '모든 분류',
    typeConsumable: '소모품', typeUnlock: '아이템', typeUpgrade: '업그레이드', typeCurrency: '재화', typeLoot: '상자',
    sortDefault: '기본', sortPriceAsc: '가격 낮은순', sortPriceDesc: '가격 높은순', sortName: '이름',
    hideFree: '무료 숨기기',
    perCycle: '회차당 한도 {n}',
    content: '내용물',
    free: '무료',
    candle: '양초', heart: '하트', season: '시즌 양초', dye: '염료', prestige: '승화', otherCur: '—',
    rsDaily: '매일 초기화', rsWeekly: '매주 초기화', rsMonthly: '매월 초기화', rsYearly: '상시／매년 초기화',
    cdEnd: '{d}일 {h}시간 남음 · {t} 종료',
    cdEndShort: '{h}시간 {m}분 남음 · {t} 종료',
    cdStart: '{d}일 후 시작 · {t}',
    cdStartShort: '{h}시간 후 시작 · {t}',
    permLine: '상시 판매',
    count: '{n}건',
    empty: '조건에 맞는 항목이 없습니다.',
    loadFail: '데이터를 불러오지 못했습니다. 새로고침해 주세요.',
    note: '출처: skydata 게임 내 상점 데이터({d} 수집, 원본 {raw}건). 가격은 게임 내 재화입니다. 가격 0은 무료 체험／증정 항목으로 기본 숨김입니다. 판매 상태는 이벤트 시간대에서 실시간 계산(JST)하며, 시간대가 없는 항목은 「—」입니다. 이름을 대조하지 못한 항목은 게임 내부 영어 이름 그대로이며, prestige 재화는 「승화」로 표시합니다.',
  },
};

const EVENT_LABEL = {
  global_halloween: { zh: '捣蛋节', ja: 'いたずらな日々', en: 'Mischief', 'zh-TW': '搗蛋節', ko: '장난의 날들' },
  global_feast: { zh: '宴会节', ja: '宴会節', en: 'Feast', 'zh-TW': '宴會節', ko: '연회 축제' },
  global_feast_wonderland: { zh: '宴会节·奇境', ja: '宴会節ワンダー', en: 'Feast Wonderland', 'zh-TW': '宴會節·奇境', ko: '연회 축제 원더' },
  feast_toyvendorforever: { zh: '宴会节玩具摊', ja: '宴会節おもちゃ', en: 'Feast toys', 'zh-TW': '宴會節玩具攤', ko: '연회 축제 장난감' },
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
  global_camping: { zh: '露营', ja: 'キャンプ', en: 'Camping', 'zh-TW': '露營', ko: '캠핑' },
};

const SHOP_ORDER = ['spell', 'item', 'prop', 'mischief', 'dye', 'toy', 'event', 'other'];
const SHOP_KEY = { spell: 'shopSpell', item: 'shopItem', prop: 'shopProp', mischief: 'shopMischief', dye: 'shopDye', toy: 'shopToy', event: 'shopEvent', other: 'shopOther' };
const TYPE_KEY = { consumable: 'typeConsumable', inventory_unlock: 'typeUnlock', inventory_unlock_upgrade: 'typeUpgrade', currency: 'typeCurrency', lootbox: 'typeLoot' };
const CUR_ORDER = ['candle', 'heart', 'season', 'dye', 'prestige', 'other'];
const CUR_KEY = { candle: 'candle', heart: 'heart', season: 'season', dye: 'dye', prestige: 'prestige', other: 'otherCur' };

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

const state = { tab: 'all', shop: 'all', event: 'all', status: 'all', cur: 'all', type: 'all', sort: 'default', q: '', hideFree: true };
let ROWS = [];
let PACKS = [];
let META = { source: '', fetched: '--', raw: 0, total: 0 };
let WINDOWS = null;
let root = null;

function t() { return STR[LANGS.includes(LANG) ? LANG : 'zh']; }
function lg() { return LANGS.includes(LANG) ? LANG : 'zh'; }

function evLabel(code) {
  if (!code) return '';
  const row = EVENT_LABEL[code];
  if (row) return row[lg()] || row.en;
  if (/^weekly_dye_rotation/.test(code)) return { ja: '染料ローテーション', en: 'Dye rotation' }[lg()] || '染料轮换';
  if (/^weekly_prop_rotation/.test(code)) return { ja: 'プロップローテーション', en: 'Prop rotation' }[lg()] || '道具轮换';
  if (/^radiance_/.test(code)) return { ja: '光に染まるイベント', en: 'Radiant Light' }[lg()] || '染光活动';
  if (/^quest_/.test(code)) return { ja: 'クエスト報酬', en: 'Quest reward' }[lg()] || '任务奖励';
  if (/^season_/.test(code)) return { ja: 'シーズンショップ', en: 'Season shop' }[lg()] || '季节商店';
  return code.replace(/^global_/, '').replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
}

function nameOf(row) {
  const m = /^color[\s_]([a-z]+)/i.exec(String(row.n));
  if (m) {
    const d = DYE[m[1].toLowerCase()];
    if (d) return { text: d[lg()] || d.en, en: false };
  }
  return { text: row.n, en: !row.z };
}

const EVENT_CUR = {
  pastrycafe: { zh: '甜品咖啡', ja: 'カフェ', en: 'Café', 'zh-TW': '甜品咖啡', ko: '카페' },
  twinribbon: { zh: '双丝带', ja: 'ツインリボン', en: 'Twin Ribbon', 'zh-TW': '雙絲帶', ko: '트윈리본' },
  feast: { zh: '宴会节', ja: '宴会節', en: 'Feast', 'zh-TW': '宴會節', ko: '연회 축제' },
  nature: { zh: '自然日', ja: '自然の日', en: 'Nature', 'zh-TW': '自然日', ko: '자연의 날' },
  color: { zh: '色彩日', ja: '色彩の日', en: 'Color', 'zh-TW': '色彩日', ko: '색채의 날' },
  mischief: { zh: '捣蛋节', ja: 'いたずらな日々', en: 'Mischief', 'zh-TW': '搗蛋節', ko: '장난의 날들' },
  sky: { zh: '天空节', ja: 'スカイフェスト', en: 'SkyFest', 'zh-TW': '天空節', ko: '스카이페스트' },
  treasure: { zh: '寻宝日', ja: '宝探し', en: 'Treasure', 'zh-TW': '尋寶日', ko: '보물찾기' },
  bloom: { zh: '花憩节', ja: '花憩り', en: 'Bloom', 'zh-TW': '花憩節', ko: '꽃휴식' },
  competition: { zh: '竞技日', ja: '競技', en: 'Competition', 'zh-TW': '競技日', ko: '경쟁' },
  sunlight: { zh: '阳光挑战', ja: 'サンライト', en: 'Sunlight', 'zh-TW': '陽光挑戰', ko: '햇빛' },
  fortune: { zh: '幸运日', ja: '福の日々', en: 'Fortune', 'zh-TW': '幸運日', ko: '행운의 날들' },
  moonlight: { zh: '月光日', ja: '月光', en: 'Moonlight', 'zh-TW': '月光日', ko: '달빛' },
};

// 币别标签一律按上游原始代码生成，不自己起意译名
function curOf(row) {
  const s = t();
  const cc = row.cc || '';
  if (cc === 'candles') return s.candle;
  if (cc === 'heart') return s.heart;
  if (cc === 'prestige') return s.prestige;
  if (cc.startsWith('color_')) return s.dye;
  const ev = /^event_candle_days_of_(\w+)/.exec(cc);
  if (ev) {
    const e = EVENT_CUR[ev[1]];
    const name = e ? (e[lg()] || e.en) : ev[1];
    return lg() === 'ja' ? `${name}のキャンドル` : lg() === 'en' ? `${name} candles` : `${name}蜡烛`;
  }
  return cc || s.otherCur;
}
function resetLabel(r) { const s = t(); return { d: s.rsDaily, w: s.rsWeekly, m: s.rsMonthly, y: s.rsYearly }[r] || ''; }
function statusLabel(st) { const s = t(); return { perm: s.stPermanent, on: s.stOn, soon: s.stSoon, off: s.stOff, unknown: s.stUnknown }[st] || ''; }

function windowOf(code) {
  if (!WINDOWS || !code) return null;
  const w = WINDOWS[code];
  return w && w.length ? w : null;
}

function isLong(row) {
  if (!WINDOWS || !row.e) return false;
  const w = WINDOWS[row.e];
  return Array.isArray(w) && w.length === 0;
}

function statusOf(row) {
  if (!row.e) return 'perm';
  if (isLong(row)) return 'perm';
  const w = windowOf(row.e);
  if (!w) return 'unknown';
  const now = Math.floor(Date.now() / 1000);
  let started = false;
  let future = null;
  for (const [a, b] of w) {
    if (now >= a && now <= b) return 'on';
    if (a > now) future = future === null ? a : Math.min(future, a);
    if (a <= now) started = true;
  }
  if (future !== null) return 'soon';
  return started ? 'off' : 'unknown';
}

function activeWindow(row) {
  const w = windowOf(row.e);
  if (!w) return null;
  const now = Math.floor(Date.now() / 1000);
  let next = null;
  for (const [a, b] of w) {
    if (now >= a && now <= b) return { a, b };
    if (a > now && (!next || a < next.a)) next = { a, b };
  }
  return next;
}

function fmtTime(ts) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(ts * 1000));
  const g = {};
  parts.forEach((x) => { g[x.type] = x.value; });
  return `${g.year}/${g.month}/${g.day} ${String(Number(g.hour) % 24).padStart(2, '0')}:${g.minute}`;
}

function countdownLine(row) {
  const s = t();
  const st = statusOf(row);
  if (st === 'perm') return s.permLine;
  const w = activeWindow(row);
  if (!w) return '';
  const now = Math.floor(Date.now() / 1000);
  if (st === 'on') {
    const left = Math.max(0, w.b - now);
    const days = Math.floor(left / 86400);
    const hours = Math.floor((left % 86400) / 3600);
    const mins = Math.floor((left % 3600) / 60);
    return days >= 1
      ? s.cdEnd.replace('{d}', days).replace('{h}', hours).replace('{t}', fmtTime(w.b))
      : s.cdEndShort.replace('{h}', hours).replace('{m}', mins).replace('{t}', fmtTime(w.b));
  }
  if (st === 'soon') {
    const left = Math.max(0, w.a - now);
    const days = Math.floor(left / 86400);
    const hours = Math.floor((left % 86400) / 3600);
    return days >= 1
      ? s.cdStart.replace('{d}', days).replace('{t}', fmtTime(w.a))
      : s.cdStartShort.replace('{h}', hours).replace('{t}', fmtTime(w.a));
  }
  return '';
}

function filtered() {
  let list = ROWS.filter((r) => {
    if (state.hideFree && r.p === 0) return false;
    if (state.shop !== 'all' && r.k !== state.shop) return false;
    if (state.cur !== 'all') {
      const cc = r.cc || '';
      if (state.cur === 'color_*' ? !cc.startsWith('color_') : cc !== state.cur) return false;
    }
    if (state.type !== 'all' && (r.t || 'other') !== state.type) return false;
    if (state.event !== 'all' && evLabel(r.e) !== state.event) return false;
    if (state.status !== 'all' && statusOf(r) !== state.status) return false;
    if (state.q && !String(r.n).toLowerCase().includes(state.q.toLowerCase())) return false;
    return true;
  });
  if (state.sort === 'priceAsc') list = list.slice().sort((a, b) => a.p - b.p || a.n.localeCompare(b.n));
  else if (state.sort === 'priceDesc') list = list.slice().sort((a, b) => b.p - a.p || a.n.localeCompare(b.n));
  else if (state.sort === 'name') list = list.slice().sort((a, b) => a.n.localeCompare(b.n));
  else list = list.slice().sort((a, b) => SHOP_ORDER.indexOf(a.k) - SHOP_ORDER.indexOf(b.k) || a.p - b.p);
  return list;
}

function cardHtml(r) {
  const s = t();
  const nm = nameOf(r);
  const st = statusOf(r);
  const cd = countdownLine(r);
  const chips = [];
  if (r.t && TYPE_KEY[r.t]) chips.push(s[TYPE_KEY[r.t]]);
  if (r.m > 1) chips.push(s.perCycle.replace('{n}', r.m));
  const raw = r.i || '';
  const src = raw ? (raw.charAt(0) === '@' ? raw.slice(1) : ICON_BASE + raw) : '';
  const thumb = src
    ? `<img class="igs-thumb" src="${escapeHtml(src)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
    : '';
  return `
    <article class="igs-card igs-card--${st}">
      <div class="igs-card__top">
        <h3 class="igs-name${nm.en ? ' igs-name--en' : ''}">${escapeHtml(nm.text)}${r.q > 1 ? `<span class="igs-q">×${r.q}</span>` : ''}</h3>
        <span class="igs-badge igs-badge--${st}">${escapeHtml(statusLabel(st))}</span>
      </div>
      <div class="igs-card__price">${r.p > 0 ? `<b>${r.p}</b> <span>${escapeHtml(curOf(r))}</span>` : `<i class="igs-free">${escapeHtml(s.free)}</i>`}</div>
      ${chips.length ? `<div class="igs-tags">${chips.map((x) => `<span>${escapeHtml(x)}</span>`).join('')}</div>` : ''}
      ${thumb ? `<div class="igs-card__content"><span class="igs-lbl">${escapeHtml(s.content)}</span>${thumb}</div>` : ''}
      <div class="igs-card__foot">
        <div class="igs-cd${cd ? '' : ' igs-cd--dim'}">${escapeHtml(cd || resetLabel(r.r))}</div>
        <div class="igs-code">${escapeHtml(r.e || resetLabel(r.r) || '—')}</div>
      </div>
    </article>`;
}

function curOptions() {
  const seen = new Map();
  ROWS.forEach((r) => {
    if (!r.cc) return;
    // 11 种 color_* 都是染料，合成一项
    const key = r.cc.startsWith('color_') ? 'color_*' : r.cc;
    if (!seen.has(key)) seen.set(key, { ...r, cc: key });
  });
  const famIdx = (cc) => {
    if (cc === 'candles') return 0;
    if (cc === 'heart') return 1;
    if (cc.startsWith('event_candle')) return 2;
    if (cc === 'prestige') return 3;
    if (cc === 'color_*' || cc.startsWith('color_')) return 4;
    return 5;
  };
  return [...seen.values()].sort((a, b) => famIdx(a.cc) - famIdx(b.cc) || String(a.cc).localeCompare(String(b.cc)));
}

const PACK_CUR = {
  candles: { zh: '蜡烛', ja: 'キャンドル', en: 'candles', 'zh-TW': '蠟燭', ko: '양초' },
  season_candle: { zh: '季蜡', ja: 'シーズンキャンドル', en: 'season candles', 'zh-TW': '季蠟', ko: '시즌 양초' },
  season_pass_token: { zh: '季票', ja: 'シーズンパス', en: 'season pass', 'zh-TW': '季票', ko: '시즌 패스' },
  color_white: { zh: '白色染料', ja: '白の染料', en: 'white dye', 'zh-TW': '白色染料', ko: '흰색 염료' },
  color_black: { zh: '黑色染料', ja: '黒の染料', en: 'black dye', 'zh-TW': '黑色染料', ko: '검정 염료' },
};

function fmtNum(v) { return Number.isInteger(v) ? String(v) : String(v); }

function usdPrice(pk) {
  const pr = pk.pr || {};
  const u = pr.USD;
  if (u !== undefined) return `<b>$${u.toFixed(2)}</b>`;
  const k = Object.keys(pr)[0];
  if (k) return `<b>${escapeHtml(k)} ${escapeHtml(String(pr[k]))}</b>`;
  return '<b class="igs-na">—</b>';
}

function otherPrices(pk) {
  const pr = pk.pr || {};
  return Object.keys(pr).filter((k) => k !== 'USD').map((k) => `${escapeHtml(k)} ${escapeHtml(String(pr[k]))}`).join(' · ');
}

function packCurLabel(c) {
  const row = PACK_CUR[c];
  if (row) return row[lg()] || row.en;
  return c;
}

const PACK_ORDER = { on: 0, soon: 1, perm: 2, unknown: 3, off: 4 };

function packCardHtml(pk) {
  const s = t();
  const st = statusOf(pk);
  const cd = countdownLine(pk);
  const tags = [s.packTier.replace('{n}', pk.tier)];
  if (pk.g) tags.push(s.packGift);
  if (pk.pf) tags.push(s.packPlatform.replace('{p}', pk.pf));
  const bonus = (pk.b || []).map(([c, n]) => `${packCurLabel(c)} ×${n}`).join('，');
  const raw = pk.i || '';
  const src = raw ? (raw.charAt(0) === '@' ? raw.slice(1) : ICON_BASE + raw) : '';
  return `
    <article class="igs-card igs-card--${st}">
      <div class="igs-card__top">
        <h3 class="igs-name">${escapeHtml(pk.n)}</h3>
        <span class="igs-badge igs-badge--${st}">${escapeHtml(statusLabel(st))}</span>
      </div>
      <div class="igs-card__price">${usdPrice(pk)}</div>
      ${otherPrices(pk) ? `<div class="igs-prices2">${otherPrices(pk)}</div>` : ''}
      <div class="igs-tags">${tags.map((x) => `<span>${escapeHtml(x)}</span>`).join('')}</div>
      ${pk.de ? `<div class="igs-desc">${escapeHtml(pk.de)}</div>` : ''}
      <div class="igs-card__content">${bonus || src ? `<span class="igs-lbl">${escapeHtml(s.packContains)}</span>` : ''}${bonus ? `<span class="igs-bonus">${escapeHtml(bonus)}</span>` : ''}${src ? `<img class="igs-thumb" src="${escapeHtml(src)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</div>
      <div class="igs-card__foot">
        <div class="igs-cd${cd ? '' : ' igs-cd--dim'}">${escapeHtml(cd || s.permLine)}</div>
        <div class="igs-code">${escapeHtml(pk.e || pk.id)}</div>
      </div>
    </article>`;
}

function packSection() {
  const s = t();
  const list = PACKS.slice().sort((a, b) => (PACK_ORDER[statusOf(a)] - PACK_ORDER[statusOf(b)]) || (parseFloat(a.usd || 0) - parseFloat(b.usd || 0)));
  if (!list.length) return '';
  return `
    <div class="igs-group igs-group--pack">
      <h2>${escapeHtml(s.tabPacks)} <span class="igs-gcnt">${list.length}</span></h2>
      <div class="igs-grid">${list.map(packCardHtml).join('')}</div>
    </div>`;
}

function option(value, label, cur) {
  return `<option value="${escapeHtml(value)}"${cur === value ? ' selected' : ''}>${escapeHtml(label)}</option>`;
}

function listHtml() {
  const s = t();
  const parts = [];
  if (state.tab !== 'price') parts.push(packSection());
  if (state.tab !== 'iap') {
    const list = filtered();
    if (!list.length) parts.push(`<p class="igs-empty">${escapeHtml(s.empty)}</p>`);
    else if (state.sort === 'default') {
      parts.push(SHOP_ORDER.filter((k) => list.some((r) => r.k === k)).map((k) => {
        const rows = list.filter((r) => r.k === k);
        return `
      <div class="igs-group">
        <h2>${escapeHtml(s[SHOP_KEY[k]] || k)} <span class="igs-gcnt">${rows.length}</span></h2>
        <div class="igs-grid">${rows.map(cardHtml).join('')}</div>
      </div>`;
      }).join(''));
    } else {
      parts.push(`<div class="igs-grid">${list.map(cardHtml).join('')}</div>`);
    }
  }
  return parts.join('');
}

function render() {
  const s = t();
  const events = [...new Set(ROWS.map((r) => evLabel(r.e)).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const chips = ['<button class="igs-chip igs-chip--on" data-shop="all">' + escapeHtml(s.all) + '</button>']
    .concat(SHOP_ORDER.filter((k) => ROWS.some((r) => r.k === k))
      .map((k) => `<button class="igs-chip" data-shop="${k}">${escapeHtml(s[SHOP_KEY[k]] || k)}</button>`));

  root.innerHTML = `
    <section class="igs-wrap">
      <header class="igs-head">
        <h1>${escapeHtml(s.title)}</h1>
        <p>${escapeHtml(s.sub.replace('{n}', META.total))}</p>
      </header>
      <div class="igs-tabs">
        ${[['all', s.tabAll], ['iap', s.tabPacks], ['price', s.tabPrice]].map(([k, l]) => `<button class="igs-tab${state.tab === k ? ' igs-tab--on' : ''}" data-tab="${k}">${escapeHtml(l)}${k === 'iap' ? ` <em>${PACKS.length}</em>` : k === 'price' ? ` <em>${META.total}</em>` : ''}</button>`).join('')}
      </div>
      <div class="igs-filters"${state.tab === 'iap' ? ' hidden' : ''}>
      <div class="igs-chips">${chips.join('')}</div>
      <div class="igs-bar">
        <input class="igs-search" type="search" placeholder="${escapeHtml(s.search)}" value="${escapeHtml(state.q)}">
        <select class="igs-select" data-f="event">${option('all', s.evAll, state.event)}${events.map((e) => option(e, e, state.event)).join('')}</select>
        <select class="igs-select" data-f="status">${option('all', s.stAll, state.status)}${['perm', 'on', 'soon', 'off', 'unknown'].map((k) => option(k, statusLabel(k), state.status)).join('')}</select>
        <select class="igs-select" data-f="cur">${option('all', s.fCurrency, state.cur)}${curOptions().map((r) => option(r.cc, curOf(r), state.cur)).join('')}</select>
        <select class="igs-select" data-f="type">${option('all', s.typeAll, state.type)}${['consumable', 'inventory_unlock', 'inventory_unlock_upgrade', 'currency', 'lootbox'].map((k) => option(k, s[TYPE_KEY[k]], state.type)).join('')}</select>
        <select class="igs-select" data-f="sort">${['default', 'priceAsc', 'priceDesc', 'name'].map((k) => option(k, { default: s.sortDefault, priceAsc: s.sortPriceAsc, priceDesc: s.sortPriceDesc, name: s.sortName }[k], state.sort)).join('')}</select>
        <label class="igs-check"><input type="checkbox" class="igs-hidefree"${state.hideFree ? ' checked' : ''}><span>${escapeHtml(s.hideFree)}</span></label>
      </div>
      </div>
      <div class="igs-count" id="igs-count"></div>
      <div class="igs-list">${listHtml()}</div>
      <p class="igs-foot">${escapeHtml(s.note.replace('{d}', META.fetched).replace('{raw}', META.raw))}</p>
    </section>
    <style>
      .igs-wrap { padding: 22px 18px 56px; max-width: 1180px; margin: 0 auto; }
      .igs-head h1 { margin: 0 0 6px; font-size: 22px; }
      .igs-head p { margin: 0 0 14px; font-size: 12.5px; color: var(--muted, #6b7280); }
      .igs-tabs { display: flex; gap: 6px; margin: 0 0 12px; flex-wrap: wrap; }
      .igs-tab { font: inherit; font-size: 12.5px; padding: 5px 12px; border-radius: 8px; border: 1px solid var(--line, #e5e7eb); background: var(--card, #fff); color: var(--muted, #4b5563); cursor: pointer; }
      .igs-tab--on { background: #2f6fed; border-color: #2f6fed; color: #fff; font-weight: 600; }
      .igs-tab em { font-style: normal; opacity: .75; font-size: 11px; margin-left: 2px; }
      .igs-filters[hidden] { display: none; }
      .igs-desc { font-size: 11.5px; line-height: 1.55; color: var(--muted, #55606d); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
      .igs-bonus { font-size: 11px; color: var(--muted, #4b5563); }
      .igs-prices2 { font-size: 11px; color: var(--muted, #6b7280); margin-top: 1px; }
      .igs-na { color: var(--muted, #6b7280); }
      .igs-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
      .igs-chip { font: inherit; font-size: 12px; padding: 4px 11px; border-radius: 999px; border: 1px solid var(--line, #e5e7eb); background: var(--card, #fff); color: var(--muted, #4b5563); cursor: pointer; }
      .igs-chip--on { background: var(--chip, #eef2f7); color: inherit; font-weight: 600; border-color: transparent; }
      .igs-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      .igs-search, .igs-select { font: inherit; font-size: 12.5px; padding: 5px 9px; border-radius: 8px; border: 1px solid var(--line, #e5e7eb); background: var(--card, #fff); color: inherit; }
      .igs-search { width: 160px; }
      .igs-check { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--muted, #4b5563); }
      .igs-count { font-size: 11.5px; color: var(--muted, #6b7280); margin: 12px 0 0; }
      .igs-group { margin: 18px 0 26px; }
      .igs-group h2 { font-size: 14px; margin: 0 0 8px; color: var(--muted, #4b5563); font-weight: 600; }
      .igs-gcnt { font-weight: 500; font-size: 11.5px; opacity: .65; margin-left: 4px; }
      .igs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(258px, 1fr)); gap: 12px; }
      .igs-card { display: flex; flex-direction: column; gap: 8px; padding: 13px 14px 11px; border: 1px solid var(--line, #e6e8ec); border-left: 3px solid var(--line, #e6e8ec); border-radius: 12px; background: var(--card, #fff); }
      .igs-card--on { border-left-color: #2fa36b; }
      .igs-card--soon { border-left-color: #e8873a; }
      .igs-card--perm { border-left-color: #9aa5b4; }
      .igs-card--off, .igs-card--unknown { border-left-color: #c9ced6; opacity: .75; }
      .igs-card__top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
      .igs-name { font-size: 14.5px; font-weight: 700; line-height: 1.35; margin: 0; }
      .igs-name--en { font-size: 13px; font-weight: 600; color: var(--muted, #55606d); }
      .igs-q { font-size: 11px; opacity: .7; margin-left: 3px; font-weight: 500; }
      .igs-badge { flex: 0 0 auto; font-size: 11px; padding: 2px 8px; border-radius: 999px; color: #fff; white-space: nowrap; }
      .igs-badge--on { background: #2fa36b; }
      .igs-badge--soon { background: #e8873a; }
      .igs-badge--perm { background: #6b7787; }
      .igs-badge--off { background: #9aa5b4; }
      .igs-badge--unknown { background: #b9c0ca; }
      .igs-card__price { display: flex; align-items: baseline; gap: 4px; }
      .igs-card__price b { font-size: 19px; font-weight: 700; }
      .igs-card__price span { font-size: 12.5px; color: var(--muted, #4b5563); }
      .igs-free { font-style: normal; font-size: 13px; color: var(--muted, #6b7280); }
      .igs-tags { display: flex; flex-wrap: wrap; gap: 5px; }
      .igs-tags span { font-size: 11px; padding: 1px 7px; border-radius: 5px; background: var(--chip, #f2f4f7); color: var(--muted, #4b5563); }
      .igs-card__content { display: flex; align-items: center; gap: 8px; }
      .igs-lbl { font-size: 11px; color: var(--muted, #6b7280); }
      .igs-thumb { width: 44px; height: 44px; object-fit: contain; border-radius: 8px; background: var(--chip, #f2f4f7); }
      .igs-card__foot { margin-top: auto; padding-top: 8px; border-top: 1px dashed var(--line, #eceff3); }
      .igs-cd { font-size: 11.5px; color: var(--muted, #4b5563); }
      .igs-cd--dim { color: var(--muted, #6b7280); }
      .igs-code { font-size: 10.5px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: #8b95a1; margin-top: 3px; word-break: break-all; }
      .igs-empty { font-size: 13px; color: var(--muted, #6b7280); padding: 18px 0; }
      .igs-foot { font-size: 11.5px; line-height: 1.6; color: var(--muted, #6b7280); margin-top: 18px; border-top: 1px solid var(--line, #e5e7eb); padding-top: 10px; }
      @media (max-width: 560px) {
        .igs-grid { grid-template-columns: 1fr; }
        .igs-search { flex: 1 1 40%; width: auto; }
        .igs-select { flex: 1 1 28%; }
      }
    </style>`;

  paint();
  root.querySelectorAll('.igs-tab').forEach((b) => b.addEventListener('click', () => {
    state.tab = b.dataset.tab;
    root.querySelectorAll('.igs-tab').forEach((x) => x.classList.toggle('igs-tab--on', x.dataset.tab === state.tab));
    const f = root.querySelector('.igs-filters');
    if (f) f.hidden = state.tab === 'iap';
    paint();
  }));
  root.querySelectorAll('.igs-chip').forEach((b) => b.addEventListener('click', () => {
    state.shop = b.dataset.shop;
    root.querySelectorAll('.igs-chip').forEach((x) => x.classList.toggle('igs-chip--on', x.dataset.shop === state.shop));
    paint();
  }));
  root.querySelectorAll('.igs-select').forEach((sel) => sel.addEventListener('change', () => {
    state[sel.dataset.f] = sel.value;
    paint();
  }));
  const hf = root.querySelector('.igs-hidefree');
  if (hf) hf.addEventListener('change', () => { state.hideFree = hf.checked; paint(); });
  const inp = root.querySelector('.igs-search');
  if (inp) {
    let timer = 0;
    inp.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => { state.q = inp.value.trim(); paint(); }, 120);
    });
  }
}

function paint() {
  const s = t();
  const list = root.querySelector('.igs-list');
  const cnt = root.querySelector('#igs-count');
  if (!list) return;
  const rows = filtered();
  list.innerHTML = listHtml();
  if (cnt) {
    const a = s.count.replace('{n}', rows.length);
    const b = `${s.tabPacks} ${PACKS.length}`;
    cnt.textContent = state.tab === 'iap' ? `${b}` : state.tab === 'price' ? a : `${b} · ${a}`;
  }
}

async function loadWindows() {
  for (const url of EVENTS_URLS) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      const ev = (j && j.events) || {};
      const out = {};
      const now = Math.floor(Date.now() / 1000);
      const minStart = 1500000000; // 2017-07 之后
      const maxSpan = 400 * 86400; // 活动时间窗不超过一年；跨几十年的当「长期」（如 PC 商店）
      const long = new Set();
      for (const [k, v] of Object.entries(ev)) {
        if (!v || !Array.isArray(v.w)) continue;
        const wins = [];
        for (const [a, b] of v.w) {
          if (!(a >= minStart) || !(b > a) || a > now + 3 * 365 * 86400) continue;
          if (b - a > maxSpan) { long.add(k); continue; }
          wins.push([a, b]);
        }
        if (wins.length) out[k] = wins;
        else if (long.has(k)) out[k] = [];
      }
      if (Object.keys(out).length) return { w: out, long };
    } catch { /* 换下一档 */ }
  }
  return null;
}

export async function mount(container) {
  root = container;
  try {
    const m = await import('../../js/i18n.js');
    LANG = m.CURRENT_LANG || (typeof m.getLang === 'function' ? m.getLang() : 'zh') || 'zh';
  } catch { LANG = 'zh'; }
  try {
    const d = await importWithRetry('./data/shop-prices.js', (mod) => Array.isArray(mod && mod.ROWS) && mod.ROWS.length > 0);
    ROWS = d.ROWS;
    META = d.META;
    try {
      const pk = await importWithRetry('./data/iap-packs.js', (mod) => Array.isArray(mod && mod.PACKS));
      PACKS = pk.PACKS || [];
    } catch { PACKS = []; }
  } catch {
    root.innerHTML = `<section class="igs-wrap"><p class="igs-empty">${escapeHtml(t().loadFail)}</p></section>`;
    return;
  }
  render();
  loadWindows().then((res) => { WINDOWS = res ? res.w : null; if (root && root.querySelector('.igs-list')) paint(); });
}

export function unmount() { root = null; }
