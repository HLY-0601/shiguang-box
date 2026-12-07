// map-data.js — 互动地图纯函数层（不 import 站点内部文件）
// 数据来源：Fandom 光遇 Wiki Interactive Maps（Map: 命名空间，CC-BY-SA）
// API: https://sky-children-of-the-light.fandom.com/api.php?action=getmap&name=<图名>&format=json&origin=*
// 底图与 popup 图片均为 static.wikia.nocookie.net 直链；站内展示一律走 images.weserv.nl 代理。

export const FANDOM_API = 'https://sky-children-of-the-light.fandom.com/api.php';
export const FANDOM_WIKI = 'https://sky-children-of-the-light.fandom.com/wiki/';
export const CACHE_KEY = 'sgb.map.cache.v1';

// 26 张主图（API 名为准）。The Treasure Reef 在 Fandom 上返回 404（同名 Treasure Reef 正常），
// 因此 MAP_LIST 含 26 项、实际可抓 25 张；view 层单图失败跳过不阻塞。
export const MAP_LIST = [
  // 七大境界
  { name: 'Isle of Dawn', zh: '晨岛', ja: '孤島', en: 'Isle of Dawn', group: 'realm' },
  { name: 'Daylight Prairie', zh: '云野', ja: '草原', en: 'Daylight Prairie', group: 'realm' },
  { name: 'Hidden Forest', zh: '雨林', ja: '雨林', en: 'Hidden Forest', group: 'realm' },
  { name: 'Valley of Triumph', zh: '霞谷', ja: '峡谷', en: 'Valley of Triumph', group: 'realm' },
  { name: 'Golden Wasteland', zh: '暮土', ja: '捨てられた地', en: 'Golden Wasteland', group: 'realm' },
  { name: 'Vault of Knowledge', zh: '禁阁', ja: '書庫', en: 'Vault of Knowledge', group: 'realm' },
  { name: 'Eye of Eden', zh: '暴风眼', ja: '暴風の眼', en: 'Eye of Eden', group: 'realm' },
  // 遇境与村庄/区域（中文名为展示用译名，非官中名；日文未核实的回退英文）
  { name: 'Aviary Village', zh: '遇境', ja: 'Aviary Village', en: 'Aviary Village', group: 'area' },
  { name: 'Pearl Village', zh: '珍珠村', ja: 'Pearl Village', en: 'Pearl Village', group: 'area' },
  { name: 'Moominvalley', zh: '姆明谷', ja: 'Moominvalley', en: 'Moominvalley', group: 'area' },
  { name: 'Treasure Reef', zh: '宝礁', ja: 'Treasure Reef', en: 'Treasure Reef', group: 'area' },
  { name: 'The Treasure Reef', zh: '宝礁', ja: 'The Treasure Reef', en: 'The Treasure Reef', group: 'area' },
  { name: 'The Wind Paths', zh: '风行网道', ja: 'The Wind Paths', en: 'The Wind Paths', group: 'area' },
  { name: 'Crescent Oasis', zh: '月牙绿洲', ja: 'Crescent Oasis', en: 'Crescent Oasis', group: 'area' },
  { name: 'Prairie Peaks', zh: '云野峰顶', ja: 'Prairie Peaks', en: 'Prairie Peaks', group: 'area' },
  { name: 'Repository of Refuge', zh: '庇护所', ja: 'Repository of Refuge', en: 'Repository of Refuge', group: 'area' },
  { name: 'Secret Area', zh: '秘密区域', ja: 'Secret Area', en: 'Secret Area', group: 'area' },
  { name: 'The Cackling Crab', zh: '嘎嘎蟹', ja: 'The Cackling Crab', en: 'The Cackling Crab', group: 'area' },
  { name: 'Village Theater', zh: '村庄剧场', ja: 'Village Theater', en: 'Village Theater', group: 'area' },
  { name: 'Wandering Carnival', zh: '漫游嘉年华', ja: 'Wandering Carnival', en: 'Wandering Carnival', group: 'area' },
  { name: 'Whole Shrine Map', zh: '全神龛地图', ja: 'Whole Shrine Map', en: 'Whole Shrine Map', group: 'area' },
  // 每日任务图
  { name: 'Dailies - Daylight Prairie', zh: '日常任务 · 云野', ja: 'デイリー · 草原', en: 'Dailies - Daylight Prairie', group: 'dailies' },
  { name: 'Dailies - Golden Wasteland', zh: '日常任务 · 暮土', ja: 'デイリー · 捨てられた地', en: 'Dailies - Golden Wasteland', group: 'dailies' },
  { name: 'Dailies - Hidden Forest', zh: '日常任务 · 雨林', ja: 'デイリー · 雨林', en: 'Dailies - Hidden Forest', group: 'dailies' },
  { name: 'Dailies - Valley of Triumph', zh: '日常任务 · 霞谷', ja: 'デイリー · 峡谷', en: 'Dailies - Valley of Triumph', group: 'dailies' },
  { name: 'Dailies - Vault of Knowledge', zh: '日常任务 · 禁阁', ja: 'デイリー · 書庫', en: 'Dailies - Vault of Knowledge', group: 'dailies' },
];

export function mapLabel(entry, lang) {
  if (!entry) return '';
  return entry[lang] || entry.en || entry.name;
}

export function getMapApiUrl(name) {
  return `${FANDOM_API}?action=getmap&name=${encodeURIComponent(name)}&format=json&origin=*`;
}

