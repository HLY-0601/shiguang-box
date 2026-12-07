/* ================================================================
   calendar-sub-view.js — 日历订阅
   订阅文件由 tools/build-ics.mjs 从站内数据生成，托管在站内
   calendar/ 目录下（seasons/events/traveling/shards/all.ics）。
   本页只是把订阅地址以 webcal 链接 + 复制按钮的形式给出来，
   并附各平台的添加说明。订阅后由用户的日历 App 自行定期刷新。
   ================================================================ */
let container = null;

export function mount(cont) {
  container = cont;
  render();
}

export function unmount() { container = null; }

const FEEDS = [
  { file: 'all.ics', name: '全部合集', desc: '季节 + 活动 + 复刻先祖 + 落石，一次订全（推荐）', icon: '🗓️' },
  { file: 'shards.ics', name: '落石', desc: '未来 90 天每场落石的准确时间（红/黑石、地图、升华烛奖励），开始前 30 分钟提醒', icon: '☄️' },
  { file: 'traveling.ics', name: '复刻先祖', desc: '旅行先祖到访窗口；数据未覆盖的未来周期按 14 天规律推算（已在日程里标注），开始前 12 小时提醒', icon: '🧳' },
  { file: 'seasons.ics', name: '季节', desc: '当前与未来季节的起止日期，开始前 1 天提醒', icon: '🌟' },
  { file: 'events.ics', name: '活动', desc: '年度活动的起止日期，开始前 1 天提醒', icon: '🎉' },
];

/* 外部订阅源：不由本站生成，只作补充列出；与本站 feed 绝不合并混编。
   SkyCOTL Tools 的 all.ics（实测 2026-12-07）：1,941 条事件，
   其中 1,702 条是蜡烛活动循环时刻表（大蜡烛/奶奶/海龟等），这是本站
   feed 没有的部分；但它的数据停在 2026-10-18，带日期的季节/活动/
   复刻只到 2026-11-27（无分享之日、无丰盈日），只宜作外部补充源。 */
const EXTERNAL_FEEDS = [
  {
    url: 'https://skycotl.tools/calendars/zh-CN/all.ics',
    name: 'SkyCOTL Tools（外部）',
    desc: '含 1,702 条蜡烛活动循环时刻表；数据更新停在 2026-10-18，季节/活动/复刻只到 2026-11-27，不含分享之日与丰盈日，仅作补充',
    icon: '🔗',
  },
];

function feedUrl(file) {
  return new URL('calendar/' + file, location.href).href;
}

function webcalUrl(file) {
  return feedUrl(file).replace(/^https?:\/\//, 'webcal://');
}

function toast(msg) {
  const el = container && container.querySelector('#csToast');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.style.display = 'none'; }, 1600);
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch (_) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}

function cardHtml(id, icon, name, desc, actions) {
  return `
    <div class="cs-card">
      <div class="cs-icon">${icon}</div>
      <div class="cs-main">
        <div class="cs-name">${name}</div>
        <div class="cs-desc">${desc}</div>
      </div>
      <div class="cs-actions">${actions}</div>
    </div>`;
}

