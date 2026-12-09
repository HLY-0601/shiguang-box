// cn-events-view.js — 国服（网易）活动档期与价目
//
// 数据口径：
//   国际服日期用 PST/PDT（官方公告），国服用北京时间，两服档期不同，别混着看。
//   宴会节物品单价来自测试服前瞻，正式上线可能微调，页面上已标注。
// 来源：sky.163.com 更新公告 / 9game 爆料整理，2026-12-09 抓取。
// 样式自带注入，类名 cn- 前缀；不进 SW 壳、不加 css 文件。

import { escapeHtml } from '../../js/i18n.js';

const LANGS = ['zh', 'ja', 'en', 'zh-TW', 'ko'];
let LANG = 'zh';

const STR = {
  zh: {
    title: '国服活动',
    sub: '国服档期与宴会节价目 · 北京时间',
    schedule: '12 月档期',
    feast: '宴会节 2026',
    groupNewToken: '新物品 · 活动代币',
    groupNewCandle: '新物品 · 白蜡烛',
    groupRetCloth: '返场 · 服装',
    groupRetFurn: '返场 · 家具',
    groupHeart: '爱心兑换',
    groupPerm: '常驻兑换',
    packs: '返场礼包（人民币）',
    note: '宴会节物品单价取自测试服前瞻，正式上线可能微调；国际服同一活动是 12/18–2027/1/7，起止比国服早一天。',
  },
  ja: {
    title: '中国版イベント',
    sub: '中国版の日程と宴会節の価格 · 北京時間',
    schedule: '12月の日程',
    feast: '宴会節 2026',
    groupNewToken: '新規 · イベントトークン',
    groupNewCandle: '新規 · キャンドル',
    groupRetCloth: '復刻 · 衣装',
    groupRetFurn: '復刻 · 家具',
    groupHeart: 'ハート交換',
    groupPerm: '常設交換',
    packs: '復刻パック（人民元）',
    note: '宴会節の価格はテストサーバー先行情報のため、正式実装時に変わる可能性があります。グローバル版は 12/18–2027/1/7。',
  },
  en: {
    title: 'China Server Events',
    sub: 'CN schedule and Feast prices · Beijing time',
    schedule: 'December schedule',
    feast: 'Days of Feast 2026',
    groupNewToken: 'New · event tickets',
    groupNewCandle: 'New · candles',
    groupRetCloth: 'Returning · clothing',
    groupRetFurn: 'Returning · furniture',
    groupHeart: 'Heart exchange',
    groupPerm: 'Permanent',
    packs: 'Returning packs (CNY)',
    note: 'Feast item prices come from the test server preview and may change at launch. On global the same event runs Dec 18 – Jan 7, one day earlier than CN.',
  },
  ko: {
    title: '중국 서버 이벤트',
    sub: '중국 서버 일정과 연회 축제 가격 · 베이징 시간',
    schedule: '12월 일정',
    feast: '연회 축제 2026',
    groupNewToken: '신규 · 이벤트 토큰',
    groupNewCandle: '신규 · 양초',
    groupRetCloth: '복각 · 의상',
    groupRetFurn: '복각 · 가구',
    groupHeart: '하트 교환',
    groupPerm: '상시 교환',
    packs: '복각 패키지(위안)',
    note: '연회 축제 가격은 테스트 서버 선행 정보로, 정식 출시 시 달라질 수 있습니다. 글로벌은 12/18–2027/1/7.',
  },
};

const SCHEDULE = [
  { name: '时装节', range: '截至 12-16', note: '与宴会节衔接' },
  { name: '全图大蜡烛', range: '12-14 ~ 12-18', note: '宴会节前的攒蜡窗口' },
  { name: '宴会节', range: '12-19 ~ 2027-01-08', note: '遇境直接传送' },
];

const FEAT = { name: '宴会节', access: '遇境直接传送', currency: ['活动代币', '白蜡烛 / 爱心', '人民币礼包'] };

