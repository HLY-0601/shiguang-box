/* ================================================================
   远程曲库搜索（Sky1984-Sheets-Collection 按需导入）
   上游 Ai-Vonie/Sky1984-Sheets-Collection（许可证 Other）共 16,090 首
   txt、无现成索引。本模块不把曲库塞进Voidborn：打开面板时拉一次 GitHub
   git trees 目录做本地缓存索引，按歌名搜索，选中后才按需拉该首 txt
   解析导入现有乐谱格式。预置 30 首（data/preset-songs.js）保留精选，
   与本模块无关、不会被覆盖。

   限流与缓存：GitHub 未登录 API 限 60 次/小时/IP，目录树请求只在
   缓存过期（7 天）时发一次；请求失败（403 限流等）时回退到过期缓存，
   没有缓存才报错。单曲 txt 走 raw.githubusercontent.com，不占 API 额度。
   索引只存路径字符串（约 1MB），localStorage 写不下时静默降级为
   仅内存缓存（本次打开可用，下次重拉）。
   ================================================================ */
import { pickLang, escapeHtml } from '../../../js/i18n.js';

export const REMOTE_REPO = 'Ai-Vonie/Sky1984-Sheets-Collection';
export const TREE_URL = `https://api.github.com/repos/${REMOTE_REPO}/git/trees/master?recursive=1`;
export const RAW_BASE = `https://raw.githubusercontent.com/${REMOTE_REPO}/master/`;
export const INDEX_CACHE_KEY = 'taiScoreRemoteIndex_v1';
export const INDEX_TTL_MS = 7 * 24 * 3600 * 1000;
export const MAX_RESULTS = 50;

/* 目录树 JSON → 索引条目 [{ path, name, size }]。
   只收 Songs/ 与 Multi-Sheet Songs/ 下的 .txt（其余如 .vscode 字典不是乐谱）。 */
export function parseTreeIndex(treeJson) {
  const tree = treeJson && Array.isArray(treeJson.tree) ? treeJson.tree : [];
  const out = [];
  for (const node of tree) {
    if (!node || node.type !== 'blob' || typeof node.path !== 'string') continue;
    if (!/^(Songs|Multi-Sheet Songs)\//.test(node.path)) continue;
    if (!node.path.toLowerCase().endsWith('.txt')) continue;
    const base = node.path.split('/').pop();
    out.push({ path: node.path, name: base.replace(/\.txt$/i, ''), size: node.size || 0 });
  }
  return out;
}

/* 按歌名搜索：大小写不敏感子串匹配，前缀命中排前面，其次短名优先。 */
export function searchIndex(index, query, limit = MAX_RESULTS) {
  const q = String(query || '').trim().toLowerCase();
  if (!q || !Array.isArray(index)) return [];
  const hits = [];
  for (const entry of index) {
    const name = entry.name.toLowerCase();
    const at = name.indexOf(q);
    if (at === -1) continue;
    hits.push({ entry, rank: at === 0 ? 0 : 1 });
  }
  hits.sort((a, b) => a.rank - b.rank || a.entry.name.length - b.entry.name.length
    || a.entry.name.localeCompare(b.entry.name));
  return hits.slice(0, limit).map(h => h.entry);
}

/* 索引缓存的序列化：只存路径（换行分隔）+ 时间戳，name/size 读回时还原
   （size 不存，展示时可缺省）。 */
export function serializeIndex(index, now = Date.now()) {
  return JSON.stringify({ at: now, paths: index.map(e => e.path).join('\n') });
}
export function deserializeIndex(raw) {
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data.paths !== 'string' || !Number.isFinite(data.at)) return null;
    const index = data.paths.split('\n').filter(Boolean).map(path => ({
      path, name: path.split('/').pop().replace(/\.txt$/i, ''), size: 0,
    }));
    return { at: data.at, index };
  } catch (_) { return null; }
}
export function isIndexFresh(cached, now = Date.now(), ttl = INDEX_TTL_MS) {
  return !!(cached && now - cached.at < ttl && cached.index.length);
}

/* 拉取索引：缓存新鲜直接用；过期或无缓存才请求目录树；
   请求失败回退过期缓存（stale=true），无缓存才抛错。
   fetchFn/storage 可注入，便于 node 自测。 */