// static.wikia 直链在部分环境会被 Cloudflare 拦截，站内一律走 weserv 代理。
export function weservUrl(url) {
  if (!url) return null;
  const stripped = url.replace(/^https?:\/\//, '');
  return `https://images.weserv.nl/?url=${encodeURIComponent(stripped)}`;
}

// popup.link.url 常为裸词条名（如 "Butterfly Fields"），补成完整 Wiki 链接；
// 已是完整 URL 时原样保留。
export function resolveWikiLink(url) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return FANDOM_WIKI + encodeURIComponent(String(url).trim().replace(/\s+/g, '_'));
}

// 类别名三语对照（只覆盖高频类别；未列出的回退英文原名）。
export const CATEGORY_I18N = {
  'Regular Spirits': { zh: '常驻先祖', ja: '常駐精霊' },
  'Seasonal Spirits': { zh: '季节先祖', ja: '季節精霊' },
  'Seasonal Guide': { zh: '季节向导', ja: '季節の案内人' },
  'Children of Light': { zh: '光之翼', ja: '光の子' },
  'Candles': { zh: '蜡烛', ja: 'キャンドル' },
  'Treasure Candles': { zh: '大蜡烛', ja: '大きなキャンドル' },
  'Social Light': { zh: '社交光', ja: 'ソーシャルライト' },
  'Areas': { zh: '区域', ja: 'エリア' },
  'Spirit Gates': { zh: '先祖之门', ja: '精霊の門' },
  'Map Shrines': { zh: '地图神龛', ja: '地図の祠' },
  'Map Shrine': { zh: '地图神龛', ja: '地図の祠' },
  'Spirit Moments': { zh: '先祖时刻', ja: '精霊の瞬間' },
  'Darkness': { zh: '黑暗植物', ja: '闇の花' },
  'Message Shrine': { zh: '留言神龛', ja: 'メッセージの祠' },
  'Seasonal Candles': { zh: '季节蜡烛', ja: 'シーズンキャンドル' },
};

export function categoryLabel(name, lang) {
  if (lang === 'en') return name;
  const hit = CATEGORY_I18N[name];
  return (hit && hit[lang]) || name;
}

// 归一化一张 getmap 原始响应。
// 输出：{ name, revisionId, bounds:[[0,0],[W,H]], bg:{url,w,h}, categories:[{id,name,color}], markers:[{id,cat,x,y,title,desc,link,img}] }
// 约定：坐标为原图坐标（origin top-left, xy 顺序）；img 链接已转 weserv 代理；link 已补全为 Wiki URL。
export function normalizeMap(name, raw) {
  if (!raw || typeof raw !== 'object' || !raw.content) {
    throw new Error(`normalizeMap: invalid getmap response for "${name}"`);
  }
  const c = raw.content;
  const bounds = Array.isArray(c.mapBounds) && c.mapBounds.length === 2
    ? [[0, 0], [Number(c.mapBounds[1][0]) || 0, Number(c.mapBounds[1][1]) || 0]]
    : [[0, 0], [0, 0]];
  const bgRaw = raw.backgroundImage || null;
  const bg = bgRaw && bgRaw.url
    ? { url: weservUrl(bgRaw.url), w: Number(bgRaw.width) || bounds[1][0], h: Number(bgRaw.height) || bounds[1][1] }
    : { url: null, w: bounds[1][0], h: bounds[1][1] };
  const categories = (Array.isArray(c.categories) ? c.categories : []).map((cat) => ({
    id: String(cat.id),
    name: cat.name || '',
    color: cat.color || '#888888',
  }));
  const markers = (Array.isArray(c.markers) ? c.markers : []).map((m, i) => {
    const pos = Array.isArray(m.position) ? m.position : [0, 0];
    const pop = (m.popup && typeof m.popup === 'object') ? m.popup : {};
    const img = pop.image && pop.image.url
      ? { url: weservUrl(pop.image.url), w: Number(pop.image.width) || 0, h: Number(pop.image.height) || 0 }
      : null;
    const link = pop.link && pop.link.url
      ? { url: resolveWikiLink(pop.link.url), label: pop.link.label || '' }
      : null;
    return {
      id: m.id != null ? String(m.id) : `m${i}`,
      cat: String(m.categoryId),
      x: Number(pos[0]) || 0,
      y: Number(pos[1]) || 0,
      title: pop.title || '',
      desc: pop.description || '',
      link,
      img,
    };
  });
  return { name, revisionId: raw.revisionId ?? null, bounds, bg, categories, markers };
}

// 按类别 + 关键词过滤标记（query 匹配标题/描述，不区分大小写）。
export function filterMarkers(markers, opts = {}) {
  const cats = opts.cats;
  const q = (opts.query || '').trim().toLowerCase();
  return (markers || []).filter((m) => {
    if (cats && cats.size > 0 && !cats.has(m.cat)) return false;
    if (q) {
      const hay = `${m.title || ''} ${(m.desc || '')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// 跨图搜索（按标题优先、描述次之），返回 [{map, marker}]，默认上限 30 条。
export function searchMarkers(maps, query, limit = 30) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return [];
  const out = [];
  for (const map of maps || []) {
    for (const m of map.markers || []) {
      const title = (m.title || '').toLowerCase();
      const desc = (m.desc || '').toLowerCase();
      if (title.includes(q)) out.push({ map: map.name, marker: m, rank: 0 });
      else if (desc.includes(q)) out.push({ map: map.name, marker: m, rank: 1 });
      if (out.length >= limit * 2) break;
    }
    if (out.length >= limit * 2) break;
  }
  out.sort((a, b) => a.rank - b.rank);
  return out.slice(0, limit);
}

export function buildCacheKey() {
  return CACHE_KEY;
}
