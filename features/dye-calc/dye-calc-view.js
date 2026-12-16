/* ================================================================
   🎨 染料計算機（#/dye-calc）。染色植物から集まるカラーワックス（彩蜡）を
   染料に合成する計算：手持ち＋採集予定で何個作れるか、目標まであと
   どれだけ足りないか、足りない分は大・中・小の植物を何株採ればよいか。

   パラメータ（2026-12-16 ユーザー提供のゲーム設定値）:
     dye_forge_cost: 40            合成1回（染料1個）の消費
     dye_pickup_cap: 3960          彩蜡の拾取上限
     color_wax_limit_rate: 1.2     彩蜡の取得上限倍率（3960 = 3300 × 1.2）
     color_large_plants_wax_count: 26 / medium: 10 / small: 3
     color_wax_log: color_black_wax,color_white_wax（黒・白蜡もログ対象）
     enable_dye_crafting / enable_dye_currency_ui /
     enable_prop_dyeing_ui / enable_placeable_dye_system: すべて有効

   入力は dyeCalc_v1 に保存（プロフィールごと）。上限を超える採集分は
   拾えないので「無駄になる分」として分けて出す。
   ================================================================ */
import { CURRENT_LANG, pickLang } from '../../js/i18n.js';
import { zhTr } from '../../js/i18n-zh.js';
import { nsKey } from '../../js/state.js';
import { injectStylesheet } from '../bingo/bingo-view.js';

const t = (ja, en, zh) => CURRENT_LANG === 'zh' ? (zh ?? zhTr(ja)) : pickLang(en, ja);

const FORGE_COST = 40;        // dye_forge_cost
const PICKUP_CAP = 3960;      // dye_pickup_cap
const LIMIT_RATE = 1.2;       // color_wax_limit_rate
const PLANTS = [              // color_*_plants_wax_count
  { key: 'large', yield: 26, ja: '大植物', en: 'Large plants', zh: '大植物' },
  { key: 'medium', yield: 10, ja: '中植物', en: 'Medium plants', zh: '中植物' },
  { key: 'small', yield: 3, ja: '小植物', en: 'Small plants', zh: '小植物' },
];
const STORE_KEY = 'dyeCalc_v1';
const FIELDS = ['wax', 'dye', 'target', 'large', 'medium', 'small'];

let containerEl = null;
let state = null;

function readState() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(nsKey(STORE_KEY))) || {}; } catch (e) { /* noop */ }
  const out = {};
  FIELDS.forEach(k => { out[k] = Number.isFinite(s[k]) && s[k] > 0 ? Math.floor(s[k]) : 0; });
  return out;
}
function writeState() {
  try { localStorage.setItem(nsKey(STORE_KEY), JSON.stringify(state)); } catch (e) { /* noop */ }
}

export function mount(container) {
  injectStylesheet();
  injectDyeStyles();
  containerEl = container;
  state = readState();
  container.innerHTML = `<div class="dye-calc-view fun-view"><div class="fun-wrap"></div></div>`;
  render();
  root().addEventListener('input', onInput);
}
export function unmount() { containerEl = null; }
function root() { return containerEl && containerEl.querySelector('.dye-calc-view'); }

function onInput(e) {
  const k = e.target && e.target.dataset && e.target.dataset.field;
  if (!k || !FIELDS.includes(k)) return;
  const v = Math.floor(Number(e.target.value));
  state[k] = Number.isFinite(v) && v > 0 ? Math.min(v, 999999) : 0;
  writeState();
  renderResults();
}

/* 足りない彩蜡を採る最小株数の組み合わせ（株数が同じなら余りが少ない方） */
function bestMix(shortfall) {
  if (shortfall <= 0) return { large: 0, medium: 0, small: 0, gain: 0 };
  let best = null;
  const maxLarge = Math.ceil(shortfall / 26);
  for (let l = 0; l <= maxLarge; l++) {
    const restL = shortfall - l * 26;
    const maxMedium = restL > 0 ? Math.ceil(restL / 10) : 0;
    for (let m = 0; m <= maxMedium; m++) {
      const rest = restL - m * 10;
      const s = rest > 0 ? Math.ceil(rest / 3) : 0;
      const gain = l * 26 + m * 10 + s * 3;
      const count = l + m + s;
      if (!best || count < best.count || (count === best.count && gain < best.gain)) {
        best = { large: l, medium: m, small: s, gain, count };
      }
    }
  }
  return best;
}

function compute() {
  const plantYield = PLANTS.reduce((sum, p) => sum + state[p.key] * p.yield, 0);
  // 拾取上限：手持ちが上限に近いと、採集分の一部は拾えない
  const room = Math.max(0, PICKUP_CAP - state.wax);
  const usableYield = Math.min(plantYield, room);
  const wasted = plantYield - usableYield;
  const totalWax = state.wax + usableYield;
  const craftable = Math.floor(totalWax / FORGE_COST);
  const leftover = totalWax - craftable * FORGE_COST;
  const needDye = Math.max(0, state.target - state.dye);
  const shortDye = Math.max(0, needDye - craftable);
  const shortWax = Math.max(0, needDye * FORGE_COST - totalWax);
  return { plantYield, usableYield, wasted, totalWax, craftable, leftover, needDye, shortDye, shortWax, mix: bestMix(shortWax) };
}

