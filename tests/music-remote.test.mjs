// node tests/music-remote.test.mjs
// 远程曲库的纯逻辑：目录树索引、搜索、缓存序列化/过期、限流回退、单曲解析规范化。
import assert from 'node:assert/strict';
import {
  parseTreeIndex, searchIndex, serializeIndex, deserializeIndex, isIndexFresh,
  loadRemoteIndex, rawSongUrl, parseRemoteSongText, INDEX_TTL_MS,
} from '../features/tai-score/import/remote-library.js';

let passed = 0;
const eq = (a, b) => { assert.deepEqual(a, b); passed++; };
const ok = (v) => { assert.ok(v); passed++; };

// 目录树：只收 Songs/ 与 Multi-Sheet Songs/ 的 .txt
const tree = { tree: [
  { type: 'blob', path: 'Songs/!0-15s/A/Alpha Song.txt', size: 100 },
  { type: 'blob', path: 'Songs/!16-30s/B/Beta alpha.txt', size: 200 },
  { type: 'blob', path: 'Multi-Sheet Songs/!0-15s/G/Gamma.txt', size: 300 },
  { type: 'blob', path: '.vscode/ltex.dictionary.en-US.txt', size: 10 },
  { type: 'blob', path: 'README.md', size: 10 },
  { type: 'tree', path: 'Songs/!0-15s', size: 0 },
  { type: 'blob', path: 'Songs/cover.png', size: 10 },
] };
const index = parseTreeIndex(tree);
eq(index.length, 3);
eq(index[0], { path: 'Songs/!0-15s/A/Alpha Song.txt', name: 'Alpha Song', size: 100 });
eq(parseTreeIndex(null), []);
eq(parseTreeIndex({}), []);

// 搜索：前缀优先、大小写不敏感、空查询无结果、上限
eq(searchIndex(index, 'alpha').map(e => e.name), ['Alpha Song', 'Beta alpha']);
eq(searchIndex(index, 'ALPHA').length, 2);
eq(searchIndex(index, ''), []);
eq(searchIndex(index, '不存在'), []);
const big = Array.from({ length: 80 }, (_, i) => ({ path: `Songs/x${i}.txt`, name: 'song ' + i, size: 0 }));
eq(searchIndex(big, 'song').length, 50);
eq(searchIndex(big, 'song', 3).length, 3);

// 缓存序列化往返与过期判定
const raw = serializeIndex(index, 1000);
const cached = deserializeIndex(raw);
eq(cached.at, 1000);
eq(cached.index.map(e => e.path), index.map(e => e.path));
eq(cached.index[0].name, 'Alpha Song');
eq(deserializeIndex('坏数据'), null);
eq(deserializeIndex(null), null);
ok(isIndexFresh(cached, 1000 + INDEX_TTL_MS - 1));
ok(!isIndexFresh(cached, 1000 + INDEX_TTL_MS));
ok(!isIndexFresh(null));

// loadRemoteIndex：新鲜缓存不发请求
const memStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), _m: m };
};
let fetchCalls = 0;
const okFetch = async () => { fetchCalls++; return { ok: true, json: async () => tree }; };
{
  const storage = memStorage({ taiScoreRemoteIndex_v1: serializeIndex(index, 5000) });
  const r = await loadRemoteIndex({ fetchFn: okFetch, storage, now: 6000 });
  eq(fetchCalls, 0);
  eq(r.fromCache, true); eq(r.stale, false); eq(r.index.length, 3);
}
// 无缓存：请求并写入缓存
{
  const storage = memStorage();
  const r = await loadRemoteIndex({ fetchFn: okFetch, storage, now: 7000 });
  eq(fetchCalls, 1);
  eq(r.fromCache, false); eq(r.index.length, 3);
  ok(storage._m.has('taiScoreRemoteIndex_v1'));
}
// 过期缓存 + 403 限流：回退过期缓存
{
  const storage = memStorage({ taiScoreRemoteIndex_v1: serializeIndex(index, 0) });
  const failFetch = async () => ({ ok: false, status: 403 });
  const r = await loadRemoteIndex({ fetchFn: failFetch, storage, now: INDEX_TTL_MS + 1 });
  eq(r.stale, true); eq(r.index.length, 3);
}
// 无缓存 + 失败：抛错
{
  const failFetch = async () => ({ ok: false, status: 403 });
  await assert.rejects(() => loadRemoteIndex({ fetchFn: failFetch, storage: memStorage(), now: 1 }));
  passed++;
}
// 缓存写不下（配额）：仍返回索引
{
  const storage = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
  const r = await loadRemoteIndex({ fetchFn: okFetch, storage, now: 8000 });
  eq(r.index.length, 3);
}

// raw URL 编码
eq(rawSongUrl('Songs/!0-15s/A/A Si (阿肆).txt'),
  'https://raw.githubusercontent.com/Ai-Vonie/Sky1984-Sheets-Collection/master/Songs/!0-15s/A/A%20Si%20(%E9%98%BF%E8%82%86).txt');

// 单曲解析：recorded+songNotes 去掉 type 后交给现有解析器；空谱抛错
const recorded = JSON.stringify([{ name: 'X', type: 'recorded', bpm: 200,
  songNotes: [{ time: 0, key: '1Key4' }, { time: 500, key: '1Key7' }] }]);
let seenPayload = null;
const stubPick = (payload) => {
  seenPayload = payload;
  return { songs: [{ name: payload[0].name, frames: [[4], [7]] }], extraNote: '' };
};
const songs = parseRemoteSongText(recorded, stubPick);
eq(songs.length, 1);
eq(seenPayload[0].type, undefined);
eq(seenPayload[0].songNotes.length, 2);
assert.throws(() => parseRemoteSongText(recorded,
  () => ({ songs: [{ name: 'empty', frames: [[]] }], extraNote: '' })));
passed++;

console.log(`music-remote: ${passed} assertions passed`);
