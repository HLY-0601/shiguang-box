/* ================================================================
   👗 衣橱拼搭（#/closet）。从服饰图鉴全件里按槽位（发型/帽子/
   头饰/面具/脸饰/颈饰/斗篷/服装/鞋/道具）各选一件，拼成穿搭卡，
   可保存多套、导出 PNG 分享。不限已拥有，和穿搭日记（记照片）
   分工不同。

   逻辑借鉴 SkyGame-Planner（Silverfeelin，MIT）的 closet /
   collage 思路，本文件为自行重写的单文件模块，未搬其代码与
   图标素材。数据复用服饰图鉴自托管 outfitdefs.json，图标优先
   站内 assets/sky-icons 本地库，缺图退 CDN。保存 closetSets_v1。
   ================================================================ */
import { CURRENT_LANG, escapeHtml, pickLang } from '../../js/i18n.js';
import { zhTr } from '../../js/i18n-zh.js';
import { injectStylesheet } from '../bingo/bingo-view.js';

const t = (ja, en, zh) => CURRENT_LANG === 'zh' ? (zh ?? zhTr(ja)) : pickLang(en, ja);
const DATA_URL = new URL('../outfit-catalog/outfitdefs.json', import.meta.url).href;
const CDN_ICON = 'https://cdn.jsdelivr.net/gh/that-sky-project/that-sky-outfit-preview@98defc1f9378b752b83b9b1ae098f84d4926f266/icons/';
const LOCAL_ICON_BASE = 'assets/sky-icons/';
const KEY = 'closetSets_v1';
const SLOT_ORDER = ['hair', 'hat', 'horn', 'mask', 'face', 'neck', 'wing', 'body', 'feet', 'prop'];
const SLOT_ZH = { hair: '发型', hat: '帽子', horn: '头饰', mask: '面具', face: '脸饰', neck: '颈饰', wing: '斗篷', body: '服装', feet: '鞋', prop: '道具' };
const SLOT_JA = { hair: '髪型', hat: '帽子', horn: '角飾り', mask: 'マスク', face: '顔飾り', neck: '首飾り', wing: 'ケープ', body: '服', feet: '靴', prop: '持ち物' };
const SLOT_EN = { hair: 'Hair', hat: 'Hat', horn: 'Horn', mask: 'Mask', face: 'Face', neck: 'Neck', wing: 'Cape', body: 'Outfit', feet: 'Shoes', prop: 'Prop' };
const slotName = k => t(SLOT_JA[k] || k, SLOT_EN[k] || k, SLOT_ZH[k] || k);

let containerEl = null;
let slots = null;          // [{key,label,items:[{name,label,img}]}]
let loadError = false;
let activeSlot = 'wing';
let query = '';
let picks = {};            // slotKey -> item name
let setName = '';
let sets = loadSets();

function loadSets() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
function saveSets() { try { localStorage.setItem(KEY, JSON.stringify(sets)); } catch {} }

export function mount(container) {
  injectStylesheet();
  injectStyles();
  containerEl = container;
  activeSlot = 'wing'; query = ''; picks = {}; setName = '';
  sets = loadSets();
  container.innerHTML = `<div class="closet-view fun-view"><div class="fun-wrap"></div></div>`;
  render();
  root().addEventListener('click', onClick);
  root().addEventListener('input', onInput);
  load();
}
export function unmount() { containerEl = null; }
function root() { return containerEl && containerEl.querySelector('.closet-view'); }

async function load() {
  try {
    const [data, manifest] = await Promise.all([
      fetch(DATA_URL).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
      fetch(LOCAL_ICON_BASE + 'manifest.json', { cache: 'force-cache' }).then(r => r.json()).catch(() => []),
    ]);
    const local = new Set(manifest);
    slots = SLOT_ORDER.map(key => {
      const s = (data.slots || []).find(x => x.key === key);
      if (!s) return null;
      const items = (s.items || [])
        .filter(it => !it.none && !/_None$/.test(it.name || ''))
        .map(it => {
          const f = (it.name || '') + '.png';
          const img = local.has(f) ? LOCAL_ICON_BASE + encodeURIComponent(f)
            : (it.iconFile && !/^(https?:)?\/\//.test(it.iconFile) && !String(it.iconFile).startsWith('assets/')
              ? CDN_ICON + encodeURIComponent(it.iconFile)
              : (it.icon && it.icon !== 'UiWip' ? CDN_ICON + encodeURIComponent(it.icon + '_100.png') : ''));
          return { name: it.name, label: displayLabel(it), img };
        })
        .filter(it => it.img);
      return { key, items };
    }).filter(Boolean);
    // 宴会粉色背带裤（图鉴 RECENT_EXTRA 同款补入）
    const body = slots.find(s => s.key === 'body');
    if (body) body.items.push({ name: 'Feast Pink Overalls', label: t('聖なる星の日々ピンクオーバーオール', 'Feast Pink Overalls', '盛宴粉色背带裤'), img: 'assets/sky-icons/CharSkyKid_Body_FeastAttireTrousers.png' });
    loadError = false;
  } catch {
    slots = null;
    loadError = true;
  }
  if (containerEl) render();
}

