// map-view.js — 互动地图（自研轻量看图器，无外部地图库依赖）
// 数据：Fandom 光遇 Wiki Interactive Maps（getmap API，CC-BY-SA）；底图与 popup 图片走 weserv 代理。
// 导出 mount(container) / unmount()，与站点 router-registry 的 lazyToolEntry 形态一致。

import {
  MAP_LIST, CACHE_KEY, getMapApiUrl, normalizeMap,
  filterMarkers, searchMarkers, mapLabel, categoryLabel,
} from './map-data.js';

const T = {
  zh: {
    title: '互动地图', sub: '先祖、光之翼、蜡烛与神龛位置',
    map: '地图', categories: '类别', search: '搜索标记…', searchAll: '跨图搜索',
    results: '条结果', noResult: '没有找到', reset: '复位', zoomIn: '放大', zoomOut: '缩小',
    updated: '地图数据更新于', snapshot: '离线快照', live: '实时数据', cache: '本地缓存',
    openWiki: '在 Wiki 查看', close: '关闭', markers: '个标记',
    groupRealm: '境界', groupArea: '区域', groupDailies: '日常任务',
    credit: '地图数据：Sky: Children of the Light Wiki（Fandom），CC-BY-SA；底图作者 solsuga 等社区作者。',
    loading: '正在加载地图…', loadFail: '地图加载失败，请稍后重试。',
  },
  ja: {
    title: 'ワールドマップ', sub: '精霊・光の子・キャンドル・祠の位置',
    map: 'マップ', categories: 'カテゴリ', search: 'マーカーを検索…', searchAll: '全マップ検索',
    results: '件', noResult: '見つかりませんでした', reset: 'リセット', zoomIn: '拡大', zoomOut: '縮小',
    updated: '地図データ更新', snapshot: 'オフラインスナップショット', live: 'ライブデータ', cache: 'ローカルキャッシュ',
    openWiki: 'Wikiで見る', close: '閉じる', markers: '個のマーカー',
    groupRealm: 'エリア', groupArea: '地域', groupDailies: 'デイリー',
    credit: '地図データ：Sky: Children of the Light Wiki（Fandom）、CC-BY-SA；背景地図は solsuga ほかコミュニティ作者による。',
    loading: '地図を読み込み中…', loadFail: '地図の読み込みに失敗しました。しばらくしてからお試しください。',
  },
  en: {
    title: 'World Map', sub: 'Spirits, Children of Light, candles and shrines',
    map: 'Map', categories: 'Categories', search: 'Search markers…', searchAll: 'Search all maps',
    results: 'results', noResult: 'No results', reset: 'Reset', zoomIn: 'Zoom in', zoomOut: 'Zoom out',
    updated: 'Map data updated', snapshot: 'Offline snapshot', live: 'Live data', cache: 'Local cache',
    openWiki: 'View on Wiki', close: 'Close', markers: 'markers',
    groupRealm: 'Realms', groupArea: 'Areas', groupDailies: 'Dailies',
    credit: 'Map data: Sky: Children of the Light Wiki (Fandom), CC-BY-SA; base maps by solsuga and other community authors.',
    loading: 'Loading map…', loadFail: 'Failed to load the map. Please try again later.',
  },
};

let LANG = 'zh';

// 适配点：读站点 i18n 的当前语言（与 daily-check 合并版同一方式）。
async function resolveSiteLang() {
  try {
    const m = await import('../../js/i18n.js');
    const l = m && (m.CURRENT_LANG || (typeof m.getLang === 'function' ? m.getLang() : null));
    if (l && T[l]) return l;
  } catch (_) { /* 站外独立使用时回退 zh */ }
  return 'zh';
}

