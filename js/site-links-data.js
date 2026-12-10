/* ================================================================
   「他のツール」一覧の元データ（tai-hubが唯一の編集元）。
   以前は item/site-links.json（https://taipak5000.github.io/tai-item/site-links.json）を
   起動のたびに取得していたが、独立サイトを閉じても tai-hub だけで完結するよう、
   このファイルに取り込んだ（js/site-links.js が使う）。ツールの追加・改名・並べ替えは
   ここを編集する。独立サイト側のサイドバーは引き続き item/site-links.json を見ているので、
   完全に移行するまでは両方を揃えて更新すること。

   id は tai-hub のルート名（#/<id>）と一致させる。path は旧サイトのURL
   （https://taipak5000.github.io/<path>/）の<path>で、旧サイトへ転送する時だけ使う。
   icon は js/icon-sprite.js のシンボルID、badgeTest は「test」バッジ表示。
   表示名は ja/en（companion のみ zh-TW/ko も使う。無い言語は en → ja の順で代替）。
   非公開のツール（tai-nomacan-pro）は js/site-links.js の HUB_ONLY_TOOLS に書く。
   ================================================================ */
export const SITE_LINK_TOOLS = [
  { id: 'item',           path: 'tai-item',         icon: 'i-folder',      ja: 'アイテム所持管理',       en: 'Item Collection Tracker',  zh: '道具持有管理',     'zh-TW': '道具持有管理',     ko: '아이템 보유 관리' },
  { id: 'emote',          path: 'tai-emote',        icon: 'i-masks',       ja: 'エモート所持率管理',     en: 'Emote Collection Tracker', zh: '动作持有率管理',   'zh-TW': '動作持有率管理',   ko: '감정표현 보유율 관리' },
  { id: 'share',          path: 'share',            icon: 'i-pin',         ja: '創作物管理ツール',       en: 'Creation Manager',         zh: '创作管理工具',     'zh-TW': '創作物管理工具',   ko: '창작물 관리 도구' },
  { id: 'tai-nomacan',    path: 'tai-nomacan',      icon: 'i-candle',      ja: 'ノマキャン計算機',       en: 'Candle Calculator',        zh: '普通蜡烛计算器',   'zh-TW': '一般蠟燭計算機',   ko: '일반 초 계산기' },
  { id: 'star-candle',    path: 'star-candle',      icon: 'i-star-candle', ja: '星のキャンドル計算機',   en: 'Star Candle Calculator',   zh: '升华蜡烛计算器',   'zh-TW': '星之蠟燭計算機',   ko: '별의 초 계산기' },
  { id: 'companion',      path: 'companion',        icon: 'i-sparkle',     ja: '精霊同行ツール',         en: 'Spirit Companion Tool',    zh: '先祖同行工具',     'zh-TW': '精靈同行工具',     ko: '정령 동행 도구' },
  { id: 'wings',          path: 'wings',            icon: 'i-wing',        ja: '羽トラッカー',           en: 'Wing Tracker',             zh: '翼数追踪器',       'zh-TW': '羽翼追蹤器',       ko: '날개 트래커' },
  { id: 'spirit-catalog', path: 'tai-catalog',      icon: 'i-tree',        ja: '精霊ツリー管理',         en: 'Spirit Tree Catalog',      zh: '先祖树管理',       'zh-TW': '精靈樹管理',       ko: '정령 트리 관리', badgeTest: true },
  { id: 'planner',        path: 'planner',          icon: 'i-sparkle',     ja: '光遇プランナー',         en: 'Sky Planner',              zh: '规划器',           'zh-TW': '規劃器',           ko: '플래너' },
  { id: 'friendship-tree', path: 'friendship-tree', icon: 'i-heart',       ja: 'フレンドツリー',         en: 'Friendship Tree',          zh: '好友树',           'zh-TW': '好友樹',           ko: '친구 트리', badgeTest: true },
  { id: 'friendship-tree-generator', path: 'friendship-tree-generator', icon: 'i-tree', ja: '先祖フレンドツリー生成', en: 'Spirit Friendship Tree Generator', zh: '先祖好友树生成', 'zh-TW': '先祖好友樹生成', ko: '정령 친구 트리 생성기', badgeTest: true },
  { id: 'height',          path: 'height',           icon: 'i-person',      ja: '身長チェック',           en: 'Height Checker',           zh: '身高查询',         'zh-TW': '身高查詢',         ko: '키 측정', badgeTest: true },
  { id: 'music',           path: 'music',            icon: 'i-music-note',  ja: '琴窓',                   en: 'Music Piano',             zh: '琴窗',             'zh-TW': '琴窗',             ko: '피아노', badgeTest: true },
  { id: 'calendar',        path: 'calendar',         icon: 'i-calendar',    ja: 'イベントカレンダー',     en: 'Event Calendar',          zh: '活动日历',         'zh-TW': '活動日曆',         ko: '이벤트 캘린더', badgeTest: true },
  { id: 'calendar-sub',    path: 'calendar-sub',     icon: 'i-calendar',    ja: 'カレンダー購読',         en: 'Calendar Subscription',   zh: '日历订阅',         'zh-TW': '日曆訂閱',         ko: '캘린더 구독', badgeTest: true },
  { id: 'daily-check',    path: 'daily-check',      icon: 'i-check',       ja: 'デイリーチェックシート', en: 'Daily Checklist',          zh: '每日检查表',       'zh-TW': '每日檢查表',       ko: '일일 체크표', badgeTest: true },
  { id: 'daily-quest',    path: 'daily-quest',      icon: 'i-check',       ja: 'デイリータスク（国際版＋中国版）', en: 'Daily Quests (Global + China)', zh: '每日任务（双服）', 'zh-TW': '每日任務（雙服）', ko: '일일 퀘스트（글로벌+중국）' },
  { id: 'creations',      path: 'creations',        icon: 'i-folder',      ja: '創作物管理',             en: 'Creations Manager',        zh: '创作物管理',       'zh-TW': '創作物管理',       ko: '창작물 관리', badgeTest: true },
  { id: 'timeline',       path: 'timeline',        icon: 'i-list',        ja: 'タイムライン',           en: 'Timeline',                 zh: '时间线',           'zh-TW': '時間線',           ko: '타임라인', badgeTest: true },
  { id: 'outfit-catalog',  path: 'outfit-catalog',   icon: 'i-folder',      ja: '衣装図鑑',               en: 'Outfit Catalog',           zh: '服饰图鉴',         'zh-TW': '服飾圖鑑',         ko: '의상 도감', badgeTest: true },
  { id: 'event-shop',     path: 'event-shop',      icon: 'i-calendar',    ja: 'イベントとショップ',     en: 'Events & Shops',           zh: '活动与商店',       'zh-TW': '活動與商店',       ko: '이벤트와 상점', badgeTest: true },
  { id: 'in-game-shop',   path: 'in-game-shop',     icon: 'i-cart',        ja: 'ゲーム内ショップ価格表', en: 'In-game Shop Prices',    zh: '游戏内商店价目',   'zh-TW': '遊戲內商店價目',   ko: '게임 내 상점 가격표' },
  { id: 'cn-events',      path: 'cn-events',       icon: 'i-calendar',    ja: '中国版イベント（日程と価格）', en: 'China Server Events',   zh: '国服活动（档期与价目）', 'zh-TW': '國服活動（檔期與價目）', ko: '중국 서버 이벤트（일정·가격）' },
  { id: 'shop',          path: 'shop',            icon: 'i-cart',        ja: '公式ショップ',           en: 'Official Shop',            zh: '官方商店',         'zh-TW': '官方商店',          ko: '공식 상점', badgeTest: true },
  { id: 'map',           path: 'map',             icon: 'i-map',         ja: 'ワールドマップ',         en: 'World Map',                zh: '互动地图',         'zh-TW': '互動地圖',          ko: '월드 맵', badgeTest: true },
  { id: 'tai-revisit',    path: 'tai-revisit',      icon: 'i-wing',        ja: '再訪精霊データベース',   en: 'Revisit Spirit Database',  zh: '复刻先祖数据库',   'zh-TW': '再訪精靈資料庫',   ko: '재방문 정령 데이터베이스' },
  { id: 'tai-score',      path: 'tai-score',        icon: 'i-music-note',  ja: '楽譜づくり',             en: 'Sheet Music Maker',        zh: '乐谱制作',         'zh-TW': '樂譜製作工具',     ko: '악보 제작 도구', badgeTest: true },
  { id: 'tai-card',       path: 'tai-card',         icon: 'i-card',        ja: '星紡ぎカード',           en: 'Self-Intro Card Maker',    zh: '星纺卡片',         'zh-TW': '星紡卡片',         ko: '별잣기 카드' },
  { id: 'data-transfer',  path: 'tai-transfer',     icon: 'i-sync',        ja: 'データ引継ぎ',           en: 'Data Transfer',            zh: '数据迁移',         'zh-TW': '資料轉移',         ko: '데이터 이전' },
  { id: 'tai-info',       path: 'tai-info',         icon: 'i-settings',    ja: '設定・クレジット',       en: 'Settings & Credits',       zh: '设置・制作名单',   'zh-TW': '設定・製作名單',   ko: '설정・크레딧' },
];