const SLOT_PREFIX = new Set(['Body', 'Wing', 'Prop', 'Hair', 'Mask', 'Hat', 'Horn', 'Neck', 'Foot', 'Feet', 'Face', 'Shoes', 'Outfit']);
function displayLabel(it) {
  const s = it.label || it.name || '—';
  const sp = s.indexOf(' ');
  return sp > 0 && SLOT_PREFIX.has(s.slice(0, sp)) ? s.slice(sp + 1) : s;
}

function pickedItems() {
  if (!slots) return [];
  return SLOT_ORDER.map(k => {
    const s = slots.find(x => x.key === k);
    const it = s && picks[k] ? s.items.find(i => i.name === picks[k]) : null;
    return { slot: k, item: it || null };
  });
}

function render() {
  const wrap = root() && root().querySelector('.fun-wrap');
  if (!wrap) return;
  const head = `
    <div class="fun-head">
      <h1 class="fun-h1"><svg class="inline-icon" width="24" height="24" aria-hidden="true"><use href="#i-hanger"/></svg>${t('クローゼット', 'Closet', '衣橱拼搭')}</h1>
      <p class="fun-lead">${t('図鑑の全アイテムから部位ごとに選んでコーデカードを作ります。複数保存して画像で共有できます。', 'Pick one piece per slot from the whole catalog to build an outfit card. Save several sets and export as an image.', '从图鉴全件里按槽位各选一件拼穿搭卡，可保存多套、导出图片分享。')}</p>
    </div>`;
  if (!slots) {
    wrap.innerHTML = head + `<section class="fun-panel cl-card"><p class="cl-empty">${loadError
      ? `${t('データの読み込みに失敗しました', 'Failed to load data', '数据加载失败')} <button class="cl-btn" data-act="retry">${t('再試行', 'Retry', '重试')}</button>`
      : t('読み込み中…', 'Loading…', '加载中…')}</p></section>`;
    return;
  }
  const card = pickedItems().map(({ slot, item }) => `
    <button class="cl-cell ${item ? 'picked' : ''} ${activeSlot === slot ? 'active' : ''}" data-slot="${slot}" title="${escapeHtml(slotName(slot))}">
      ${item ? `<img src="${escapeHtml(item.img)}" alt="" loading="lazy">` : `<span class="cl-plus">+</span>`}
      <span class="cl-cell-slot">${escapeHtml(slotName(slot))}</span>
      <span class="cl-cell-label">${item ? escapeHtml(item.label) : ''}</span>
    </button>`).join('');

  const cur = slots.find(s => s.key === activeSlot) || slots[0];
  const q = query.trim().toLowerCase();
  const visible = cur.items.filter(it => !q || (it.label + ' ' + it.name).toLowerCase().includes(q));
  const grid = visible.slice(0, 240).map(it => `
    <button class="cl-item ${picks[cur.key] === it.name ? 'sel' : ''}" data-pick="${escapeHtml(it.name)}" title="${escapeHtml(it.label)}">
      <img src="${escapeHtml(it.img)}" alt="" loading="lazy"><span>${escapeHtml(it.label)}</span>
    </button>`).join('');

  const setList = sets.length ? sets.map((s, i) => `
    <div class="cl-set">
      <span class="cl-set-name">${escapeHtml(s.name || (t('コーデ', 'Set', '穿搭') + ' ' + (i + 1)))}</span>
      <span class="cl-set-n">${Object.keys(s.picks || {}).length} ${t('点', 'pieces', '件')}</span>
      <button class="cl-btn" data-load="${i}">${t('開く', 'Load', '载入')}</button>
      <button class="cl-btn cl-danger" data-del="${i}">${t('削除', 'Delete', '删除')}</button>
    </div>`).join('') : `<p class="cl-empty">${t('保存したコーデはまだありません', 'No saved sets yet', '还没保存过穿搭')}</p>`;

  wrap.innerHTML = head + `
    <section class="fun-panel cl-card">
      <div class="cl-board">${card}</div>
      <div class="cl-actions">
        <input id="clName" class="cl-input" type="text" maxlength="24" placeholder="${t('コーデ名', 'Set name', '穿搭名')}" value="${escapeHtml(setName)}">
        <button class="cl-btn cl-primary" data-act="save">${t('保存', 'Save set', '保存这套')}</button>
        <button class="cl-btn" data-act="random">${t('ランダム', 'Random', '随机一套')}</button>
        <button class="cl-btn" data-act="clear">${t('クリア', 'Clear', '清空')}</button>
        <button class="cl-btn cl-primary" data-act="export">${t('画像を書き出す', 'Export image', '导出图片')}</button>
      </div>
    </section>
    <section class="fun-panel cl-card">
      <div class="cl-tabs">${slots.map(s => `<button class="cl-tab ${s.key === activeSlot ? 'active' : ''}" data-slot="${s.key}">${escapeHtml(slotName(s.key))} <small>${s.items.length}</small></button>`).join('')}</div>
      <input id="clSearch" class="cl-input cl-search" type="search" placeholder="${t('検索…', 'Search…', '搜索…')}" value="${escapeHtml(query)}" autocomplete="off">
      <div class="cl-grid">${grid || `<p class="cl-empty">${t('該当なし', 'No matches', '没有匹配的')}</p>`}</div>
      ${visible.length > 240 ? `<p class="cl-empty">${visible.length} ${t('点中240点を表示。検索で絞ってください', 'items, showing 240. Search to narrow down', '件，只显示前 240 件，用搜索缩小范围')}</p>` : ''}
    </section>
    <section class="fun-panel cl-card">
      <h2 class="cl-h2">${t('保存したコーデ', 'Saved sets', '已保存的穿搭')}</h2>
      ${setList}
    </section>`;
}