const CSS = `
.map-root{font-family:inherit;color:inherit}
.map-head{margin:4px 0 10px}
.map-title{font-size:20px;font-weight:700;margin:0}
.map-sub{font-size:12px;opacity:.65;margin-top:2px}
.map-status{font-size:12px;opacity:.65;margin-top:2px}
.map-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}
.map-controls select,.map-controls input[type=search]{padding:6px 8px;border:1px solid rgba(128,128,128,.4);border-radius:8px;background:transparent;color:inherit;font:inherit}
.map-controls input[type=search]{min-width:180px;flex:1}
.map-btn{padding:6px 10px;border:1px solid rgba(128,128,128,.4);border-radius:8px;background:transparent;color:inherit;cursor:pointer;font:inherit}
.map-btn:hover{border-color:var(--hub-accent,#26428B);color:var(--hub-accent,#26428B)}
.map-searchwrap{position:relative;flex:1;min-width:180px;display:flex}
.map-searchwrap input{width:100%}
.map-results{position:absolute;top:calc(100% + 4px);left:0;right:0;max-height:280px;overflow:auto;background:var(--hub-card,#fff);border:1px solid var(--hub-border,rgba(128,128,128,.35));border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.18);z-index:30}
.map-result{display:block;width:100%;text-align:left;padding:8px 10px;background:transparent;border:0;color:inherit;cursor:pointer;font:inherit}
.map-result:hover{background:var(--hub-accent-bg,rgba(38,66,139,.08))}
.map-result small{opacity:.65}
.map-cats{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
.map-cat{display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border:1px solid rgba(128,128,128,.35);border-radius:999px;font-size:12px;cursor:pointer;user-select:none}
.map-cat input{accent-color:var(--hub-accent,#26428B)}
.map-cat .dot{width:10px;height:10px;border-radius:50%;flex:none}
.map-cat.off{opacity:.45}
.map-stage{position:relative;overflow:hidden;border:1px solid rgba(128,128,128,.35);border-radius:12px;background:#0d1020;touch-action:none;cursor:grab}
.map-stage.dragging{cursor:grabbing}
.map-canvas{position:relative;transform-origin:0 0;will-change:transform}
.map-bg{display:block;width:100%;height:auto;user-select:none;-webkit-user-drag:none;pointer-events:none}
.map-marker{position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border:2px solid rgba(255,255,255,.9);box-shadow:0 1px 4px rgba(0,0,0,.5);cursor:pointer;padding:0}
.map-marker.hl{outline:3px solid var(--hub-accent,#26428B);outline-offset:2px;z-index:5}
.map-zoom{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:6px;z-index:10}
.map-zoom button{width:34px;height:34px;border-radius:8px;border:1px solid rgba(128,128,128,.4);background:var(--hub-card,#fff);color:inherit;font-size:16px;cursor:pointer}
.map-popup{margin-top:10px;border:1px solid rgba(128,128,128,.35);border-radius:12px;padding:12px}
.map-popup h3{margin:0 0 6px;font-size:16px}
.map-popup p{margin:0 0 8px;font-size:13px;line-height:1.6;white-space:pre-wrap}
.map-popup img{max-width:100%;border-radius:8px;margin-bottom:8px}
.map-popup a{color:var(--hub-accent,#26428B)}
.map-credit{font-size:11px;opacity:.55;margin-top:10px;line-height:1.5}
.map-empty{padding:24px;text-align:center;opacity:.7}
@media (max-width:640px){.map-marker{width:18px;height:18px;margin:-9px 0 0 -9px}}
`;

const state = {
  container: null, root: null,
  maps: [], byName: new Map(),
  current: null,          // 当前地图 normalize 后对象
  catsOn: new Set(),      // 勾选的类别 id（空 = 全部）
  query: '',
  hl: null,               // 高亮标记 id
  tx: 0, ty: 0, scale: 1,
  status: 'loading', fetchedAt: null,
  styleEl: null, disposers: [],
};

function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function curMapEntry() {
  return MAP_LIST.find((e) => e.name === (state.current && state.current.name));
}

function groupLabel(g) {
  return T[LANG]['group' + g[0].toUpperCase() + g.slice(1)] || g;
}

function on(elNode, type, fn, opts) {
  elNode.addEventListener(type, fn, opts);
  state.disposers.push(() => elNode.removeEventListener(type, fn, opts));
}