const num = n => n.toLocaleString('en-US');

function fieldHtml(key, ja, en, zh, hint) {
  return `<label class="fun-field">
    <span class="fun-label">${t(ja, en, zh)}${hint ? ` <span class="dye-hint">${hint}</span>` : ''}</span>
    <input class="fun-input dye-input" type="number" inputmode="numeric" min="0" step="1"
      data-field="${key}" value="${state[key] || ''}" placeholder="0">
  </label>`;
}

function render() {
  const wrap = root().querySelector('.fun-wrap');
  wrap.innerHTML = `
    <div class="fun-head">
      <h1 class="fun-h1"><svg class="inline-icon" width="24" height="24" aria-hidden="true"><use href="#i-palette"/></svg>${t('染料計算機', 'Dye Calculator', '染料计算器')}</h1>
      <p class="fun-lead">${t(
        `カラーワックス${FORGE_COST}個で染料1個。手持ちと採集予定から、作れる数と目標までの不足を出します。`,
        `${FORGE_COST} color wax makes 1 dye. Enter what you hold and plan to gather to see how many dyes you can forge and what is still missing.`,
        `彩蜡 ${FORGE_COST} 合成 1 个染料。填现有彩蜡和打算采的植物，算能合成几个、离目标还差多少。`)}</p>
    </div>

    <section class="fun-panel dye-card">
      <h2 class="fun-h2">${t('手持ちと目標', 'You have / goal', '现有与目标')}</h2>
      <div class="fun-field-row">
        ${fieldHtml('wax', '手持ちの彩蜡', 'Color wax held', '现有彩蜡')}
        ${fieldHtml('dye', '手持ちの染料', 'Dye held', '现有染料')}
        ${fieldHtml('target', '目標の染料', 'Target dye', '目标染料')}
      </div>
      <h2 class="fun-h2 dye-sub">${t('採る予定の植物', 'Plants you plan to gather', '打算采的植物')}</h2>
      <div class="fun-field-row">
        ${PLANTS.map(p => fieldHtml(p.key, p.ja, p.en, p.zh, `+${p.yield}`)).join('')}
      </div>
    </section>

    <section class="fun-panel dye-card" id="dye-results"></section>

    <section class="fun-panel dye-card">
      <h2 class="fun-h2">${t('パラメータ', 'Parameters', '参数')}</h2>
      <ul class="dye-params">
        <li>${t(`合成コスト：彩蜡 ${FORGE_COST} ／ 染料1個`, `Forge cost: ${FORGE_COST} color wax per dye`, `合成消耗：${FORGE_COST} 彩蜡 / 1 染料`)}</li>
        <li>${t(`植物の産出：大 +26 ／ 中 +10 ／ 小 +3`, 'Plant yield: large +26 / medium +10 / small +3', '植物产出：大 +26 / 中 +10 / 小 +3')}</li>
        <li>${t(
          `彩蜡の拾取上限は ${num(PICKUP_CAP)}。取得上限倍率 ${LIMIT_RATE} が掛かっており、基礎値は ${num(PICKUP_CAP)} ÷ ${LIMIT_RATE} = ${num(PICKUP_CAP / LIMIT_RATE)} と見られます。上限に近い状態で採ると、超えた分は拾えません。`,
          `Color wax pickup cap is ${num(PICKUP_CAP)}: the ×${LIMIT_RATE} gain-limit rate applied to a base of ${num(PICKUP_CAP / LIMIT_RATE)} (${num(PICKUP_CAP)} ÷ ${LIMIT_RATE}). Gathering near the cap wastes whatever would exceed it.`,
          `彩蜡拾取上限 ${num(PICKUP_CAP)}，已含获取上限倍率 ×${LIMIT_RATE}（反推基础值 ${num(PICKUP_CAP)} ÷ ${LIMIT_RATE} = ${num(PICKUP_CAP / LIMIT_RATE)}）。接近上限时再采，超出的部分拾不到。`)}</li>
        <li>${t('黒蜡・白蜡も取得ログの対象です。道具染色と置物（可放置物）染色はどちらも有効です。',
          'Black and white wax are also logged. Both prop dyeing and placeable dyeing are enabled.',
          '黑蜡、白蜡也计入获取日志；道具染色与可放置物染色均已开启。')}</li>
      </ul>
    </section>`;
  renderResults();
}