function render() {
  if (!container) return;

  const cards = FEEDS.map((f) => cardHtml(f.file, f.icon, f.name, f.desc,
    `<a class="cs-btn" href="${webcalUrl(f.file)}">订阅</a>
     <button class="cs-btn ghost" data-copy="${f.file}">复制链接</button>`)).join('');

  container.innerHTML = `
    <style>
      .cs-wrap { max-width: 660px; margin: 0 auto; padding: 18px 16px 40px; color: var(--hub-text); }
      .cs-title { font-size: 22px; font-weight: 700; margin: 0 0 6px; }
      .cs-sub { font-size: 13px; color: var(--hub-text-2); margin: 0 0 16px; line-height: 1.65; }
      .cs-card {
        display: flex; gap: 12px; align-items: center; padding: 14px;
        border-radius: 14px; background: var(--hub-card); margin: 10px 0;
        border: 1px solid var(--hub-sep);
      }
      .cs-icon { font-size: 24px; flex: none; width: 30px; text-align: center; }
      .cs-main { flex: 1; min-width: 0; }
      .cs-name { font-size: 15px; font-weight: 650; }
      .cs-desc { font-size: 12.5px; color: var(--hub-text-2); line-height: 1.55; margin-top: 3px; }
      .cs-actions { flex: none; display: flex; flex-direction: column; gap: 6px; }
      .cs-btn {
        padding: 7px 14px; border-radius: 9px; border: none; text-align: center;
        background: var(--hub-accent, #26428B); color: #fff; font-size: 13px; font-weight: 600;
        cursor: pointer; text-decoration: none; white-space: nowrap;
        font-family: inherit;
      }
      .cs-btn.ghost {
        background: var(--hub-card); color: var(--hub-text);
        border: 1px solid var(--hub-sep); font-weight: 500;
      }
      .cs-sec-title { font-size: 16px; font-weight: 700; margin: 22px 0 2px; }
      .cs-help { margin-top: 22px; font-size: 13px; line-height: 1.8; color: var(--hub-text-2); }
      .cs-help h3 { font-size: 14px; margin: 14px 0 4px; color: var(--hub-text); }
      .cs-help p { margin: 0; }
      .cs-toast { position: fixed; left: 50%; bottom: 86px; transform: translateX(-50%);
        background: rgba(30,30,30,.92); color: #fff; padding: 9px 18px; border-radius: 999px;
        font-size: 13.5px; display: none; z-index: 50; }
      @media (max-width: 560px) {
        .cs-card { flex-wrap: wrap; }
        .cs-actions { flex-direction: row; width: 100%; }
        .cs-actions .cs-btn { flex: 1; }
      }
    </style>
    <div class="cs-wrap">
      <h1 class="cs-title">日历订阅</h1>
      <p class="cs-sub">把光·遇的季节、活动、复刻先祖和落石时间订阅到手机日历，到点自动提醒。数据与本站同源（国际服），订阅后日历 App 会自己定期刷新，不用再打开网页查。</p>
      ${cards}
      <h2 class="cs-sec-title">其他站的订阅源</h2>
      <p class="cs-sub">以下 feed 不是本站生成的，只作补充；订阅前请留意数据新鲜度，不要和本站 feed 混编。</p>
      ${EXTERNAL_FEEDS.map((f) => cardHtml(f.url, f.icon, f.name, f.desc,
        `<a class="cs-btn" href="${f.url.replace(/^https?:\/\//, 'webcal://')}">订阅</a>
         <button class="cs-btn ghost" data-copy-ext="${f.url}">复制链接</button>`)).join('')}
      <div class="cs-help">
        <h3>iPhone / iPad</h3>
        <p>点「订阅」会自动跳转系统日历确认；或复制链接后到 设置 → 日历 → 账户 → 添加账户 → 其他 → 添加已订阅的日历，粘贴链接。</p>
        <h3>Android</h3>
        <p>多数日历 App 支持「订阅日历 / 通过网址添加」：复制链接后在日历设置里粘贴。小米、华为等机型也可以先在电脑上把链接添加到 Google 日历（设置 → 添加日历 → 通过网址），手机端同步同一账号即可。</p>
        <h3>说明</h3>
        <p>季节与活动按 Sky 时间（太平洋时间）的日期记为全天事件；落石为精确到分钟的事件，时间为北京时间显示。复刻先祖的远期窗口按 14 天周期推算，具体先祖以官方公布为准，临近时本站数据更新后订阅会自动修正。</p>
        <h3>链接</h3>
        <p>订阅地址固定为 <b>https://hly-0601.github.io/shiguang-box/calendar/</b> 下的 .ics 文件；数据更新后在仓库根目录重跑 <code>node tools/build-ics.mjs</code> 即可，UID 稳定，重复生成不会在日历里出现重复日程。</p>
      </div>
    </div>
    <div class="cs-toast" id="csToast">链接已复制</div>
  `;

  container.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await copyText(feedUrl(btn.dataset.copy));
      toast('链接已复制');
    });
  });
  container.querySelectorAll('[data-copy-ext]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await copyText(btn.dataset.copyExt);
      toast('链接已复制');
    });
  });
}