// ---------- 数据加载 ----------
async function fetchLiveMap(name, ms = 15000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(getMapApiUrl(name), { signal: ctrl.signal });
    if (!res.ok) return null; // 404 等单图失败：跳过该图
    const raw = await res.json();
    if (raw && raw.error) return null;
    return normalizeMap(name, raw);
  } catch (_) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function loadSnapshot() {
  try {
    const url = new URL('./map-snapshot.json', import.meta.url).href;
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  }
}

function applyMaps(maps, status, fetchedAt) {
  state.maps = maps;
  state.byName = new Map(maps.map((m) => [m.name, m]));
  state.status = status;
  state.fetchedAt = fetchedAt || null;
  if (!state.current || !state.byName.has(state.current.name)) {
    state.current = state.byName.get('Daylight Prairie') || maps[0] || null;
  }
  state.catsOn = new Set();
  state.hl = null;
  renderAll();
}

async function loadData() {
  // 1) 先渲本地快照（离线也能看）
  const snap = await loadSnapshot();
  let snapshotMaps = [];
  if (snap && Array.isArray(snap.maps) && snap.maps.length) {
    snapshotMaps = snap.maps;
    applyMaps(snapshotMaps, 'snapshot', snap.generatedAt || null);
  }
  // 2) 后台并行抓 live，成功则替换并写缓存；单图失败跳过
  try {
    const results = await Promise.all(MAP_LIST.map((e) => fetchLiveMap(e.name)));
    const live = results.filter(Boolean);
    if (live.length > 0) {
      const fetchedAt = new Date().toISOString();
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt, maps: live }));
      } catch (_) { /* 存储满时忽略 */ }
      applyMaps(live, 'live', fetchedAt);
      return;
    }
  } catch (_) { /* live 全失败：保留快照 */ }
  if (!snapshotMaps.length) {
    // 3) 快照也没有：尝试 localStorage 旧缓存
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Array.isArray(cached.maps) && cached.maps.length) {
        applyMaps(cached.maps, 'cache', cached.fetchedAt || null);
        return;
      }
    } catch (_) { /* ignore */ }
    state.status = 'error';
    renderAll();
  }
}

// ---------- 渲染 ----------
function statusText() {
  const t = T[LANG];
  const when = state.fetchedAt ? new Date(state.fetchedAt).toLocaleString(LANG === 'ja' ? 'ja-JP' : LANG === 'en' ? 'en-US' : 'zh-CN') : '';
  if (state.status === 'live') return `${t.updated} ${when} · ${t.live}`;
  if (state.status === 'cache') return `${t.updated} ${when} · ${t.cache}`;
  if (state.status === 'snapshot') return `${t.updated} ${when} · ${t.snapshot}`;
  return '';
}

function renderAll() {
  if (!state.root) return;
  const t = T[LANG];
  state.root.querySelector('.map-status').textContent = statusText();
  renderSelect();
  renderCats();
  renderStage();
  renderPopup(null);
}

function renderSelect() {
  const sel = state.root.querySelector('.map-select');
  const cur = state.current ? state.current.name : '';
  sel.innerHTML = '';
  for (const g of ['realm', 'area', 'dailies']) {
    const og = document.createElement('optgroup');
    og.label = groupLabel(g);
    for (const e of MAP_LIST.filter((x) => x.group === g)) {
      if (!state.byName.has(e.name)) continue; // 抓失败的图不出现在列表里
      const o = document.createElement('option');
      o.value = e.name;
      o.textContent = mapLabel(e, LANG);
      if (e.name === cur) o.selected = true;
      og.appendChild(o);
    }
    if (og.children.length) sel.appendChild(og);
  }
}

