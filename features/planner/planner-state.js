/* ================================================================
   planner-state.js — 规划器进度存储 / 导入导出
   只存"我解锁了什么"，不存任何游戏数据。key 单一，方便整包备份。
   ================================================================ */

export const STORE_KEY = 'sky_planner_progress_v1';

const EMPTY = () => ({ v: 1, items: {}, nodes: {}, updatedAt: 0 });

let cache = null;

export function load() {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY));
    if (!raw || raw.v !== 1) { cache = EMPTY(); return cache; }
    cache = {
      v: 1,
      items: raw.items && typeof raw.items === 'object' ? raw.items : {},
      nodes: raw.nodes && typeof raw.nodes === 'object' ? raw.nodes : {},
      updatedAt: Number(raw.updatedAt) || 0,
    };
  } catch (_) {
    cache = EMPTY();
  }
  return cache;
}

export function save() {
  const s = load();
  s.updatedAt = Date.now();
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (_) { /* 容量满就放弃 */ }
  return s;
}

export function hasItem(guid) { return !!load().items[guid]; }
export function hasNode(guid) { return !!load().nodes[guid]; }

/** 批量标为已拥有（衣柜图鉴「全选 → 标记已拥有」用），返回这次新标上的数量 */
export function markItemsOwned(guids) {
  const s = load();
  let added = 0;
  guids.forEach((g) => { if (!s.items[g]) { s.items[g] = 1; added += 1; } });
  if (added) save();
  return added;
}

export function toggleItem(guid) {
  const s = load();
  if (s.items[guid]) delete s.items[guid]; else s.items[guid] = 1;
  save();
  return !!s.items[guid];
}

export function toggleNode(guid) {
  const s = load();
  if (s.nodes[guid]) delete s.nodes[guid]; else s.nodes[guid] = 1;
  save();
  return !!s.nodes[guid];
}

/** 节点勾选时，祖先节点自动一起算已解锁（同一根树的路径上不能跳过） */
export function unlockPath(nodeGuids) {
  const s = load();
  nodeGuids.forEach(g => { s.nodes[g] = 1; });
  save();
}

export function counts() {
  const s = load();
  return { items: Object.keys(s.items).length, nodes: Object.keys(s.nodes).length };
}

export function reset() {
  cache = EMPTY();
  save();
}

/** 导出为可下载的 JSON 文本 */
export function exportJson() {
  const s = load();
  return JSON.stringify({
    app: 'shiguang-box',
    kind: 'planner-progress',
    v: 1,
    exportedAt: new Date().toISOString(),
    items: s.items,
    nodes: s.nodes,
  }, null, 2);
}

/** 导入：只接受本工具格式，合并而非覆盖 */
export function importJson(text) {
  const raw = JSON.parse(text);
  if (!raw || raw.kind !== 'planner-progress' || raw.v !== 1) {
    throw new Error('不是规划器的备份文件');
  }
  const s = load();
  let n = 0;
  if (raw.items && typeof raw.items === 'object') {
    for (const k of Object.keys(raw.items)) { if (!s.items[k]) { s.items[k] = 1; n++; } }
  }
  if (raw.nodes && typeof raw.nodes === 'object') {
    for (const k of Object.keys(raw.nodes)) { if (!s.nodes[k]) { s.nodes[k] = 1; n++; } }
  }
  save();
  return n;
}

export function download(filename, text) {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
