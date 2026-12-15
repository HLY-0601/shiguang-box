/* ================================================================
   friendship-tree-view.js — 好友规划树（Ver.33.5）
   交互借鉴 skydata-lab/skydata friend.html（MIT）：好感快捷累加、
   蜡烛库存抵扣、全解锁预览。代码自写，数据用本站 FRIENDSHIP_TREE。
   状态存新 key friendshipTreePlanner_v1（nsKey 隔离），旧数据不动。
   ================================================================ */
import { FRIENDSHIP_TREE, TOTAL_COST } from './friendship-tree-data.js';
import { nsKey } from '../../js/state.js';
import { getLang } from '../../js/i18n.js';

const KEY = 'friendshipTreePlanner_v1';
let container = null;
let state = { affection: 0, myCandles: 0, unlocked: {} };
let preview = false;

const L = (zh, ja, en) => { const l = getLang(); return l === 'ja' ? ja : l === 'en' ? en : zh; };

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(nsKey(KEY)));
    if (d && typeof d === 'object') {
      state = {
        affection: Math.max(0, parseInt(d.affection, 10) || 0),
        myCandles: Math.max(0, parseInt(d.myCandles, 10) || 0),
        unlocked: d.unlocked && typeof d.unlocked === 'object' ? d.unlocked : {},
      };
    }
  } catch (e) { /* 壊れた保存は初期値 */ }
}
function save() {
  try { localStorage.setItem(nsKey(KEY), JSON.stringify(state)); } catch (e) { /* noop */ }
}

export function mount(cont) { container = cont; preview = false; load(); render(); }
export function unmount() { container = null; }

const nodeId = (lv, i) => `lv${lv.level}_${i}`;
function sums() {
  let spent = 0, spentAc = 0, count = 0, total = 0;
  FRIENDSHIP_TREE.forEach(lv => lv.actions.forEach((a, i) => {
    total++;
    if (preview || state.unlocked[nodeId(lv, i)]) {
      count++; spent += a.cost || 0; spentAc += a.ac || 0;
    }
  }));
  return { spent, spentAc, count, total };
}