function renderCats() {
  const wrap = state.root.querySelector('.map-cats');
  wrap.innerHTML = '';
  const m = state.current;
  if (!m) return;
  const counts = {};
  for (const mk of m.markers) counts[mk.cat] = (counts[mk.cat] || 0) + 1;
  for (const c of m.categories) {
    const n = counts[c.id] || 0;
    if (!n) continue;
    const label = el('label', 'map-cat' + (state.catsOn.size && !state.catsOn.has(c.id) ? ' off' : ''));
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !state.catsOn.size || state.catsOn.has(c.id);
    on(cb, 'change', () => {
      if (cb.checked) state.catsOn.add(c.id);
      else state.catsOn.delete(c.id);
      // 全选后视为“不过滤”，与空集等价
      if (state.catsOn.size === m.categories.filter((x) => (counts[x.id] || 0) > 0).length) state.catsOn.clear();
      renderCats();
      renderMarkers();
    });
    const dot = el('span', 'dot');
    dot.style.background = c.color;
    label.append(cb, dot, document.createTextNode(` ${categoryLabel(c.name, LANG)} (${n})`));
    wrap.appendChild(label);
  }
}

function visibleMarkers() {
  if (!state.current) return [];
  return filterMarkers(state.current.markers, { cats: state.catsOn.size ? state.catsOn : null, query: '' });
}

function renderStage() {
  const stage = state.root.querySelector('.map-stage');
  const canvas = state.root.querySelector('.map-canvas');
  if (!canvas) return; // 画布一旦被移除就不再重建（由 mount 一次性创建）
  const m = state.current;
  if (!m) {
    // 注意：只能写 canvas，不能写 stage.innerHTML（会连 .map-canvas 与缩放按钮一起毁掉）
    canvas.innerHTML = `<div class="map-empty">${esc(T[LANG].loadFail)}</div>`;
    return;
  }
  const [W, H] = m.bounds[1];
  stage.style.aspectRatio = W && H ? `${W} / ${H}` : '2480 / 3508';
  canvas.style.width = '100%';
  const bgUrl = m.bg && m.bg.url ? m.bg.url : null; // 已在 normalizeMap 里转 weserv 代理
  // 底图（W/H 来自 bounds；Whole Shrine Map 的 bg 为 2000×2000，拉伸到 bounds 3500×3500）
  let img = canvas.querySelector('.map-bg');
  if (!img) {
    img = document.createElement('img');
    img.className = 'map-bg';
    img.alt = '';
    img.draggable = false;
    canvas.prepend(img);
  }
  if (img.dataset.src !== (bgUrl || '')) {
    img.dataset.src = bgUrl || '';
    img.src = bgUrl || '';
  }
  applyTransform();
  renderMarkers();
}

function renderMarkers() {
  const canvas = state.root.querySelector('.map-canvas');
  canvas.querySelectorAll('.map-marker').forEach((n) => n.remove());
  const m = state.current;
  if (!m) return;
  const [W, H] = m.bounds[1];
  const catColor = new Map(m.categories.map((c) => [c.id, c.color]));
  for (const mk of visibleMarkers()) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'map-marker' + (state.hl === mk.id ? ' hl' : '');
    b.style.left = `${(mk.x / W) * 100}%`;
    b.style.top = `${(mk.y / H) * 100}%`;
    b.style.background = catColor.get(mk.cat) || '#888';
    b.title = mk.title || '';
    b.setAttribute('aria-label', mk.title || '');
    on(b, 'click', (ev) => {
      if (state._dragged) return;
      ev.stopPropagation();
      state.hl = mk.id;
      renderMarkers();
      renderPopup(mk);
    });
    canvas.appendChild(b);
  }
}

function renderPopup(mk) {
  const box = state.root.querySelector('.map-popup-wrap');
  box.innerHTML = '';
  if (!mk) return;
  const t = T[LANG];
  const card = el('div', 'map-popup');
  const h = el('h3', null, esc(mk.title || ''));
  card.appendChild(h);
  if (mk.img && mk.img.url) {
    const im = document.createElement('img');
    im.src = mk.img.url; // 已在 normalizeMap 里转 weserv 代理
    im.alt = '';
    im.loading = 'lazy';
    card.appendChild(im);
  }
  if (mk.desc) card.appendChild(el('p', null, esc(mk.desc)));
  const row = el('div', null, '');
  if (mk.link && mk.link.url) {
    const a = document.createElement('a');
    a.href = mk.link.url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = mk.link.label || t.openWiki;
    row.appendChild(a);
    row.appendChild(document.createTextNode('  '));
  }
  const close = el('button', 'map-btn', esc(t.close));
  on(close, 'click', () => { state.hl = null; renderMarkers(); renderPopup(null); });
  row.appendChild(close);
  card.appendChild(row);
  box.appendChild(card);
}