function onInput(e) {
  if (e.target.id === 'clSearch') {
    query = e.target.value;
    render();
    const s = root().querySelector('#clSearch');
    if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
  } else if (e.target.id === 'clName') {
    setName = e.target.value;
  }
}

function onClick(e) {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.slot) { activeSlot = btn.dataset.slot; render(); return; }
  if (btn.dataset.pick) {
    picks[activeSlot] = picks[activeSlot] === btn.dataset.pick ? undefined : btn.dataset.pick;
    if (!picks[activeSlot]) delete picks[activeSlot];
    render(); return;
  }
  if (btn.dataset.load !== undefined) {
    const s = sets[Number(btn.dataset.load)];
    if (s) { picks = { ...(s.picks || {}) }; setName = s.name || ''; render(); }
    return;
  }
  if (btn.dataset.del !== undefined) {
    sets.splice(Number(btn.dataset.del), 1);
    saveSets(); render(); return;
  }
  switch (btn.dataset.act) {
    case 'retry': loadError = false; render(); load(); break;
    case 'clear': picks = {}; setName = ''; render(); break;
    case 'random':
      picks = {};
      for (const s of slots) if (s.items.length) picks[s.key] = s.items[Math.floor(Math.random() * s.items.length)].name;
      render(); break;
    case 'save': {
      if (!Object.keys(picks).length) return;
      sets.unshift({ name: setName.trim(), picks: { ...picks }, at: Date.now() });
      sets = sets.slice(0, 50);
      saveSets(); render(); break;
    }
    case 'export': exportImage(); break;
  }
}

