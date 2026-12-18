/* ================================================================
   height-data.js — 身高解析与计算（v2）
   在原版（分享码粘贴 + 正则抓取）基础上重写解码层：
   - 正式管线：o= 载荷 → base64url 解码 → LZ4 block 解压 → JSON
     （Outfit QR / 分享码的真实格式，与社区公开格式文档一致）
   - 兼容两种 JSON 版本：v1 全名键（height/scale）、
     v2 短键（h/s，且 h 键与发型键重名，取最后一个数值型 h）
   - 载荷未压缩时自动回退为明文 JSON 解析
   公式沿用站内既有口径（源自 KoRifCan/sky-cotl-height-tool）：
     currentHeight = 7.6 - 8.3*scale - 3*height
   全部计算在本地完成，不上传任何数据。
   ================================================================ */

const MAX_OUT = 1 << 20; // 1MB 上限，防止坏数据把内存吃满

/* ---------------- LZ4 block 解压 ----------------
   按 LZ4 Block format 规范实现（lz4.dev/lz4_Block_format.md）。
   输入 / 输出均为 Uint8Array。失败抛错。 */
export function lz4DecompressBlock(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const token = src[i++];
    // 字面量
    let litLen = token >>> 4;
    if (litLen === 15) {
      let b;
      do { b = src[i++]; litLen += b; } while (b === 255);
    }
    for (let k = 0; k < litLen; k++) out.push(src[i++]);
    if (i >= src.length) break; // 最后一段只有字面量
    // 匹配
    const offset = src[i] | (src[i + 1] << 8);
    i += 2;
    if (offset === 0) throw new Error('lz4: zero offset');
    let matchLen = token & 0x0f;
    if (matchLen === 15) {
      let b;
      do { b = src[i++]; matchLen += b; } while (b === 255);
    }
    matchLen += 4;
    let ref = out.length - offset;
    if (ref < 0) throw new Error('lz4: offset out of range');
    for (let k = 0; k < matchLen; k++) out.push(out[ref++]);
    if (out.length > MAX_OUT) throw new Error('lz4: output too large');
  }
  return Uint8Array.from(out);
}

/* ---------------- 载荷提取 ----------------
   接受：完整 URL（https://sky.thatg.co/o=...）、?o= 片段、
   纯 base64url 文本。返回 base64url 字符串或 null。 */
