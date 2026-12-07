// shop-data.js — 官方商店（thatskyshop.com）数据层：纯函数，无副作用，不 import 站点内部文件。
// 数据源：Shopify 公开 feed https://thatskyshop.com/products.json

export const FEED_URL = 'https://thatskyshop.com/products.json';
export const SHOP_BASE = 'https://thatskyshop.com';

function toPrice(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
}

function toTags(tags) {
  if (Array.isArray(tags)) return tags.map((t) => String(t).trim()).filter(Boolean);
  if (typeof tags === 'string') return tags.split(',').map((t) => t.trim()).filter(Boolean);
  return [];
}

function normalizeVariant(v) {
  const price = toPrice(v && v.price);
  let compareAt = toPrice(v && v.compare_at_price);
  if (compareAt !== null && price !== null && compareAt <= price) compareAt = null;
  if (compareAt === 0) compareAt = null;
  return {
    id: v ? v.id : null,
    title: v && v.title ? String(v.title) : '',
    price,
    compareAt,
    available: !!(v && v.available),
  };
}

function normalizeProduct(p) {
  const variants = (Array.isArray(p.variants) ? p.variants : []).map(normalizeVariant);
  const images = (Array.isArray(p.images) ? p.images : [])
    .map((im) => (im && im.src ? String(im.src) : null))
    .filter(Boolean);
  const availPrices = variants.filter((v) => v.available && v.price !== null).map((v) => v.price);
  const allPrices = variants.filter((v) => v.price !== null).map((v) => v.price);
  // minPrice：优先取有货规格的最低价；全售罄时退回全部规格的最低价（仅作展示参考）。
  const pool = availPrices.length ? availPrices : allPrices;
  return {
    id: p.id,
    title: p.title ? String(p.title) : '',
    handle: p.handle ? String(p.handle) : '',
    type: p.product_type ? String(p.product_type) : '',
    tags: toTags(p.tags),
    variants,
    image: images.length ? images[0] : null,
    images,
    publishedAt: p.published_at || null,
    updatedAt: p.updated_at || null,
    minPrice: pool.length ? Math.min(...pool) : null,
    anyAvailable: variants.some((v) => v.available),
  };
}

// 把 Shopify 原始 JSON 归一化为内部结构。入参可以是解析后的对象（含 products 数组）或裸数组。
export function normalizeProducts(raw) {
  const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.products) ? raw.products : []);
  return list.filter((p) => p && p.id !== undefined && p.id !== null).map(normalizeProduct);
}

// USD 价格格式化：$1,234.50；无效值返回空串。不做汇率换算。
export function formatPrice(usd) {
  if (usd === null || usd === undefined || !Number.isFinite(Number(usd))) return '';
  return '$' + Number(usd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const SORT_MODES = ['newest', 'price-asc', 'price-desc', 'name'];

// 排序（不改原数组）。mode: newest | price-asc | price-desc | name
export function sortProducts(list, mode) {
  const arr = [...(list || [])];
  switch (mode) {
    case 'price-asc':
      arr.sort((a, b) => (a.minPrice ?? Infinity) - (b.minPrice ?? Infinity));
      break;
    case 'price-desc':
      arr.sort((a, b) => (b.minPrice ?? -Infinity) - (a.minPrice ?? -Infinity));
      break;
    case 'name':
      arr.sort((a, b) => a.title.localeCompare(b.title, 'en'));
      break;
    case 'newest':
    default:
      arr.sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')));
      break;
  }
  return arr;
}

// 筛选。query 匹配标题/handle/标签（不分大小写）；type 为 product_type 原文（空/'all' 不筛）；onlyAvailable 只留有货。
export function filterProducts(list, opts = {}) {
  const { query = '', type = '', onlyAvailable = false } = opts || {};
  const q = String(query).trim().toLowerCase();
  return (list || []).filter((p) => {
    if (type && type !== 'all' && p.type !== type) return false;
    if (onlyAvailable && !p.anyAvailable) return false;
    if (q) {
      const hay = [p.title, p.handle, p.type, ...(p.tags || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// 对比两次归一化结果（prev=上次缓存，next=本次抓取），供「上新/变价」角标用。
// added/removed 为商品 id 数组；priceChanged 为 [{id, from, to}]（比较 minPrice，USD）。
export function diffProducts(prev, next) {
  const prevById = new Map((prev || []).map((p) => [p.id, p]));
  const nextById = new Map((next || []).map((p) => [p.id, p]));
  const added = [];
  const removed = [];
  const priceChanged = [];
  for (const [id, np] of nextById) {
    const pp = prevById.get(id);
    if (!pp) { added.push(id); continue; }
    if (pp.minPrice !== np.minPrice && pp.minPrice !== null && np.minPrice !== null) {
      priceChanged.push({ id, from: pp.minPrice, to: np.minPrice });
    }
  }
  for (const id of prevById.keys()) {
    if (!nextById.has(id)) removed.push(id);
  }
  return { added, removed, priceChanged };
}

// 商品详情页外链。
export function productUrl(p) {
  return p && p.handle ? `${SHOP_BASE}/products/${p.handle}` : SHOP_BASE;
}