function renderResults() {
  const el = root() && root().querySelector('#dye-results');
  if (!el) return;
  const r = compute();
  const mixText = PLANTS
    .filter(p => r.mix[p.key] > 0)
    .map(p => `${t(p.ja, p.en, p.zh)} ×${r.mix[p.key]}`)
    .join(' ＋ ');
  const singleText = PLANTS
    .map(p => `${t(p.ja, p.en, p.zh)}${t('だけなら', ' only: ', '单采 ')}×${Math.ceil(r.shortWax / p.yield)}`)
    .join(' ／ ');

  el.innerHTML = `
    <h2 class="fun-h2">${t('計算結果', 'Result', '计算结果')}</h2>
    <div class="dye-stats">
      <div class="dye-stat dye-stat-main">
        <span class="dye-stat-num">${num(r.craftable)}</span>
        <span class="dye-stat-label">${t('合成できる染料', 'Dye you can forge', '可合成染料')}</span>
      </div>
      <div class="dye-stat">
        <span class="dye-stat-num">${num(r.totalWax)}</span>
        <span class="dye-stat-label">${t('使える彩蜡（手持ち＋採集）', 'Usable color wax', '可用彩蜡（现有＋采）')}</span>
      </div>
      <div class="dye-stat">
        <span class="dye-stat-num">${num(r.leftover)}</span>
        <span class="dye-stat-label">${t('合成後の余り', 'Leftover wax', '合成后余蜡')}</span>
      </div>
    </div>
    ${r.plantYield ? `<p class="dye-line">${t(
      `植物の産出 +${num(r.plantYield)}${r.wasted ? `（うち上限超過で拾えない分 ${num(r.wasted)}）` : ''}`,
      `Plant yield +${num(r.plantYield)}${r.wasted ? ` (${num(r.wasted)} would exceed the pickup cap and be lost)` : ''}`,
      `植物产出 +${num(r.plantYield)}${r.wasted ? `（其中超拾取上限、拾不到 ${num(r.wasted)}）` : ''}`)}</p>` : ''}
    ${state.target > 0 ? (r.shortDye > 0 ? `
      <p class="dye-line dye-short">${t(
        `目標まで染料あと ${num(r.shortDye)} 個（彩蜡 ${num(r.shortWax)} 分）足りません。`,
        `Still short ${num(r.shortDye)} dye (${num(r.shortWax)} color wax) for your target.`,
        `离目标还差 ${num(r.shortDye)} 个染料（需彩蜡 ${num(r.shortWax)}）。`)}</p>
      <p class="dye-line">${t('おすすめの採集', 'Suggested gathering', '推荐采法')}：<strong>${mixText}</strong>${t(
        `（+${num(r.mix.gain)}、余り ${num(r.mix.gain - r.shortWax)}）`,
        ` (+${num(r.mix.gain)}, ${num(r.mix.gain - r.shortWax)} spare)`,
        `（+${num(r.mix.gain)}，多 ${num(r.mix.gain - r.shortWax)}）`)}</p>
      <p class="dye-line dye-dim">${singleText}</p>`
    : `<p class="dye-line dye-ok">${t(
        `目標 ${num(state.target)} 個に届きます（手持ち ${num(state.dye)} ＋ 合成 ${num(r.craftable)}）。`,
        `Target of ${num(state.target)} reached (held ${num(state.dye)} + forge ${num(r.craftable)}).`,
        `目标 ${num(state.target)} 个够了（现有 ${num(state.dye)} ＋ 合成 ${num(r.craftable)}）。`)}</p>`)
    : `<p class="dye-line dye-dim">${t('目標の染料を入れると、不足分と必要な植物の株数も出ます。',
        'Enter a target dye count to also see the shortfall and how many plants to gather.',
        '填了目标染料，还会算还差多少、要采几株植物。')}</p>`}`;
}

const STYLE_ID = 'dye-calc-styles';
function injectDyeStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .dye-calc-view .fun-wrap { max-width: 640px; }
    .dye-calc-view .dye-card { gap: 10px; }
    .dye-calc-view .dye-sub { margin-top: 4px; }
    .dye-calc-view .dye-hint { font-weight: 600; color: var(--hub-accent-ink); }
    .dye-calc-view .dye-input { text-align: center; font-variant-numeric: tabular-nums; }
    .dye-calc-view .dye-stats { display: flex; gap: 10px; }
    .dye-calc-view .dye-stat {
      flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 2px;
      padding: 12px 6px; border-radius: 14px; background: var(--hub-bg); border: 0.5px solid var(--hub-sep);
    }
    .dye-calc-view .dye-stat-main { background: var(--hub-accent-bg); border-color: transparent; }
    .dye-calc-view .dye-stat-num { font-size: 26px; font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
    .dye-calc-view .dye-stat-main .dye-stat-num { color: var(--hub-accent-ink); }
    .dye-calc-view .dye-stat-label { font-size: 11px; font-weight: 600; text-align: center; color: var(--hub-text-2); line-height: 1.4; }
    .dye-calc-view .dye-line { margin: 0; font-size: 13.5px; line-height: 1.7; }
    .dye-calc-view .dye-short { font-weight: 700; }
    .dye-calc-view .dye-ok { font-weight: 700; color: var(--hub-accent-ink); }
    .dye-calc-view .dye-dim { color: var(--hub-text-2); font-size: 12.5px; }
    .dye-calc-view .dye-params { margin: 0; padding-left: 18px; font-size: 12.5px; line-height: 1.8; color: var(--hub-text-2); }
  `;
  document.head.appendChild(style);
}