function render() {
  if (!container) return;
  const s = sums();
  const listedTotal = FRIENDSHIP_TREE.reduce((n, lv) => n + lv.actions.reduce((m, a) => m + (a.cost || 0), 0), 0);
  const remain = Math.max(0, listedTotal - s.spent);
  const afterStock = Math.max(0, remain - state.myCandles);
  container.innerHTML = `
    <style>
      .ft-wrap { padding: 16px; max-width: 900px; margin: 0 auto; }
      .ft-title { font-size: 22px; font-weight: 700; margin: 0 0 4px; }
      .ft-sub { font-size: 13px; opacity: .6; margin: 0 0 16px; }
      .ft-panel { padding: 14px 16px; border-radius: 14px; background: rgba(127,127,127,.10); margin-bottom: 16px; }
      .ft-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 8px 0; }
      .ft-aff { font-size: 18px; font-weight: 800; }
      .ft-btn { padding: 7px 14px; border-radius: 999px; border: 1px solid rgba(127,127,127,.4); background: transparent; color: inherit; cursor: pointer; font-size: 14px; }
      .ft-btn:active { transform: scale(.96); }
      .ft-btn.on { background: #7c9eff; color: #fff; border-color: #7c9eff; }
      .ft-input { width: 90px; padding: 6px 10px; border-radius: 8px; border: 1px solid rgba(127,127,127,.4); background: transparent; color: inherit; font-size: 14px; }
      .ft-stats { display: flex; flex-wrap: wrap; gap: 18px; font-size: 14px; font-weight: 600; margin-top: 10px; }
      .ft-level { margin-bottom: 16px; border-radius: 14px; overflow: hidden; background: rgba(127,127,127,.07); }
      .ft-level-head { display: flex; align-items: center; gap: 10px; padding: 12px 16px; background: rgba(127,127,127,.10); font-weight: 700; }
      .ft-level-badge { width: 28px; height: 28px; border-radius: 50%; background: #7c9eff; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 700; }
      .ft-actions { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 1px; background: rgba(127,127,127,.12); }
      .ft-action { padding: 12px 16px; background: var(--bg, transparent); display: flex; justify-content: space-between; align-items: center; cursor: pointer; border: 0; color: inherit; font-size: 14px; text-align: left; }
      .ft-action.unlocked { background: rgba(124,158,255,.18); }
      .ft-action .ft-check { opacity: 0; margin-right: 6px; }
      .ft-action.unlocked .ft-check { opacity: 1; }
      .ft-ac { color: #d9a400; }
    </style>
    <div class="ft-wrap">
      <h1 class="ft-title">${L('好友规划树', 'フレンドツリー', 'Friendship Tree')} <span style="font-size:14px;opacity:.5">Ver.33.5</span></h1>
      <p class="ft-sub">${L('点节点标记已解锁；好感用快捷按钮累加，蜡烛库存自动抵扣还需数量。', 'ノードを押して解放済みに。好感度はボタンで加算、キャンドル在庫が残りを相殺します。', 'Tap nodes to mark unlocked; add affection with the quick buttons and your candle stock offsets what remains.')}</p>
      <div class="ft-panel">
        <div class="ft-row">
          <span>${L('总好感度', '総好感度', 'Affection')}：<span class="ft-aff" id="ft-aff">${state.affection}</span></span>
          <button class="ft-btn" data-add="1">${L('点火 +1', '火付け +1', 'Light +1')}</button>
          <button class="ft-btn" data-add="5">${L('送心 +5', 'ハート +5', 'Heart +5')}</button>
          <button class="ft-btn" data-add="10">${L('礼包 +10', 'ギフト +10', 'Gift pack +10')}</button>
          <button class="ft-btn" id="ft-aff-reset">${L('好感清零', '好感度リセット', 'Reset affection')}</button>
        </div>
        <div class="ft-row">
          <label>${L('我的蜡烛', '手持ちキャンドル', 'My candles')}：<input class="ft-input" id="ft-my" type="number" min="0" step="1" value="${state.myCandles}"></label>
          <button class="ft-btn ${preview ? 'on' : ''}" id="ft-preview">${preview ? L('退出预览', 'プレビュー終了', 'Exit preview') : L('全解锁预览', '全解放プレビュー', 'Preview all unlocked')}</button>
          <button class="ft-btn" id="ft-reset">${L('重置规划', '計画リセット', 'Reset plan')}</button>
        </div>
        <div class="ft-stats">
          <span>${L('已解锁', '解放済み', 'Unlocked')} ${s.count}/${s.total}</span>
          <span>🕯 ${L('已花费', '使用済み', 'Spent')} ${s.spent} / ${listedTotal}（${L('含升级全解放', 'アップグレード込み全解放', 'full tree incl. upgrades')} ${TOTAL_COST.candles}）</span>
          <span>✨ ${s.spentAc} / ${TOTAL_COST.ascended}</span>
          <span>${L('还需蜡烛', '残り', 'Remaining')} ${remain}</span>
          <span>${L('库存抵扣后还差', '在庫相殺後の不足', 'Short after stock')} ${afterStock}${afterStock === 0 && remain > 0 ? ' ✓' : ''}</span>
        </div>
      </div>
      ${FRIENDSHIP_TREE.map(lv => `
        <div class="ft-level">
          <div class="ft-level-head"><div class="ft-level-badge">${lv.level}</div><span>${lv.title} · ${lv.titleJa}</span></div>
          <div class="ft-actions">
            ${lv.actions.map((a, i) => `
              <button class="ft-action ${preview || state.unlocked[nodeId(lv, i)] ? 'unlocked' : ''}" data-node="${nodeId(lv, i)}" ${preview ? 'disabled' : ''}>
                <span><span class="ft-check">✓</span>${a.nameJa}</span>
                <span class="${a.ac ? 'ft-ac' : ''}">${a.ac ? '✨' + a.ac : a.cost > 0 ? '🕯' + a.cost : L('免费', '無料', 'Free')}</span>
              </button>`).join('')}
          </div>
        </div>`).join('')}
    </div>`;
  container.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => {
    state.affection += parseInt(b.dataset.add, 10); save(); render();
  }));
  container.querySelectorAll('[data-node]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.node;
    if (state.unlocked[id]) delete state.unlocked[id]; else state.unlocked[id] = true;
    save(); render();
  }));
  const my = container.querySelector('#ft-my');
  my.addEventListener('input', () => { state.myCandles = Math.max(0, parseInt(my.value, 10) || 0); save(); render(); const el = container.querySelector('#ft-my'); el.focus(); });
  container.querySelector('#ft-preview').addEventListener('click', () => { preview = !preview; render(); });
  container.querySelector('#ft-aff-reset').addEventListener('click', () => { state.affection = 0; save(); render(); });
  container.querySelector('#ft-reset').addEventListener('click', () => { state = { affection: 0, myCandles: 0, unlocked: {} }; preview = false; save(); render(); });
}
