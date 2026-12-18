/* ================================================================
   height-view.js — 身高仪 + 光崽档案卡
   上半：档案卡模式（粘贴 o= 链接 / 上传二维码截图，本地解析，
   国际服 o= / 国服藏宝阁链接）；下半：用户新版身高仪 iframe。
   装扮图标复用 outfitdefs + assets/sky-icons，无图标占位。
   ================================================================ */
import { decodeOutfitCode, calculateStats } from './height-data.js';

let container = null;
let jsqrPromise = null;
let outfitIndex = null; // name(lower) -> {slot,label,img}
let lastCard = null;

const SLOTS = [
  ['hair', '发型', ['hair', 'hairstyle']],
  ['wing', '斗篷', ['wing', 'cape']],
  ['body', '裤子', ['body', 'outfit', 'pants']],
  ['horn', '头饰', ['horn']],
  ['neck', '颈部', ['neck']],
  ['mask', '面具', ['mask', 'face']],
  ['hat', '发饰', ['hat']],
  ['prop', '背饰', ['prop', 'back']],
  ['feet', '鞋', ['feet', 'foot', 'shoes']],
];
const PREFIX_SLOT = { Hair: 'hair', Wing: 'wing', Body: 'body', Horn: 'horn', Neck: 'neck', Mask: 'mask', Hat: 'hat', Prop: 'prop', Feet: 'feet', Foot: 'feet' };

export function mount(cont) { container = cont; render(); loadOutfitIndex(); }
export function unmount() { if (container) container.innerHTML = ''; container = null; lastCard = null; }

async function loadOutfitIndex() {
  if (outfitIndex) return;
  try {
    const [data, manifest] = await Promise.all([
      fetch(new URL('../outfit-catalog/outfitdefs.json', import.meta.url).href).then(r => r.json()),
      fetch('assets/sky-icons/manifest.json', { cache: 'force-cache' }).then(r => r.json()).catch(() => []),
    ]);
    const local = new Set(manifest);
    outfitIndex = new Map();
    for (const s of data.slots || []) for (const it of s.items || []) {
      const f = (it.name || '') + '.png';
      const img = local.has(f) ? 'assets/sky-icons/' + encodeURIComponent(f)
        : (it.iconFile ? 'https://cdn.jsdelivr.net/gh/that-sky-project/that-sky-outfit-preview@98defc1f9378b752b83b9b1ae098f84d4926f266/icons/' + encodeURIComponent(it.iconFile) : '');
      outfitIndex.set((it.name || '').toLowerCase(), { slot: s.key, label: it.label || it.name, img });
    }
  } catch { outfitIndex = new Map(); }
}

function loadJsQR() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  if (!jsqrPromise) jsqrPromise = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
    s.onload = () => res(window.jsQR); s.onerror = rej;
    document.head.appendChild(s);
  });
  return jsqrPromise;
}

async function scanQr(file) {
  const bmp = await createImageBitmap(file);
  if ('BarcodeDetector' in window) {
    try {
      const codes = await new BarcodeDetector({ formats: ['qr_code'] }).detect(bmp);
      if (codes?.[0]?.rawValue) return codes[0].rawValue;
    } catch {}
  }
  const jsQR = await loadJsQR();
  const cv = document.createElement('canvas');
  cv.width = bmp.width; cv.height = bmp.height;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  const img = ctx.getImageData(0, 0, cv.width, cv.height);
  const code = jsQR(img.data, img.width, img.height);
  return code ? code.data : null;
}

/* 把 outfit 原始键值归到 9 槽：先按 CharSkyKid 前缀，再按键名 */
function slotItems(outfit) {
  const bySlot = {};
  for (const [k, v] of Object.entries(outfit || {})) {
    if (!v || /_None$/i.test(v)) continue;
    let slot = null;
    const m = String(v).match(/CharSkyKid_([A-Za-z]+)_/);
    if (m) slot = PREFIX_SLOT[m[1]];
    if (!slot) {
      const lk = k.toLowerCase();
      const hit = SLOTS.find(([, , keys]) => keys.includes(lk));
      if (hit) slot = hit[0];
    }
    if (slot && !bySlot[slot]) bySlot[slot] = v;
  }
  return SLOTS.map(([key, label]) => {
    const raw = bySlot[key] || '';
    const found = raw ? outfitIndex?.get(String(raw).toLowerCase()) : null;
    return { key, label, raw, img: found?.img || '', name: found?.label || raw };
  });
}

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
const fmt5 = n => (Math.round(n * 100000) / 100000).toFixed(5).replace(/0+$/, '').replace(/\.$/, '.0');
const fmt = n => (Math.round(n * 10000) / 10000).toFixed(4).replace(/0+$/, '').replace(/\.$/, '.0');