const GROUPS = [
  {
    key: 'groupNewToken',
    rows: [
      ['宴会盛装长裤', '27 代币', '上衣可染'],
      ['宴会盛装斗篷', '39 代币', '可染渐变'],
      ['花环颈饰', '12 代币', '不可染'],
    ],
  },
  {
    key: 'groupNewCandle',
    rows: [
      ['冰块大床', '24 蜡烛', ''],
      ['冰块壁炉', '21 蜡烛', '不能点火'],
      ['冰块长柜', '14 蜡烛', ''],
      ['冰块大沙发', '12 蜡烛', ''],
    ],
  },
  {
    key: 'groupRetCloth',
    rows: [
      ['粉色毛绒小披风', '83 蜡烛', ''],
      ['圣诞斗篷', '65 蜡烛', ''],
      ['毛绒短裙', '62 蜡烛', ''],
      ['宴会围巾', '50 蜡烛', ''],
      ['疯帽匠发型', '42 蜡烛', ''],
      ['三折叠帽子', '36 蜡烛', ''],
      ['松果头饰', '35 蜡烛', ''],
      ['圣诞帽子发型', '34 蜡烛', ''],
    ],
  },
  {
    key: 'groupRetFurn',
    rows: [
      ['宴会长桌', '150 蜡烛', '四人可坐，桌面蜡烛可回能'],
      ['滑雪板', '145 蜡烛', ''],
      ['雪王桶', '120 蜡烛', '四种形态'],
      ['茶杯浴缸', '75 蜡烛', '单人可坐'],
      ['笑眼护目镜', '60 蜡烛', '屏幕暗角滤镜'],
      ['冰块小家具', '6 / 11 / 12 / 13 / 13 / 21 蜡烛', '六件'],
      ['坐垫', '10 蜡烛', ''],
    ],
  },
  {
    key: 'groupHeart',
    rows: [
      ['绒毛帽子发型', '20 爱心', ''],
      ['圣诞领结', '15 爱心', ''],
    ],
  },
  {
    key: 'groupPerm',
    rows: [
      ['兔子发型', '150 蜡烛', '经兔子传送门进联动地图兑换'],
      ['竞速门', '150 蜡烛', '跑图定位用'],
    ],
  },
];

const IAP = [
  ['¥12', '雪人头饰 · 雪花头饰'],
  ['¥45', '温暖套装（粉色绒帽 + 堆堆袜，可染）· 雪人靴'],
  ['¥68', '白雪斗篷（白金加厚版）· 雪花水晶球 · 冬日先祖斗篷'],
  ['¥78', '爱丽丝套装（裙子 + 蓝色蝴蝶结，不可染）'],
  ['¥98', '瑞雪斗篷 · 圣诞鹿角 · 雪怪斗篷 · 棉服斗篷 · 蓝色围巾斗篷 · 竞赛球门'],
  ['¥128', '爱丽丝传送门'],
];

const IAP_NEW = ['雪怪毛绒套装（斗篷 + 耳罩，不可染）', '雪花头饰（悬浮头后新款）— 定价待官方公告'];

let root = null;

function t() { return STR[LANGS.includes(LANG) ? LANG : 'zh'] || STR.zh; }

