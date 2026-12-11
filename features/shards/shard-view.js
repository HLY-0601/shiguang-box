/* ================================================================
   shard-view.js — 落石（碎片喷发）时间表（#/shards）

   预测规则移植自 PlutoyDev/sky-shards（社区算法，非官方），只算时间不出图。
   显示口径：默认访客本地时间，同时给出洛杉矶时间（游戏内口径）。
   ================================================================ */
import { escapeHtml } from '../../js/i18n.js';
import { getShardInfo, getShardDays, findNextShard, getCnShardDays, findNextCnShard, fmtHM, REALM_ZH } from './shard-module.js';

let container = null;
let timer = null;
let activeFilter = 'all';
let activeServer = 'intl';

const LA = 'America/Los_Angeles';
const DAY_ZH = { 1: '周一', 2: '周二', 3: '周三', 4: '周四', 5: '周五', 6: '周六', 7: '周日' };

function visitorTZ() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return 'Asia/Shanghai'; }
}

function tzLabel(tz) {
  const map = {
    'Asia/Shanghai': '北京', 'Asia/Tokyo': '东京', 'Asia/Seoul': '首尔',
    'America/Los_Angeles': '洛杉矶', 'Europe/London': '伦敦', 'America/New_York': '纽约',
  };
  return map[tz] || tz.split('/').pop().replace(/_/g, ' ');
}

function todayLabel(laDate) {
  const today = getShardInfo(new Date()).laDate;
  return laDate === today ? '今天' : '';
}

function statusOf(occ, now) {
  if (now < occ.start) return { key: 'wait', text: '未开始' };
  if (now < occ.land) return { key: 'started', text: '已出现·未落地' };
  if (now < occ.end) return { key: 'landed', text: '已落地' };
  return { key: 'end', text: '已结束' };
}

function cardHtml(info, now, cn = false) {
  const dateStr = cn ? info.cnDate : info.laDate;
  const weekday = cn ? info.weekday : info.laWeekday;
  if (!info.hasShard) {
    return `<div class="sh-card sh-card--off">
      <div class="sh-head"><span class="sh-date">${dateStr.slice(5).replace('-', '/')} ${DAY_ZH[weekday] || ''}</span>
      <span class="sh-tag sh-tag--off">无落石</span></div>
    </div>`;
  }
  const tz = visitorTZ();
  const nextDay = (o) => {
    return new Intl.DateTimeFormat('zh-CN', { timeZone: tz, month: 'numeric', day: 'numeric' }).format(o.start);
  };
  const rows = info.occurrences.map((o) => {
    const st = statusOf(o, now);
    const shift = `<i class="sh-nd">${nextDay(o)}</i>`;
    return `<div class="sh-row sh-row--${st.key}">
      <span class="sh-time">${shift}${fmtHM(o.start, tz)}<em>出现</em></span>
      <span class="sh-time">${fmtHM(o.land, tz)}<em>落地</em></span>
      <span class="sh-time sh-time--end">${fmtHM(o.end, tz)}<em>结束</em></span>
      <span class="sh-st">${st.text}</span>
    </div>`;
  }).join('');
  return `<div class="sh-card${info.isRed ? ' sh-card--red' : ' sh-card--black'}">
    <div class="sh-head">
      <span class="sh-date">${dateStr.slice(5).replace('-', '/')} ${DAY_ZH[weekday] || ''}${!cn && todayLabel(info.laDate) ? ' <em class="sh-today">今天</em>' : ''}</span>
      <span class="sh-tag">${info.isRed ? '红石' : '黑石'}</span>
    </div>
    <div class="sh-place">${escapeHtml(info.realmZh)} · ${escapeHtml(info.mapZh)}</div>
    <div class="sh-reward">${cn ? (info.isRed ? `升华烛 +${info.reward}` : `普通烛火 ${info.reward}`) : (info.isRed ? (info.rewardAC != null ? `升华烛 +${info.rewardAC}` : '升华烛') : '普通蜡烛')}</div>
    <div class="sh-times">${rows}</div>
    <div class="sh-la">${cn ? '北京时间' : '洛杉矶'} ${info.occurrences.map(o => fmtHM(o.start, cn ? 'Asia/Shanghai' : LA)).join(' / ')}</div>
  </div>`;
}

