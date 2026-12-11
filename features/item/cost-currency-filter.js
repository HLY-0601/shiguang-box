/* ================================================================
   cost-currency-filter.js — 「課金・無課金」の絞り込みに、無課金の中の通貨（キャンドル・ハート…）を足す
   検索（search-modal.js）・全アイテム（all-items-view.js）・カテゴリ一覧（category-view.js）の3か所で共通。
   値は 'all'／'free'／'premium' に加えて 'free:<cost.type>'（例 'free:candle'）。
   通貨は価格データ（data/cost-data.js の cost.type）から引く。データは大きいので、内訳を選んだ時に初めて読む。
   ================================================================ */
import { CURRENT_LANG, escapeHtml, pickLang } from '../../js/i18n.js';

// 無課金の中の内訳（並びは選ぶ画面の順）。cost.type の名前は cost-data.js と同じ
export const FREE_CURRENCIES = [
  { type: 'candle', ja: 'キャンドル', en: 'Candles' },
  { type: 'heart', ja: 'ハート', en: 'Hearts' },
  { type: 'starCandle', ja: '星のキャンドル', en: 'Ascended Candles' },
  { type: 'ticket', ja: 'チケット', en: 'Event Tickets' },
  { type: 'seasonCandle', ja: '季節キャンドル', en: 'Season Candles' },
  { type: 'seasonHeart', ja: 'シーズンハート', en: 'Season Hearts' },
  { type: 'reward', ja: 'シーズンパスの報酬', en: 'Season Pass rewards' },
  { type: 'free', ja: '無料（精霊ツリー）', en: 'Free (spirit tree)' },
];

let typeById = null;
let loading = null;
const waiting = new Set(); // 読み終えたら呼ぶ描き直し（同じ関数は1回だけ）
function ensureLoaded(onLoaded) {
  if (typeById) return;
  if (onLoaded) waiting.add(onLoaded);
  if (loading) return;
  loading = import('./data/cost-data.js').then(m => {
    const map = {};
    Object.values(m.ITEM_COST_DATA).forEach(list => list.forEach(x => { if (x && x.id && x.cost) map[x.id] = x.cost.type; }));
    typeById = map;
    const fns = [...waiting]; waiting.clear();
    fns.forEach(fn => { try { fn(); } catch (_) { /* 画面が閉じていれば何もしない */ } });
  }).catch(() => { loading = null; });
}

/** 選ぶ画面の <option> 群。allLabel・freeLabel・premiumLabel は各画面の今までの文言をそのまま使う */
export function costFilterOptionsHtml({ allLabel, freeLabel, premiumLabel }) {
  const en = CURRENT_LANG === 'en';
  const sub = FREE_CURRENCIES.map(c => `<option value="free:${c.type}">${escapeHtml(en ? `Free: ${c.en}` : pickLang('', `無課金：${c.ja}`))}</option>`).join('');
  return `<option value="all">${escapeHtml(allLabel)}</option>
    <option value="free">${escapeHtml(freeLabel)}</option>
    <optgroup label="${escapeHtml(pickLang('Free, by currency', '無課金の内訳'))}">${sub}</optgroup>
    <option value="premium">${escapeHtml(premiumLabel)}</option>`;
}

/**
 * item がこの絞り込みに当てはまるか。内訳を選んだのに価格データがまだ読めていない時は false を返し、
 * 読み終えたら onLoaded（その画面の描き直し）を1回呼ぶ。
 */
export function matchCostFilter(item, value, onLoaded) {
  if (!value || value === 'all') return true;
  if (value === 'free' || value === 'premium') return item.cost === value;
  if (!value.startsWith('free:')) return true;
  // 通貨の内訳は価格データ（cost-data.js）の cost.type だけで判定する。
  // 「シーズンハート」「ポイント」は季節パス・ポイントで取る品なので items 側は premium 扱い
  // （＝課金アイテム）だが、内訳を選んだ時はそれも拾いたいので free/premium の判定はしない。
  if (!typeById) { ensureLoaded(onLoaded); return false; }
  return typeById[item.id] === value.slice(5);
}