export async function loadRemoteIndex({ fetchFn = fetch, storage = safeStorage(), now = Date.now() } = {}) {
  let cached = null;
  try { cached = deserializeIndex(storage && storage.getItem(INDEX_CACHE_KEY)); } catch (_) { /* 忽略 */ }
  if (isIndexFresh(cached, now)) return { index: cached.index, stale: false, fromCache: true };
  try {
    const res = await fetchFn(TREE_URL, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error('tree fetch failed: ' + res.status);
    const index = parseTreeIndex(await res.json());
    if (!index.length) throw new Error('empty index');
    try { storage && storage.setItem(INDEX_CACHE_KEY, serializeIndex(index, now)); } catch (_) { /* 写不下就仅内存 */ }
    return { index, stale: false, fromCache: false };
  } catch (e) {
    if (cached && cached.index.length) return { index: cached.index, stale: true, fromCache: true };
    throw e;
  }
}
function safeStorage() {
  try { return localStorage; } catch (_) { return null; }
}

export function rawSongUrl(path) {
  return RAW_BASE + path.split('/').map(encodeURIComponent).join('/');
}

/* 单曲 txt → 现有乐谱对象数组。
   上游多为 Sky Studio recorded 格式（type:'recorded' + songNotes），
   现有 pickImportableSongs 会把它当 Specy 格式读出空谱；这里先把
   带 songNotes 的条目去掉 type，让它走旧 Sky Studio 解析路径。
   解析后校验至少有一帧有音，否则抛错（不导入空谱）。 */
export function parseRemoteSongText(text, pickImportableSongs) {
  const parsed = JSON.parse(text);
  const list = Array.isArray(parsed) ? parsed : [parsed];
  const normalized = list.map(item => {
    if (item && Array.isArray(item.songNotes) && item.songNotes.length) {
      const copy = { ...item };
      delete copy.type;
      return copy;
    }
    return item;
  });
  const { songs } = pickImportableSongs(normalized);
  const valid = songs.filter(s => s.frames && s.frames.some(f => f.length));
  if (!valid.length) throw new Error('no notes');
  return valid;
}

export async function fetchRemoteSong(entry, pickImportableSongs, fetchFn = fetch) {
  const res = await fetchFn(rawSongUrl(entry.path));
  if (!res.ok) throw new Error('song fetch failed: ' + res.status);
  return parseRemoteSongText(await res.text(), pickImportableSongs);
}

/* ── 面板 UI（挂在曲库导入区下方，默认收起） ── */
let remoteIndex = null;
let remoteStale = false;

export function remoteLibraryPanelHtml() {
  const title = pickLang('Remote sheet library', 'オンライン楽譜ライブラリ');
  const desc = pickLang(
    'Search 16,090 sheets from Sky1984-Sheets-Collection and import on demand',
    'Sky1984-Sheets-Collection の16,090曲から検索して取り込む');
  return `
          <div class="lib-import" role="group" aria-labelledby="remoteLibLabel">
            <div class="lib-import-label" id="remoteLibLabel">${escapeHtml(title)}</div>
            <button type="button" class="lib-import-btn" data-act="toggle-remote-library">
              <svg class="inline-icon" width="18" height="18"><use href="#i-sheet-music"/></svg>
              <span class="lib-import-name">${escapeHtml(title)}</span>
              <span class="lib-import-desc">${escapeHtml(desc)}</span>
            </button>
            <div id="remoteLibraryPanel" hidden>
              <input type="search" class="lib-search" id="remoteLibrarySearch"
                placeholder="${escapeHtml(pickLang('Search by song name…', '曲名で検索…'))}"
                aria-label="${escapeHtml(pickLang('Search remote sheets', 'オンライン楽譜を検索'))}">
              <div class="status-msg" id="remoteLibraryStatus"></div>
              <div id="remoteLibraryResults"></div>
              <div class="lib-import-desc">${escapeHtml(pickLang(
                'Source: Ai-Vonie/Sky1984-Sheets-Collection (license: Other). Sheets are fetched on demand, not bundled.',
                '出典: Ai-Vonie/Sky1984-Sheets-Collection（ライセンス: Other）。楽譜はその場で取得し、同梱していません。'))}</div>
            </div>
          </div>`;
}

function setStatus(text, isErr) {
  const el = document.getElementById('remoteLibraryStatus');
  if (!el) return;
  el.className = 'status-msg' + (isErr ? ' err' : '');
  el.textContent = text;
}

export async function toggleRemoteLibrary() {
  const panel = document.getElementById('remoteLibraryPanel');
  if (!panel) return;
  panel.hidden = !panel.hidden;
  if (panel.hidden || remoteIndex) return;
  setStatus(pickLang('Loading sheet index…', '楽譜一覧を読み込み中…'));
  try {
    const { index, stale } = await loadRemoteIndex();
    remoteIndex = index;
    remoteStale = stale;
    setStatus(pickLang(
      `${index.length.toLocaleString()} sheets ready${stale ? ' (cached index; refresh failed, likely rate-limited)' : ''}. Type a song name.`,
      `${index.length.toLocaleString()}曲を検索できます${stale ? '（キャッシュ使用中。更新に失敗しました）' : ''}。曲名を入力してください。`));
    const input = document.getElementById('remoteLibrarySearch');
    if (input) input.focus();
  } catch (_) {
    setStatus(pickLang(
      'Could not load the sheet index (GitHub rate limit?). Please try again later.',
      '楽譜一覧を取得できませんでした（GitHubの制限の可能性）。時間をおいて試してください。'), true);
  }
}

export function onRemoteSearchInput(query) {
  const box = document.getElementById('remoteLibraryResults');
  if (!box) return;
  if (!remoteIndex) { box.innerHTML = ''; return; }
  const hits = searchIndex(remoteIndex, query);
  if (!String(query || '').trim()) { box.innerHTML = ''; return; }
  if (!hits.length) {
    box.innerHTML = `<div class="lib-import-desc">${escapeHtml(pickLang('No matches.', '見つかりませんでした。'))}</div>`;
    return;
  }
  box.innerHTML = hits.map((entry, i) => `
    <button type="button" class="lib-import-btn" data-act="import-remote-song" data-remote-idx="${i}">
      <span class="lib-import-name">${escapeHtml(entry.name)}</span>
      <span class="lib-import-desc">${escapeHtml(entry.path.split('/').slice(0, -1).join('/'))}</span>
    </button>`).join('');
  box._hits = hits;
}

export async function importRemoteSongAt(idx, pickImportableSongs, finishImport) {
  const box = document.getElementById('remoteLibraryResults');
  const entry = box && box._hits && box._hits[idx];
  if (!entry) return;
  setStatus(pickLang(`Fetching “${entry.name}”…`, `「${entry.name}」を取得中…`));
  try {
    const songs = await fetchRemoteSong(entry, pickImportableSongs);
    const statusEl = document.getElementById('remoteLibraryStatus');
    finishImport(songs, statusEl, '');
  } catch (_) {
    setStatus(pickLang(
      'Import failed (fetch or parse error). The sheet may use an unsupported format.',
      '取り込みに失敗しました（取得または解析エラー）。未対応形式の可能性があります。'), true);
  }
}