function render() {
  if (!container) return;
  const now = new Date();
  const tz = visitorTZ();
  const cn = activeServer === 'cn';
  const only = activeFilter === 'all' ? undefined : activeFilter;
  const next = cn ? findNextCnShard(now, only) : findNextShard(now, only);
  const days = (cn ? getCnShardDays(now, 21) : getShardDays(now, 21)).filter(d => activeFilter === 'all' || d.isRed === (activeFilter === 'red'));
  const nextLine = next
    ? `<div class="sh-next">
        <div class="sh-next-l">下一场 ${next.info.isRed ? '红石' : '黑石'} · ${escapeHtml(next.info.realmZh)} ${escapeHtml(next.info.mapZh)}<span class="sh-nd-d">${cn ? next.info.cnDate : next.info.laDate}</span></div>
        <div class="sh-next-t">${fmtHM(next.next.start, tz)} 出现<em>·</em>${fmtHM(next.next.land, tz)} 落地<em>·</em>${fmtHM(next.next.end, tz)} 结束</div>
        <div class="sh-next-d">${cn ? `${next.info.cnDate}（北京时间）${next.info.isRed ? ` · 升华烛 +${next.info.reward}` : ` · 普通烛火 ${next.info.reward}`}` : `${next.info.laDate}（洛杉矶）${next.info.isRed ? ` · 升华烛 +${next.info.rewardAC}` : ''}`}</div>
      </div>`
    : '<div class="sh-next"><div class="sh-next-l">最近 30 天没有符合条件的落石</div></div>';

  container.innerHTML = `
    <style>
      .sh-wrap { max-width: 720px; margin: 0 auto; padding: 22px 18px 64px; }
      .sh-title { font-size: 21px; font-weight: 700; margin: 0 0 4px; }
      .sh-sub { font-size: 12.5px; color: var(--hub-text-2); margin: 0 0 16px; line-height: 1.6; }
      .sh-seg { display: flex; gap: 4px; padding: 3px; border-radius: 11px; background: var(--hub-accent-bg); margin-bottom: 14px; }
      .sh-seg-btn { flex: 1; appearance: none; border: 0; background: transparent; color: var(--hub-text-2);
        font: inherit; font-size: 13px; padding: 8px 6px; border-radius: 9px; cursor: pointer; }
      .sh-seg-btn.is-on { background: var(--hub-card); color: var(--hub-text); font-weight: 600; box-shadow: 0 1px 2px rgba(0,0,0,.06); }
      .sh-next { border: 1px solid var(--hub-sep); border-radius: var(--hub-r); background: var(--hub-card); padding: 14px 16px; margin-bottom: 14px; }
      .sh-next-l { font-size: 14px; font-weight: 700; display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
      .sh-nd-d { font-size: 11px; font-weight: 400; color: var(--hub-text-3); }
      .sh-next-t { font-size: 19px; font-weight: 800; margin: 6px 0 2px; font-variant-numeric: tabular-nums; letter-spacing: .01em; }
      .sh-next-t em, .sh-next-d em { font-style: normal; color: var(--hub-text-3); font-weight: 400; margin: 0 3px; }
      .sh-next-d { font-size: 11.5px; color: var(--hub-text-3); }
      .sh-list { display: flex; flex-direction: column; gap: 8px; }
      .sh-card { border: 1px solid var(--hub-sep); border-radius: var(--hub-r); background: var(--hub-card); padding: 11px 14px 12px; }
      .sh-card--red { border-left: 3px solid #e0554e; }
      .sh-card--black { border-left: 3px solid #5f6b7a; }
      .sh-card--off { opacity: .55; border-left: 3px solid var(--hub-sep); }
      .sh-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .sh-date { font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }
      .sh-today { font-style: normal; font-size: 10px; color: #fff; background: var(--hub-accent-ink); border-radius: 999px; padding: 2px 8px; margin-left: 4px; letter-spacing: .04em; white-space: nowrap; }
      .sh-tag { font-size: 10.5px; font-weight: 700; border-radius: 999px; padding: 2px 8px; }
      .sh-card--red .sh-tag { background: #ffe8e6; color: #c7443c; }
      .sh-card--black .sh-tag { background: var(--hub-accent-bg); color: var(--hub-text-2); }
      .sh-card--off .sh-tag--off { background: var(--hub-accent-bg); color: var(--hub-text-3); }
      .sh-place { font-size: 14px; font-weight: 600; margin-top: 4px; }
      .sh-reward { font-size: 11.5px; color: var(--hub-text-3); margin: 1px 0 8px; }
      .sh-times { display: flex; flex-direction: column; gap: 3px; }
      .sh-row { display: grid; grid-template-columns: repeat(3, 1fr) auto; gap: 6px; align-items: baseline;
        font-size: 12.5px; font-variant-numeric: tabular-nums; padding: 3px 0; border-top: 1px dashed var(--hub-sep); }
      .sh-time em { font-style: normal; font-size: 10px; color: var(--hub-text-3); margin-left: 3px; }
      .sh-nd { font-style: normal; display: inline-block; font-size: 10px; color: var(--hub-text-2); background: var(--hub-accent-bg); border-radius: 4px; padding: 0 4px; margin-right: 6px; vertical-align: 1px; font-variant-numeric: tabular-nums; }
      .sh-row--landed .sh-time { color: #c7443c; font-weight: 700; }
      .sh-row--started .sh-time { font-weight: 700; }
      .sh-row--end { opacity: .45; }
      .sh-st { font-size: 10.5px; color: var(--hub-text-3); }
      .sh-row--landed .sh-st { color: #c7443c; }
      .sh-la { font-size: 10.5px; color: var(--hub-text-3); margin-top: 7px; }
      .sh-foot { font-size: 11px; color: var(--hub-text-3); line-height: 1.7; margin-top: 16px; }
    </style>
    <div class="sh-wrap">
      <h1 class="sh-title">落石时间表</h1>
      <p class="sh-sub">${cn ? '国服碎片按北京时间的星期排（周一/周四无，前后半月另有无碎片日）；' : '碎片喷发（红石 / 黑石）的预测时间，按游戏日（洛杉矶时间）排；'}你所在时区：${escapeHtml(tzLabel(tz))}。</p>
      <div class="sh-seg">
        <button class="sh-seg-btn${!cn ? ' is-on' : ''}" data-s="intl">国际服</button>
        <button class="sh-seg-btn${cn ? ' is-on' : ''}" data-s="cn">国服</button>
      </div>
      <div class="sh-seg">
        <button class="sh-seg-btn${activeFilter === 'all' ? ' is-on' : ''}" data-f="all">全部</button>
        <button class="sh-seg-btn${activeFilter === 'red' ? ' is-on' : ''}" data-f="red">只看红石</button>
        <button class="sh-seg-btn${activeFilter === 'black' ? ' is-on' : ''}" data-f="black">只看黑石</button>
      </div>
      ${nextLine}
      <div class="sh-list">${days.map(d => cardHtml(d, now, cn)).join('')}</div>
      <p class="sh-foot">${cn
        ? '国服规则参考 YingLing3/skyshard_calendar（国服碎片日历），不是官方数据；时间若有调整以游戏内为准。'
        : '预测规则来自 PlutoyDev/sky-shards 的社区算法（代码可用、注明出处），不是官方数据，个别时候会偏一天。<br>红石落在暮土/禁阁等地时升华烛数量按地点固定；黑石给普通蜡烛。'}</p>
    </div>`;

  container.querySelectorAll('.sh-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.s) activeServer = btn.dataset.s;
      else activeFilter = btn.dataset.f;
      render();
    });
  });
}

export function mount(cont) {
  container = cont;
  activeFilter = 'all';
  activeServer = 'intl';
  render();
  clearInterval(timer);
  timer = setInterval(render, 30000); // 状态（未开始/已落地）每 30 秒刷新
}

export function unmount() {
  clearInterval(timer);
  timer = null;
  container = null;
}