function applyTransform() {
  const canvas = state.root.querySelector('.map-canvas');
  if (!canvas) return;
  canvas.style.transform = `translate(${state.tx}px, ${state.ty}px) scale(${state.scale})`;
}

function resetView() {
  state.tx = 0; state.ty = 0; state.scale = 1;
  applyTransform();
}

function centerMarker(mk) {
  const stage = state.root.querySelector('.map-stage');
  const m = state.current;
  if (!stage || !m) return;
  const [W, H] = m.bounds[1];
  const rect = stage.getBoundingClientRect();
  const s = 2;
  state.scale = s;
  state.tx = rect.width / 2 - (mk.x / W) * rect.width * s;
  state.ty = rect.height / 2 - (mk.y / H) * rect.height * s;
  applyTransform();
}

function switchMap(name, focusMarker) {
  const m = state.byName.get(name);
  if (!m) return;
  state.current = m;
  state.catsOn = new Set();
  state.hl = null;
  state.query = '';
  const input = state.root.querySelector('.map-search');
  if (input) input.value = '';
  state.root.querySelector('.map-results').innerHTML = '';
  resetView();
  renderCats();
  renderStage();
  renderPopup(null);
  if (focusMarker) {
    const mk = m.markers.find((x) => x.id === focusMarker.id);
    if (mk) {
      state.hl = mk.id;
      centerMarker(mk);
      renderMarkers();
      renderPopup(mk);
    }
  }
}

function renderSearchResults() {
  const box = state.root.querySelector('.map-results');
  box.innerHTML = '';
  const q = state.query.trim();
  if (!q) return;
  const hits = searchMarkers(state.maps, q, 30);
  if (!hits.length) {
    box.appendChild(el('div', 'map-result', esc(T[LANG].noResult)));
    return;
  }
  for (const hit of hits) {
    const entry = MAP_LIST.find((e) => e.name === hit.map);
    const b = el('button', 'map-result', '');
    b.type = 'button';
    b.innerHTML = `${esc(hit.marker.title)} <small>· ${esc(mapLabel(entry, LANG))}</small>`;
    on(b, 'click', () => switchMap(hit.map, hit.marker));
    box.appendChild(b);
  }
}