async function exportImage() {
  const chosen = pickedItems().filter(x => x.item);
  if (!chosen.length) return;
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1b2a4a'); grad.addColorStop(1, '#0d1526');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.font = '800 64px sans-serif';
  ctx.fillText(setName.trim() || t('クローゼット', 'Closet', '衣橱拼搭'), 64, 110);
  ctx.font = '32px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.65)';
  ctx.fillText('Voidborn', 64, 162);

  const cols = 3, cellW = (W - 128 - (cols - 1) * 28) / cols, cellH = 300;
  let i = 0;
  for (const { slot, item } of chosen) {
    const x = 64 + (i % cols) * (cellW + 28);
    const y = 210 + Math.floor(i / cols) * (cellH + 28);
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    ctx.beginPath(); ctx.roundRect(x, y, cellW, cellH, 28); ctx.fill();
    try {
      const img = await loadImg(item.img);
      const size = 190;
      ctx.drawImage(img, x + (cellW - size) / 2, y + 26, size, size);
    } catch {}
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '26px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(slotName(slot), x + cellW / 2, y + 248);
    ctx.fillStyle = '#fff'; ctx.font = '600 28px sans-serif';
    ctx.fillText(truncate(ctx, item.label, cellW - 24), x + cellW / 2, y + 284);
    ctx.textAlign = 'left';
    i++;
  }
  const a = document.createElement('a');
  a.download = 'voidborn-closet.png';
  a.href = cv.toDataURL('image/png');
  a.click();
}
function truncate(ctx, s, maxW) {
  if (ctx.measureText(s).width <= maxW) return s;
  while (s.length && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}
function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:/.test(src)) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function injectStyles() {
  if (document.getElementById('closet-styles')) return;
  const st = document.createElement('style');
  st.id = 'closet-styles';
  st.textContent = `
    .closet-view .cl-card{margin-top:14px}
    .closet-view .cl-board{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}
    @media(max-width:560px){.closet-view .cl-board{grid-template-columns:repeat(3,1fr)}}
    .closet-view .cl-cell{display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px 4px;border-radius:14px;border:1px solid var(--hub-border,rgba(128,128,128,.25));background:var(--hub-surface,transparent);color:inherit;cursor:pointer;min-height:104px}
    .closet-view .cl-cell.active{outline:2px solid var(--hub-accent,#4a98e9)}
    .closet-view .cl-cell img{width:52px;height:52px;object-fit:contain;background:radial-gradient(circle at 50% 42%,#3a4a6b,#1d2740);border-radius:12px;padding:4px;box-sizing:border-box}
    .closet-view .cl-plus{font-size:28px;line-height:52px;opacity:.4}
    .closet-view .cl-cell-slot{font-size:11px;opacity:.65}
    .closet-view .cl-cell-label{font-size:11px;font-weight:600;text-align:center;word-break:break-word}
    .closet-view .cl-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
    .closet-view .cl-input{flex:1 1 140px;padding:9px 12px;border-radius:10px;border:1px solid var(--hub-border,rgba(128,128,128,.3));background:transparent;color:inherit;font-size:14px}
    .closet-view .cl-search{width:100%;flex:none;margin:10px 0;box-sizing:border-box}
    .closet-view .cl-btn{padding:9px 14px;border-radius:10px;border:1px solid var(--hub-border,rgba(128,128,128,.3));background:transparent;color:inherit;cursor:pointer;font-size:13px}
    .closet-view .cl-primary{background:var(--hub-accent,#4a98e9);border-color:transparent;color:#fff;font-weight:700}
    .closet-view .cl-danger{color:#e5484d}
    .closet-view .cl-tabs{display:flex;flex-wrap:wrap;gap:6px}
    .closet-view .cl-tab{padding:7px 12px;border-radius:999px;border:1px solid var(--hub-border,rgba(128,128,128,.3));background:transparent;color:inherit;cursor:pointer;font-size:13px}
    .closet-view .cl-tab.active{background:var(--hub-accent,#4a98e9);color:#fff;border-color:transparent}
    .closet-view .cl-tab small{opacity:.7}
    .closet-view .cl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px;max-height:420px;overflow:auto}
    .closet-view .cl-item{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px;border-radius:12px;border:1px solid transparent;background:transparent;color:inherit;cursor:pointer}
    .closet-view .cl-item.sel{border-color:var(--hub-accent,#4a98e9);background:rgba(74,152,233,.12)}
    .closet-view .cl-item img{width:48px;height:48px;object-fit:contain;background:radial-gradient(circle at 50% 42%,#3a4a6b,#1d2740);border-radius:10px;padding:3px;box-sizing:border-box}
    .closet-view .cl-item span{font-size:10px;text-align:center;word-break:break-word;opacity:.85}
    .closet-view .cl-h2{font-size:15px;margin:0 0 10px}
    .closet-view .cl-set{display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--hub-border,rgba(128,128,128,.18))}
    .closet-view .cl-set-name{font-weight:700;flex:1;word-break:break-word}
    .closet-view .cl-set-n{font-size:12px;opacity:.65}
    .closet-view .cl-empty{font-size:13px;opacity:.7;margin:8px 0}
  `;
  document.head.appendChild(st);
}