function render() {
  const s = t();
  const rowsOf = (rows) => rows.map(([n, price, note]) => `
        <div class="cn-item"><span class="cn-name">${escapeHtml(n)}</span><span class="cn-price">${escapeHtml(price)}</span>${note ? `<span class="cn-note">${escapeHtml(note)}</span>` : ''}</div>`).join('');

  root.innerHTML = `
    <section class="cn-wrap">
      <header class="cn-head">
        <h1>${escapeHtml(s.title)}</h1>
        <p>${escapeHtml(s.sub)}</p>
      </header>

      <h2 class="cn-h2">${escapeHtml(s.schedule)}</h2>
      <div class="cn-cards">
        ${SCHEDULE.map(ev => `
        <article class="cn-card">
          <h3>${escapeHtml(ev.name)}</h3>
          <div class="cn-range">${escapeHtml(ev.range)}</div>
          <div class="cn-ctext">${escapeHtml(ev.note)}</div>
        </article>`).join('')}
      </div>

      <h2 class="cn-h2">${escapeHtml(s.feast)} <span class="cn-date">12-19 ~ 2027-01-08</span></h2>
      <div class="cn-meta">
        <span>${escapeHtml(FEAT.access)}</span>
        ${FEAT.currency.map(c => `<span>${escapeHtml(c)}</span>`).join('')}
      </div>

      ${GROUPS.map(g => `
      <div class="cn-group">
        <h3>${escapeHtml(s[g.key])}</h3>
        <div class="cn-table">${rowsOf(g.rows)}</div>
      </div>`).join('')}

      <div class="cn-group">
        <h3>${escapeHtml(s.packs)}</h3>
        <div class="cn-table">
          ${IAP.map(([p, v]) => `<div class="cn-item"><span class="cn-price">${escapeHtml(p)}</span><span class="cn-name">${escapeHtml(v)}</span></div>`).join('')}
        </div>
        <p class="cn-new">新增礼包：${IAP_NEW.map(escapeHtml).join('；')}</p>
      </div>

      <p class="cn-foot">${escapeHtml(s.note)}</p>
    </section>
    <style>
      .cn-wrap { padding: 24px 20px 56px; max-width: 900px; margin: 0 auto; }
      .cn-head h1 { margin: 0 0 6px; font-size: 22px; }
      .cn-head p { margin: 0 0 18px; font-size: 12.5px; color: var(--muted, #6b7280); }
      .cn-h2 { font-size: 16px; margin: 22px 0 10px; }
      .cn-date { font-size: 12px; font-weight: 500; color: var(--muted, #6b7280); margin-left: 6px; }
      .cn-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; }
      .cn-card { border: 1px solid var(--line, #e5e7eb); border-radius: 10px; padding: 12px 14px; background: var(--card, #fff); }
      .cn-card h3 { margin: 0 0 6px; font-size: 14px; }
      .cn-range { font-size: 12.5px; font-weight: 600; }
      .cn-ctext { font-size: 11.5px; color: var(--muted, #6b7280); margin-top: 4px; }
      .cn-meta { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0 8px; }
      .cn-meta span { font-size: 11.5px; padding: 3px 8px; border-radius: 999px; background: var(--chip, #eef2f7); }
      .cn-group { margin: 16px 0; }
      .cn-group h3 { font-size: 13.5px; margin: 0 0 6px; color: var(--muted, #4b5563); }
      .cn-table { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 2px 18px; font-size: 13px; }
      .cn-item { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 8px; padding: 7px 0; border-bottom: 1px solid var(--line, #f0f2f5); }
      .cn-name { flex: 0 0 auto; }
      .cn-price { flex: 0 0 auto; font-weight: 600; white-space: nowrap; }
      .cn-note { flex: 1 1 100%; font-size: 11.5px; line-height: 1.4; color: var(--muted, #6b7280); }
      @media (max-width: 560px) { .cn-table { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 12px; } .cn-item { font-size: 12.5px; } }
      .cn-new { font-size: 11.5px; color: var(--muted, #6b7280); margin: 8px 0 0; }
      .cn-foot { font-size: 11.5px; line-height: 1.6; color: var(--muted, #6b7280); margin-top: 22px; border-top: 1px solid var(--line, #e5e7eb); padding-top: 10px; }
    </style>`;
}

export async function mount(container) {
  root = container;
  try {
    const m = await import('../../js/i18n.js');
    LANG = m.CURRENT_LANG || (typeof m.getLang === 'function' ? m.getLang() : 'zh') || 'zh';
  } catch { LANG = 'zh'; }
  render();
}

export function unmount() { root = null; }