// ---------- mount / unmount ----------
export function mount(container) {
  state.container = container;
  state.disposers = [];
  container.innerHTML = '';
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  state.styleEl = style;

  const root = el('div', 'map-root');
  state.root = root;
  const t0 = T[LANG];
  root.innerHTML = `
    <div class="map-head">
      <h2 class="map-title">${esc(t0.title)}</h2>
      <div class="map-sub">${esc(t0.sub)}</div>
      <div class="map-status">${esc(t0.loading)}</div>
    </div>
    <div class="map-controls">
      <label>${esc(t0.map)} <select class="map-select"></select></label>
      <div class="map-searchwrap">
        <input class="map-search" type="search" placeholder="${esc(t0.search)}" aria-label="${esc(t0.searchAll)}">
        <div class="map-results"></div>
      </div>
    </div>
    <div class="map-cats"></div>
    <div class="map-stage">
      <div class="map-canvas"></div>
      <div class="map-zoom">
        <button type="button" class="map-zoomin" aria-label="${esc(t0.zoomIn)}">＋</button>
        <button type="button" class="map-zoomout" aria-label="${esc(t0.zoomOut)}">－</button>
        <button type="button" class="map-reset" aria-label="${esc(t0.reset)}">⟲</button>
      </div>
    </div>
    <div class="map-popup-wrap"></div>
    <div class="map-credit">${esc(t0.credit)}</div>
  `;
  container.appendChild(root);

  // 语言跟随站点
  resolveSiteLang().then((l) => {
    if (l !== LANG) {
      LANG = l;
      if (state.root) {
        const t = T[LANG];
        state.root.querySelector('.map-title').textContent = t.title;
        state.root.querySelector('.map-sub').textContent = t.sub;
        state.root.querySelector('.map-search').placeholder = t.search;
        state.root.querySelector('.map-credit').textContent = t.credit;
        renderAll();
      }
    }
  });

  const stage = root.querySelector('.map-stage');
  const sel = root.querySelector('.map-select');
  on(sel, 'change', () => switchMap(sel.value));
  const search = root.querySelector('.map-search');
  on(search, 'input', () => { state.query = search.value; renderSearchResults(); });
  on(search, 'focus', () => renderSearchResults());
  on(document, 'click', (ev) => {
    if (!root.contains(ev.target)) root.querySelector('.map-results').innerHTML = '';
  });

  // 缩放按钮
  on(root.querySelector('.map-zoomin'), 'click', () => {
    state.scale = Math.min(6, state.scale * 1.4);
    applyTransform();
  });
  on(root.querySelector('.map-zoomout'), 'click', () => {
    state.scale = Math.max(0.5, state.scale / 1.4);
    applyTransform();
  });
  on(root.querySelector('.map-reset'), 'click', resetView);

  // 拖拽平移（指针事件：鼠标 + 触摸单指）
  let drag = null;
  on(stage, 'pointerdown', (ev) => {
    if (ev.target.closest('.map-zoom')) return;
    drag = { x: ev.clientX, y: ev.clientY, tx: state.tx, ty: state.ty, moved: false };
    stage.classList.add('dragging');
    stage.setPointerCapture(ev.pointerId);
  });
  on(stage, 'pointermove', (ev) => {
    if (!drag) return;
    const dx = ev.clientX - drag.x;
    const dy = ev.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; state._dragged = true; }
    state.tx = drag.tx + dx;
    state.ty = drag.ty + dy;
    applyTransform();
  });
  const endDrag = () => {
    if (drag && drag.moved) setTimeout(() => { state._dragged = false; }, 0);
    drag = null;
    stage.classList.remove('dragging');
  };
  on(stage, 'pointerup', endDrag);
  on(stage, 'pointercancel', endDrag);

  // 滚轮缩放（以光标为中心）
  on(stage, 'wheel', (ev) => {
    ev.preventDefault();
    const rect = stage.getBoundingClientRect();
    const cx = ev.clientX - rect.left;
    const cy = ev.clientY - rect.top;
    const factor = ev.deltaY < 0 ? 1.15 : 1 / 1.15;
    const ns = Math.min(6, Math.max(0.5, state.scale * factor));
    state.tx = cx - ((cx - state.tx) / state.scale) * ns;
    state.ty = cy - ((cy - state.ty) / state.scale) * ns;
    state.scale = ns;
    applyTransform();
  }, { passive: false });

  // 双击放大
  on(stage, 'dblclick', (ev) => {
    if (ev.target.closest('.map-marker, .map-zoom')) return;
    const rect = stage.getBoundingClientRect();
    const cx = ev.clientX - rect.left;
    const cy = ev.clientY - rect.top;
    const ns = Math.min(6, state.scale * 1.6);
    state.tx = cx - ((cx - state.tx) / state.scale) * ns;
    state.ty = cy - ((cy - state.ty) / state.scale) * ns;
    state.scale = ns;
    applyTransform();
  });

  loadData();
}

export function unmount() {
  for (const d of state.disposers) { try { d(); } catch (_) { /* ignore */ } }
  state.disposers = [];
  if (state.styleEl) { state.styleEl.remove(); state.styleEl = null; }
  if (state.container) state.container.innerHTML = '';
  state.container = null;
  state.root = null;
  state.maps = [];
  state.byName = new Map();
  state.current = null;
}
