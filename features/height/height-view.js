/* ================================================================
   height-view.js — 身高查询工具（v2）
   输入方式：
   1) 上传 Outfit QR 图片（游戏 设置 → 账号信息 → Outfit QR Code 截图）
   2) 粘贴穿搭分享码 / 链接（原有方式，保留）
   3) 手动滑杆试算（没有码也能玩）
   全部解析在浏览器本地完成，不上传任何数据。
   QR 识别优先用系统 BarcodeDetector，不支持时回退 jsQR（CDN）。
   ================================================================ */
import { decodeOutfitCode, calculateStats, heightLabel } from './height-data.js';

/* 示例码：LZ4 压缩的真实格式，内容为 height 0.42 / scale 0.135 的样例数据 */
const SAMPLE_CODE = 'https://sky.thatg.co/o=8Sd7ImJvZHkiOnsiaGVpZ2h0IjowLjQyLCJzY2FsZSI6MC4xMzUsIm91dGZpdCI6eyJjYXBlIjoHANFfMDAxIiwibWFzayI6BwDxA18wMDIiLCJoYWlyc3R5bGUiOgwAVl8wMDMiRQADTgDwD18wMDQifX0sInZlciI6MSwic2FtcGxlIjp0cnVlfQ';

let container = null;
let jsqrPromise = null;

export function mount(cont) {
  container = cont;
  render();
}
export function unmount() { container = null; }

function loadJsQR() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  if (!jsqrPromise) {
    jsqrPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
      s.onload = () => resolve(window.jsQR);
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  return jsqrPromise;
}

async function scanQrImage(file) {
  const bmp = await createImageBitmap(file);
  if ('BarcodeDetector' in window) {
    try {
      const det = new BarcodeDetector({ formats: ['qr_code'] });
      const codes = await det.detect(bmp);
      if (codes && codes.length && codes[0].rawValue) return codes[0].rawValue;
    } catch (e) { /* 落到 jsQR */ }
  }
  const jsQR = await loadJsQR();
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width; canvas.height = bmp.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const code = jsQR(img.data, img.width, img.height);
  return code ? code.data : null;
}