function renderCard(stats, outfit, nick, extra) {
  const items = slotItems(outfit);
  lastCard = { stats, items, nick, extra };
  const pct = Math.max(0, Math.min(100, ((stats.shortest - stats.current) / (stats.shortest - stats.tallest)) * 100));
  const now = new Date();
  const time = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  const el = container.querySelector('#ac-card');
  el.innerHTML = `
  <div class="ac-card">
    <div class="ac-left">
      <div class="ac-head"><div><div class="ac-title">光崽档案</div>
      <div class="ac-nick">@${esc(nick || '光崽')}</div><div class="ac-time">${time}</div></div>
      <div class="ac-sky">Sky</div></div>
      <div class="ac-main">
        <div class="ac-cur-label">当前身高</div>
        <div class="ac-cur">${fmt(stats.current)}</div>
        <div class="ac-bar-wrap"><span>MIN</span><div class="ac-bar"><i style="width:${pct}%"></i><b style="left:${pct}%"></b></div><span>MAX</span></div>
        <div class="ac-row"><span>体型 S 值</span><b>${fmt5(stats.scale)}</b></div>
        <div class="ac-row"><span>身高 H 值</span><b>${fmt5(stats.height)}</b></div>
        <div class="ac-row"><span>理论最高</span><b>${fmt5(stats.tallest)}</b></div>
        <div class="ac-row"><span>理论最矮</span><b>${fmt5(stats.shortest)}</b></div>
        ${extra ? extra.map(([k,v])=>`<div class="ac-row"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('') : ''}
      </div>
    </div>
    <div class="ac-grid">
      ${items.map(it => `<div class="ac-slot"><div class="ac-icon">${it.img ? `<img src="${esc(it.img)}" alt="" onerror="this.remove()">` : '<span class="ac-none">∅</span>'}</div><div class="ac-slot-label">${it.label}</div>${it.name ? `<div class="ac-slot-name" title="${esc(it.name)}">${esc(it.name)}</div>` : ''}</div>`).join('')}
    </div>
  </div>
  <button class="ac-btn" id="ac-export">导出档案卡 PNG</button>`;
  el.querySelector('#ac-export').onclick = exportPng;
}

async function exportPng() {
  if (!lastCard) return;
  const { stats, items, nick, extra } = lastCard;
  const W = 1280, H = 720, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#141a22'; ctx.fillRect(0, 0, W, H);
  const panel = (x, y, w, h) => { ctx.fillStyle = '#1e2733'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill(); };
  panel(32, 32, 420, 150); panel(32, 202, 420, 486); panel(472, 32, 776, 656);
  ctx.fillStyle = '#fff'; ctx.font = '700 40px sans-serif'; ctx.fillText('光崽档案', 60, 92);
  ctx.font = '28px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillText('@' + (nick || '光崽'), 60, 134);
  const _n = new Date(), _p = x => String(x).padStart(2, '0');
  ctx.font = '22px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.fillText(`${_n.getFullYear()}-${_p(_n.getMonth()+1)}-${_p(_n.getDate())} ${_p(_n.getHours())}:${_p(_n.getMinutes())}:${_p(_n.getSeconds())}`, 60, 168);
  ctx.fillStyle = '#2dd4bf'; ctx.font = '600 26px sans-serif'; ctx.fillText('当前身高', 60, 262);
  ctx.fillStyle = '#fff'; ctx.font = '700 84px sans-serif'; ctx.fillText(fmt(stats.current), 56, 352);
  const _pct = Math.max(0, Math.min(100, ((stats.shortest - stats.current) / (stats.shortest - stats.tallest)) * 100));
  ctx.font = '20px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.6)';
  ctx.fillText('MIN', 60, 392); ctx.textAlign = 'right'; ctx.fillText('MAX', 424, 392); ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.roundRect(116, 380, 248, 10, 5); ctx.fill();
  ctx.fillStyle = '#2dd4bf'; ctx.beginPath(); ctx.roundRect(116, 380, 248 * _pct / 100, 10, 5); ctx.fill();
  ctx.beginPath(); ctx.arc(116 + 248 * _pct / 100, 385, 9, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.font = '26px sans-serif';
  [['体型 S 值', stats.scale], ['身高 H 值', stats.height], ['理论最高', stats.tallest], ['理论最矮', stats.shortest]]
    .forEach(([k, v], i) => {
      ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.fillText(k, 60, 440 + i * 56);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(fmt5(v), 424, 440 + i * 56); ctx.textAlign = 'left';
    });
  if (extra) extra.slice(0,3).forEach(([k,v],i)=>{ ctx.fillStyle='rgba(255,255,255,.65)'; ctx.fillText(k,60,664+i*0); ctx.fillStyle='#fff'; ctx.textAlign='right'; ctx.fillText(String(v),424,664); ctx.textAlign='left'; });
  for (let i = 0; i < items.length; i++) {
    const it = items[i], x = 512 + (i % 3) * 248, y = 64 + Math.floor(i / 3) * 212;
    ctx.fillStyle = '#0b0f14'; ctx.beginPath(); ctx.roundRect(x, y, 160, 140, 24); ctx.fill();
    if (it.img) {
      try {
        const img = await new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = rej; im.src = it.img; });
        ctx.drawImage(img, x + 20, y + 10, 120, 120);
      } catch {}
    } else { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '48px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('∅', x + 80, y + 88); ctx.textAlign = 'left'; }
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = '26px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(it.label, x + 80, y + 178); ctx.textAlign = 'left';
  }
  const a = document.createElement('a');
  a.download = 'voidborn-archive-card.png';
  a.href = cv.toDataURL('image/png'); a.click();
}


/* 藏宝阁：链接取商品 ID，读 cbg-other-desc 描述 JSON（无 CORS 头，代理兜底） */
const CBG_DESC = 'https://cbg-other-desc.res.netease.com/sky/static/equipdesc/';
const CBG_PROXIES = [
  u => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
  u => 'https://corsproxy.io/?url=' + encodeURIComponent(u),
  u => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u),
];
async function fetchCbg(text) {
  const m = String(text || '').match(/\/equip\/\d+\/([0-9a-fA-F-]{8,})/);
  if (!m) return null;
  const target = CBG_DESC + m[1] + '.json';
  let lastErr = null;
  for (const url of [target, ...CBG_PROXIES.map(f => f(target))]) {
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      const ed = typeof json.equip_desc === 'string' ? JSON.parse(json.equip_desc) : json.equip_desc;
      const rc = ed.raw_content || ed;
      const eo = rc.equipped_outfit;
      if (!eo || typeof eo.scale !== 'number' || typeof eo.height !== 'number') throw new Error('商品描述里没有体型/身高');
      const extra = [];
      const grad = typeof rc.season_graduation_count === 'number' ? rc.season_graduation_count
        : Array.isArray(rc.season_graduation) ? rc.season_graduation.length : null;
      if (grad != null) extra.push(['毕业季', grad + ' 季']);
      if (typeof rc.is_wingless === 'boolean') extra.push(['无翼', rc.is_wingless ? '是' : '否']);
      if (typeof rc.prestige === 'number') extra.push(['光翼（prestige）', rc.prestige]);
      if (typeof rc.candles === 'number') extra.push(['蜡烛', rc.candles]);
      if (typeof rc.heart === 'number') extra.push(['爱心', rc.heart]);
      return { scale: eo.scale, height: eo.height, extra };
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('藏宝阁读取失败');
}

function render() {
  if (!container) return;
  const src = new URL('../../height/index.html', import.meta.url).href;
  container.innerHTML = `
  <style>
    .ac-wrap{max-width:1180px;margin:0 auto;padding:8px 4px 0}
    .ac-panel{border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:14px;margin-bottom:12px}
    .ac-panel h3{margin:0 0 6px;font-size:17px}
    .ac-guide{font-size:13px;line-height:1.7;opacity:.8;margin:0 0 10px}
    .ac-rowin{display:flex;gap:8px;flex-wrap:wrap}
    .ac-input{flex:1;min-width:220px;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.2);color:inherit}
    .ac-nickin{width:130px;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.2);color:inherit}
    .ac-btn{padding:10px 18px;border-radius:10px;border:0;background:#0d9488;color:#fff;font-weight:600;cursor:pointer;margin-top:10px}
    .ac-status{font-size:13px;opacity:.75;margin-top:8px;min-height:18px}
    .ac-card{display:flex;gap:14px;background:#141a22;color:#fff;border-radius:16px;padding:14px;margin-top:12px}
    .ac-left{width:34%;display:flex;flex-direction:column;gap:12px}
    .ac-head,.ac-main{background:#1e2733;border-radius:14px;padding:14px}
    .ac-head{display:flex;justify-content:space-between;align-items:flex-start}
    .ac-title{font-size:22px;font-weight:700}.ac-nick{opacity:.85;margin-top:4px}.ac-time{opacity:.55;font-size:12px;margin-top:4px}
    .ac-sky{font-size:30px;font-style:italic;font-weight:700;opacity:.9}
    .ac-cur-label{color:#2dd4bf;font-weight:600}.ac-cur{font-size:52px;font-weight:700;line-height:1.15}
    .ac-bar-wrap{display:flex;align-items:center;gap:8px;font-size:11px;opacity:.9;margin:6px 0 12px}
    .ac-bar{flex:1;height:6px;border-radius:99px;background:rgba(255,255,255,.18);position:relative}
    .ac-bar i{position:absolute;left:0;top:0;bottom:0;background:#2dd4bf;border-radius:99px}
    .ac-bar b{position:absolute;top:50%;width:14px;height:14px;border-radius:50%;background:#fff;transform:translate(-50%,-50%)}
    .ac-row{display:flex;justify-content:space-between;padding:5px 0;font-size:14px}
    .ac-row span{opacity:.7}
    .ac-grid{flex:1;background:#1e2733;border-radius:14px;padding:14px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;align-content:start}
    .ac-slot{text-align:center;min-width:0}
    .ac-icon{background:#0b0f14;border-radius:16px;aspect-ratio:1.15;display:grid;place-items:center;overflow:hidden}
    .ac-icon img{width:78%;height:88%;object-fit:contain}
    .ac-none{font-size:30px;opacity:.5}
    .ac-slot-label{font-size:13px;opacity:.85;margin-top:6px}
    .ac-slot-name{font-size:11px;opacity:.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ht-embed{width:100%;height:calc(100vh - 150px);min-height:620px;border:0;border-radius:14px;background:#1A201C;display:block}
    @media(max-width:640px){.ac-card{flex-direction:column}.ac-left{width:auto}.ac-cur{font-size:44px}.ht-embed{height:calc(100vh - 96px);min-height:560px;border-radius:0}}
  </style>
  <div class="ac-wrap">
    <section class="ac-panel">
      <h3>光崽档案卡</h3>
      <p class="ac-guide">国服：没有外观二维码。粘贴网易藏宝阁商品链接（sky.cbg.163.com 的 equip 链接）直读体型/身高/毕业季/无翼；藏宝阁数据接口不带跨域头，会依次尝试直连与公开代理读取商品描述（代理能看到商品 ID，介意勿用）。<br>
      国际服：Settings → Account → Outfit QR Code，截图上传或粘贴 sky.thatg.co/o= 链接，本地解析、不耗好友码。</p>
      <div class="ac-rowin">
        <input class="ac-input" id="ac-link" placeholder="粘贴藏宝阁链接（国服）/ o= 链接（国际服）">
        <input class="ac-nickin" id="ac-nick" placeholder="昵称（可选）">
        <label class="ac-btn" style="margin-top:0">上传二维码截图<input type="file" id="ac-file" accept="image/*" hidden></label>
        <button class="ac-btn" id="ac-go" style="margin-top:0">生成档案卡</button>
      </div>
      <div class="ac-status" id="ac-status"></div>
      <div id="ac-card"></div>
    </section>
    <iframe class="ht-embed" src="${src}" title="光遇身高仪" loading="eager" allow="clipboard-read; clipboard-write; fullscreen"></iframe>
  </div>`;
  const status = t => { container.querySelector('#ac-status').textContent = t; };
  const go = async (text) => {
    await loadOutfitIndex();
    if (/cbg\.163\.com|\/equip\/\d+\//.test(text || '')) {
      status('读取藏宝阁商品描述中…');
      try {
        const c = await fetchCbg(text);
        if (!c) { status('没解析出商品 ID，确认是藏宝阁 equip 链接。'); return; }
        const stats = calculateStats(c.height, c.scale);
        if (stats.error) { status('数值超出范围。'); return; }
        status('藏宝阁装扮是数字 ID，暂不映射图标，9 槽留空。');
        renderCard(stats, {}, container.querySelector('#ac-nick').value.trim() || '藏宝阁光崽', c.extra);
      } catch (e) { status('藏宝阁读取失败（直连与代理都不通）：' + (e.message || e)); }
      return;
    }
    const d = decodeOutfitCode(text);
    if (d.error) { status('解析失败：国际服请确认是 o= 链接/截图；国服请粘贴藏宝阁链接。'); return; }
    const stats = calculateStats(d.height, d.scale);
    if (stats.error) { status('数值超出范围，换一张码试试。'); return; }
    status('');
    renderCard(stats, d.outfit, container.querySelector('#ac-nick').value.trim());
  };
  container.querySelector('#ac-go').onclick = () => go(container.querySelector('#ac-link').value);
  container.querySelector('#ac-file').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    status('识别二维码中…');
    try {
      const text = await scanQr(f);
      if (!text) { status('没识别到二维码，换清晰截图或粘贴链接。'); return; }
      container.querySelector('#ac-link').value = text;
      go(text);
    } catch { status('识别失败，粘贴链接试试。'); }
  };
}