export function extractPayload(input) {
  if (!input) return null;
  let s = String(input).trim();
  // 取最后一个 o=，避免 photo= 之类先命中
  const oIdx = s.lastIndexOf('o=');
  if (oIdx !== -1) s = s.substring(oIdx + 2);
  s = s.split(/[\s&#"']/)[0];
  s = s.replace(/[^A-Za-z0-9\-_]/g, '');
  return s.length >= 8 ? s : null;
}

function base64UrlToBytes(b64) {
  let s = b64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = s.length % 4;
  if (pad) s += '='.repeat(4 - pad);
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/* ---------------- 从 JSON 文本提取 height / scale ---------------- */
function findInObject(obj, key) {
  if (!obj || typeof obj !== 'object') return undefined;
  if (typeof obj[key] === 'number') return obj[key];
  for (const k of Object.keys(obj)) {
    const v = findInObject(obj[k], key);
    if (v !== undefined) return v;
  }
  return undefined;
}

function plausibleHeight(v) { return typeof v === 'number' && v >= -2.5 && v <= 2.5; }
function plausibleScale(v) { return typeof v === 'number' && v >= -0.5 && v <= 2; }

/* 收集装扮：递归找 outfit 对象及所有字符串值（CharSkyKid_* 或槽位键值），供档案卡归槽 */
export function collectOutfit(obj) {
  const out = {};
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string' && v) out[k] = v;
      else walk(v);
    }
  };
  walk(obj && obj.body ? obj.body : obj);
  return out;
}

function outfitFromText(text) {
  const out = {};
  for (const m of text.matchAll(/"([A-Za-z_][\w]*)"\s*:\s*"([^"]+)"/g)) out[m[1]] = m[2];
  return out;
}

function extractFromText(text) {
  // 1) 正规 JSON 解析
  try {
    const obj = JSON.parse(text);
    const body = (obj && typeof obj === 'object' && obj.body && typeof obj.body === 'object') ? obj.body : obj;
    let height = findInObject(body, 'height');
    let scale = findInObject(body, 'scale');
    if (height === undefined) height = findInObject(obj, 'height');
    if (scale === undefined) scale = findInObject(obj, 'scale');
    if (plausibleHeight(height) && plausibleScale(scale)) return { height, scale, outfit: collectOutfit(obj) };
    // v2 短键：JSON.parse 对重复键保留最后一个，h 若为数值即身高
    let h = findInObject(body, 'h');
    let s = findInObject(body, 's');
    if (h === undefined) h = findInObject(obj, 'h');
    if (s === undefined) s = findInObject(obj, 's');
    if (plausibleHeight(h) && plausibleScale(s)) return { height: h, scale: s, outfit: collectOutfit(obj) };
  } catch (e) { /* v2 的重复键等情形走文本扫描 */ }

  // 2) 文本扫描（处理重复键 JSON 等非标准情形）：
  //    height 取最后一个数值型 "h"，scale 取其后最近的数值型 "s"
  const numRe = (key) => new RegExp('"' + key + '"\\s*:\\s*(-?\\d+\\.?\\d*(?:[eE][-+]?\\d+)?)', 'g');
  const hs = [...text.matchAll(numRe('h'))].map(m => ({ v: parseFloat(m[1]), i: m.index })).filter(x => plausibleHeight(x.v));
  const ss = [...text.matchAll(numRe('s'))].map(m => ({ v: parseFloat(m[1]), i: m.index })).filter(x => plausibleScale(x.v));
  // v1 全名键的文本兜底
  const hFull = [...text.matchAll(numRe('height'))].map(m => parseFloat(m[1])).filter(plausibleHeight);
  const sFull = [...text.matchAll(numRe('scale'))].map(m => parseFloat(m[1])).filter(plausibleScale);
  if (hFull.length && sFull.length) return { height: hFull[0], scale: sFull[0], outfit: outfitFromText(text) };
  if (hs.length && ss.length) {
    const h = hs[hs.length - 1];
    const after = ss.filter(x => x.i > h.i);
    const s = (after.length ? after[0] : ss[ss.length - 1]).v;
    return { height: h.v, scale: s, outfit: outfitFromText(text) };
  }
  return null;
}

/* ---------------- 主解码入口 ----------------
   输入分享码文本 / QR 内容文本，返回 {height, scale} 或 {error}。 */
export function decodeOutfitCode(input) {
  const payload = extractPayload(input);
  if (!payload) return { error: 'empty' };
  let bytes;
  try { bytes = base64UrlToBytes(payload); }
  catch (e) { return { error: 'decode_failed' }; }

  const decoder = new TextDecoder('utf-8');
  // 先试明文 JSON（部分旧分享码未压缩）
  let text = '';
  try { text = decoder.decode(bytes); } catch (e) { /* ignore */ }
  if (text.trim().startsWith('{')) {
    const r = extractFromText(text);
    if (r) return r;
  }
  // 正式管线：LZ4 block 解压
  try {
    const raw = lz4DecompressBlock(bytes);
    const jsonText = decoder.decode(raw);
    // 解出来必须是 JSON 文本，否则当坏数据，避免从乱码里抓到假数字
    if (!jsonText.trim().startsWith('{')) return { error: 'decode_failed' };
    const r = extractFromText(jsonText);
    if (r) return r;
    return { error: 'no_height' };
  } catch (e) {
    // 解压失败时再对明文做一次提取兜底
    if (text) {
      const r = extractFromText(text);
      if (r) return r;
    }
    return { error: 'decode_failed' };
  }
}

/* ---------------- 计算（沿用站内既有口径，勿改） ---------------- */
export function calculateStats(height, scale) {
  const currentHeight = 7.6 - (8.3 * scale) - (3 * height);
  if (currentHeight < -1 || currentHeight > 15) return { error: 'out_of_bounds' };
  const shortest = 7.6 - (8.3 * scale) - (3 * -2.0);
  const tallest = 7.6 - (8.3 * scale) - (3 * 2.0);
  return { current: currentHeight, tallest, shortest, scale, height };
}

/* 兼容旧接口：旧 view 及外部引用保持可用 */
export function decodeAndCalculate(rawData) {
  const d = decodeOutfitCode(rawData);
  if (d.error) return { error: d.error };
  return calculateStats(d.height, d.scale);
}

export function heightLabel(h) {
  if (h <= -0.5) return '超矮 (0 号)';
  if (h <= 0.5) return '矮 (1 号)';
  if (h <= 1.5) return '偏矮 (2 号)';
  if (h <= 2.5) return '中矮 (3 号)';
  if (h <= 3.5) return '中等 (4 号)';
  if (h <= 4.5) return '中高 (5 号)';
  if (h <= 5.5) return '偏高 (6 号)';
  if (h <= 6.5) return '高 (7 号)';
  if (h <= 7.5) return '很高 (8 号)';
  if (h <= 8.5) return '超高 (9 号)';
  if (h <= 9.5) return '巨人 (10 号)';
  return '最高 (11号+)';
}