function render() {
  if (!container) return;
  container.innerHTML = `
    <style>
      .ht-wrap { max-width: 560px; margin: 0 auto; padding: 20px; }
      .ht-title { font-size: 22px; font-weight: 700; margin: 0 0 6px; }
      .ht-sub { font-size: 13px; opacity: .6; margin: 0 0 20px; line-height: 1.6; }
      .ht-drop {
        border: 1.5px dashed rgba(255,255,255,.25); border-radius: 12px;
        padding: 22px 16px; text-align: center; cursor: pointer; font-size: 14px;
        line-height: 1.7; transition: border-color .15s, background .15s;
      }
      .ht-drop.over { border-color: #7c9eff; background: rgba(124,158,255,.08); }
      .ht-drop small { opacity: .55; font-size: 12px; }
      .ht-or { text-align: center; font-size: 12px; opacity: .45; margin: 14px 0 10px; }
      .ht-input {
        width: 100%; min-height: 76px; padding: 12px; border-radius: 10px;
        border: 1px solid rgba(255,255,255,.15); background: rgba(0,0,0,.2);
        color: inherit; font-size: 14px; resize: vertical; box-sizing: border-box;
      }
      .ht-btnrow { display: flex; gap: 10px; margin-top: 10px; flex-wrap: wrap; }
      .ht-btn {
        padding: 10px 24px; border-radius: 10px; border: none;
        background: #7c9eff; color: #fff; font-size: 15px; font-weight: 600; cursor: pointer;
      }
      .ht-btn.ghost { background: rgba(255,255,255,.1); color: inherit; font-weight: 500; }
      .ht-manual { margin-top: 22px; padding: 16px; border-radius: 12px; background: rgba(255,255,255,.04); }
      .ht-manual h3 { margin: 0 0 4px; font-size: 15px; }
      .ht-manual p { margin: 0 0 12px; font-size: 12px; opacity: .55; line-height: 1.6; }
      .ht-slider { display: flex; align-items: center; gap: 10px; margin: 8px 0; font-size: 13px; }
      .ht-slider label { width: 92px; flex: none; opacity: .8; }
      .ht-slider input[type=range] { flex: 1; }
      .ht-slider output { width: 52px; text-align: right; font-variant-numeric: tabular-nums; }
      .ht-result { margin-top: 20px; padding: 20px; border-radius: 14px; background: rgba(255,255,255,.06); display: none; }
      .ht-result.show { display: block; }
      .ht-big { font-size: 48px; font-weight: 800; text-align: center; margin: 10px 0; }
      .ht-label { text-align: center; font-size: 16px; opacity: .8; margin-bottom: 16px; }
      .ht-ruler { position: relative; height: 10px; border-radius: 5px; margin: 26px 4px 8px;
        background: linear-gradient(90deg, #7c9eff, #9fd8a8, #ffd97c); }
      .ht-marker { position: absolute; top: -7px; width: 24px; height: 24px; margin-left: -12px;
        border-radius: 50%; background: #fff; border: 3px solid #3333; box-shadow: 0 1px 6px rgba(0,0,0,.4); }
      .ht-ruler-ends { display: flex; justify-content: space-between; font-size: 12px; opacity: .6; margin-bottom: 10px; }
      .ht-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 14px; border-top: 1px solid rgba(255,255,255,.08); }
      .ht-error { color: #ff7c7c; margin-top: 12px; font-size: 14px; }
      .ht-note { margin-top: 14px; font-size: 12px; opacity: .5; line-height: 1.6; }
    </style>
    <div class="ht-wrap">
      <h1 class="ht-title">身高查询</h1>
      <p class="ht-sub">上传游戏里的 Outfit QR 截图（设置 → 账号信息 → Outfit QR Code），或粘贴穿搭分享码，解析你的精确身高。所有解析在本地完成，不上传任何数据。</p>

      <div class="ht-drop" id="htDrop">
        📷 点击上传 Outfit QR 图片，或把图片拖到这里<br>
        <small>QR 很密集，请传截图原图；翻拍屏幕容易识别失败</small>
      </div>
      <input type="file" id="htFile" accept="image/*" style="display:none">

      <div class="ht-or">— 或者 —</div>
      <textarea class="ht-input" id="htInput" placeholder="粘贴分享码，例如：https://sky.thatg.co/o=..."></textarea>
      <div class="ht-btnrow">
        <button class="ht-btn" id="htBtn">解析身高</button>
        <button class="ht-btn ghost" id="htSample">看示例</button>
      </div>
      <div class="ht-error" id="htError" style="display:none"></div>

      <div class="ht-result" id="htResult">
        <div class="ht-big" id="htBig">--</div>
        <div class="ht-label" id="htLabel"></div>
        <div class="ht-ruler"><div class="ht-marker" id="htMarker"></div></div>
        <div class="ht-ruler-ends"><span>最高端 <b id="htEndT"></b></span><span>最矮端 <b id="htEndS"></b></span></div>
        <div class="ht-row"><span>原始 height</span><span id="htRawH"></span></div>
        <div class="ht-row"><span>原始 scale</span><span id="htRawS"></span></div>
        <div class="ht-row"><span>当前身高</span><span id="htCur"></span></div>
        <div class="ht-row"><span>最矮 (height -2.0)</span><span id="htMin"></span></div>
        <div class="ht-row"><span>最高 (height +2.0)</span><span id="htMax"></span></div>
      </div>

      <div class="ht-manual">
        <h3>手动试算</h3>
        <p>没有码也能拖着玩：height 是重塑药水定的身高参数（-2 ~ +2），scale 是账号体型。数值越小个子越高。</p>
        <div class="ht-slider"><label>height 参数</label><input type="range" id="htMH" min="-2" max="2" step="0.01" value="0"><output id="htMHO">0.00</output></div>
        <div class="ht-slider"><label>scale 体型</label><input type="range" id="htMS" min="0" max="1" step="0.001" value="0.1"><output id="htMSO">0.100</output></div>
      </div>

      <p class="ht-note">数值口径：身高值 = 7.6 − 8.3×scale − 3×height；「最高/最矮」是同一账号喝重塑药水能达到的两端。戴矮人面具或临时身高魔法时请先卸下再生成 QR。</p>
    </div>
  `;

  const $ = (sel) => container.querySelector(sel);
  const errEl = $('#htError');
  const resEl = $('#htResult');

  function showError(msg) {
    errEl.textContent = msg;
    errEl.style.display = 'block';
    resEl.classList.remove('show');
  }
  function hideError() { errEl.style.display = 'none'; }

  function showResult(r) {
    hideError();
    $('#htBig').textContent = r.current.toFixed(2);
    $('#htLabel').textContent = heightLabel(r.current);
    $('#htRawH').textContent = r.height;
    $('#htRawS').textContent = r.scale;
    $('#htCur').textContent = r.current.toFixed(2);
    $('#htMin').textContent = r.shortest.toFixed(2);
    $('#htMax').textContent = r.tallest.toFixed(2);
    $('#htEndT').textContent = r.tallest.toFixed(2);
    $('#htEndS').textContent = r.shortest.toFixed(2);
    const span = r.shortest - r.tallest;
    const pct = span > 0 ? ((r.current - r.tallest) / span) * 100 : 50;
    $('#htMarker').style.left = Math.min(100, Math.max(0, pct)) + '%';
    resEl.classList.add('show');
    resEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function runDecode(text) {
    const d = decodeOutfitCode(text);
    if (d.error) {
      const msgs = { empty: '没有读到内容', no_height: '解开了，但里面没找到身高数据，请确认是 Outfit QR / 穿搭分享码', decode_failed: '解析失败，请确认内容完整无误' };
      showError(msgs[d.error] || '解析失败');
      return;
    }
    const r = calculateStats(d.height, d.scale);
    if (r.error) { showError('身高超出正常范围（可能戴着矮人面具或临时身高魔法），卸下后再试'); return; }
    showResult(r);
  }

  // 粘贴解析
  $('#htBtn').addEventListener('click', () => {
    const raw = $('#htInput').value;
    if (!raw.trim()) { showError('请先粘贴分享码，或上传 QR 图片'); return; }
    runDecode(raw);
  });
  $('#htSample').addEventListener('click', () => {
    $('#htInput').value = SAMPLE_CODE;
    runDecode(SAMPLE_CODE);
  });

  // QR 上传
  const drop = $('#htDrop');
  const fileInput = $('#htFile');
  drop.addEventListener('click', () => fileInput.click());
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault(); drop.classList.remove('over');
    const f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) handleFile(f);
  });
  fileInput.addEventListener('change', () => {
    if (fileInput.files && fileInput.files[0]) handleFile(fileInput.files[0]);
    fileInput.value = '';
  });
  async function handleFile(file) {
    hideError();
    try {
      const text = await scanQrImage(file);
      if (!text) { showError('没识别出 QR，请传截图原图（不要翻拍、不要压缩）'); return; }
      runDecode(text);
    } catch (e) {
      showError('图片读取失败，换一张试试');
    }
  }

  // 手动试算
  const mh = $('#htMH'), ms = $('#htMS');
  function manual() {
    $('#htMHO').textContent = Number(mh.value).toFixed(2);
    $('#htMSO').textContent = Number(ms.value).toFixed(3);
    const r = calculateStats(Number(mh.value), Number(ms.value));
    if (!r.error) showResult(r);
  }
  mh.addEventListener('input', manual);
  ms.addEventListener('input', manual);
}