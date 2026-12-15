/* ================================================================
   🌐 ゲーム内テキスト検索（#/sky-strings）。
   Zhiyu344/SkyStrings（MIT）の多言語テキスト対照の考え方を、Voidborn向けに
   純フロントエンドで実装したもの。データ（14言語の .strings、各0.8〜1.4MB）
   はサイト内に同梱せず、検索言語と表示言語の分だけ jsDelivr 経由で
   その場で取得する（上流が全14言語を一度に読むのと違い、初回は最大
   数MBで済む）。取得済み言語はモジュール内に保持し、再訪時は再取得しない。
   国服（中国版）の文言はこのデータに含まれない（国際版の原文対照）。
   ================================================================ */
import { CURRENT_LANG, escapeHtml } from '../../js/i18n.js';
import { zhTr } from '../../js/i18n-zh.js';

const t = (ja, en) => (CURRENT_LANG === 'en' ? en : (CURRENT_LANG === 'zh' ? zhTr(ja) : ja));

const DATA_BASE = 'https://cdn.jsdelivr.net/gh/Zhiyu344/SkyStrings@main/data/';
const MAX_RESULTS = 50;

// [code, 日本語名, 英語名, 中国語名]
export const STRING_LANGS = [
  ['zh-hans', '簡体中国語', 'Simplified Chinese', '简体中文'],
  ['zh-hant', '繁体中国語', 'Traditional Chinese', '繁体中文'],
  ['ja', '日本語', 'Japanese', '日语'],
  ['en', '英語', 'English', '英语'],
  ['ko', '韓国語', 'Korean', '韩语'],
  ['de', 'ドイツ語', 'German', '德语'],
  ['es', 'スペイン語', 'Spanish', '西班牙语'],
  ['fr', 'フランス語', 'French', '法语'],
  ['id', 'インドネシア語', 'Indonesian', '印度尼西亚语'],
  ['it', 'イタリア語', 'Italian', '意大利语'],
  ['pt', 'ポルトガル語', 'Portuguese', '葡萄牙语'],
  ['ru', 'ロシア語', 'Russian', '俄语'],
  ['th', 'タイ語', 'Thai', '泰语'],
  ['vi', 'ベトナム語', 'Vietnamese', '越南语'],
];
const langName = (code) => {
  const row = STRING_LANGS.find(l => l[0] === code);
  if (!row) return code;
  return CURRENT_LANG === 'en' ? row[2] : (CURRENT_LANG === 'zh' ? row[3] : row[1]);
};

/* .strings（"key" = "value"; の行の集まり）を Map にする。
   値の中の \" と \\ と \n を戻す。壊れた行は読み飛ばす。 */
export function parseStrings(content) {
  const result = new Map();
  const regex = /^"([^"]+)"\s*=\s*"((?:\\"|[^"])*)";/gm;
  let m;
  while ((m = regex.exec(String(content || ''))) !== null) {
    const value = m[2]
      .replace(/\\n/g, '\n')
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\');
    result.set(m[1], value);
  }
  return result;
}

/* キーワード（本文の部分一致・大文字小文字を区別しない、またはキー名の
   部分一致）で探す。キー完全一致を先頭に寄せる。 */
export function searchStrings(map, query, limit = MAX_RESULTS) {
  const q = String(query || '').trim().toLowerCase();
  if (!q || !map) return [];
  const exact = [];
  const hits = [];
  for (const [id, text] of map) {
    if (id.toLowerCase() === q) exact.push({ id, text });
    else if (text.toLowerCase().includes(q) || id.toLowerCase().includes(q)) hits.push({ id, text });
    if (exact.length + hits.length >= limit && exact.length) break;
  }
  return [...exact, ...hits].slice(0, limit);
}

const cache = new Map(); // code -> Promise<Map>
function loadLang(code) {
  if (!cache.has(code)) {
    cache.set(code, fetch(DATA_BASE + code + '.strings')
      .then(res => {
        if (!res.ok) throw new Error('status ' + res.status);
        return res.text();
      })
      .then(parseStrings)
      .catch(err => { cache.delete(code); throw err; }));
  }
  return cache.get(code);
}

let containerEl = null;
let token = 0;
let query = '';
let searchLang = CURRENT_LANG === 'ja' ? 'ja' : (CURRENT_LANG === 'en' ? 'en' : 'zh-hans');
let displayLangs = new Set(['zh-hans', 'ja', 'en']);
let status = ''; // '' | 'loading' | 'error' | 'done'
let results = [];
let totalShown = 0;
let debounce = null;

function injectStylesheet() {
  if (document.getElementById('fun-tools-styles')) return;
  const link = document.createElement('link');
  link.id = 'fun-tools-styles';
  link.rel = 'stylesheet';
  link.href = new URL('../../css/fun-tools.css', import.meta.url).href;
  document.head.appendChild(link);
}

export function mount(container) {
  injectStylesheet();
  containerEl = container;
  token++;
  container.innerHTML = '<div class="sky-strings-view fun-view"></div>';
  render();
  const rootEl = root();
  rootEl.addEventListener('input', onInput);
  rootEl.addEventListener('change', onChange);
  rootEl.addEventListener('click', onClick);
}
export function unmount() { token++; containerEl = null; clearTimeout(debounce); }
function root() { return containerEl && containerEl.querySelector('.sky-strings-view'); }

async function runSearch() {
  const myToken = ++token;
  if (!query.trim()) { status = ''; results = []; render(); return; }
  status = 'loading';
  render();
  try {
    const wanted = [...new Set([searchLang, ...displayLangs])];
    const maps = {};
    await Promise.all(wanted.map(async code => { maps[code] = await loadLang(code); }));
    if (myToken !== token) return;
    const hits = searchStrings(maps[searchLang], query, MAX_RESULTS + 1);
    totalShown = hits.length;
    results = hits.slice(0, MAX_RESULTS).map(hit => ({
      id: hit.id,
      texts: wanted.map(code => ({ code, text: maps[code].get(hit.id) || '' })),
    }));
    status = 'done';
  } catch (e) {
    if (myToken !== token) return;
    status = 'error';
    results = [];
  }
  render();
}

function onInput(e) {
  if (e.target.id !== 'ss-query') return;
  query = e.target.value;
  clearTimeout(debounce);
  debounce = setTimeout(runSearch, 350);
}
function onChange(e) {
  if (e.target.id === 'ss-search-lang') { searchLang = e.target.value; runSearch(); return; }
  const code = e.target.dataset && e.target.dataset.displayLang;
  if (code) {
    if (e.target.checked) displayLangs.add(code); else displayLangs.delete(code);
    if (query.trim()) runSearch(); else render();
  }
}
function onClick(e) {
  const b = e.target.closest('[data-copy-index]');
  if (!b) return;
  const hit = results[Number(b.dataset.copyIndex)];
  const row = hit && (hit.texts.find(x => x.code === searchLang) || hit.texts[0]);
  if (!row) return;
  const done = () => { b.textContent = t('コピーしました', 'Copied'); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(row.text).then(done).catch(() => {});
  }
}

function render() {
  const r = root();
  if (!r) return;
  const activeId = document.activeElement && document.activeElement.id;
  const selStart = activeId === 'ss-query' ? document.activeElement.selectionStart : null;
  r.innerHTML = `<div class="fun-wrap">
    <header class="fun-head">
      <h1 class="fun-h1"><svg class="inline-icon" width="22" height="22" aria-hidden="true"><use href="#i-search"/></svg>${t('ゲーム内テキスト検索', 'In-game Text Search')}</h1>
      <p class="fun-lead">${t('ゲーム内の文言を14言語で対照できます。キーワードで探すと、同じ文の他言語版が並びます。データは国際版のもので、国服の文言は含まれません。', 'Look up in-game text across 14 languages: search by keyword and see the same line in the other languages. This is the global version\u2019s text; the China server wording is not included.')}</p>
    </header>
    <div class="fun-form ss-form">
      <div class="fun-field-row">
        <label class="fun-field ss-query-field"><span class="fun-label">${t('キーワード', 'Keyword')}</span>
          <input class="fun-input" id="ss-query" type="search" value="${escapeHtml(query)}" placeholder="${t('例：キャンドル', 'e.g. candle')}" autocomplete="off"></label>
        <label class="fun-field"><span class="fun-label">${t('探す言語', 'Search in')}</span>
          <select class="fun-input" id="ss-search-lang">${STRING_LANGS.map(([code]) =>
            `<option value="${code}"${code === searchLang ? ' selected' : ''}>${escapeHtml(langName(code))}</option>`).join('')}</select></label>
      </div>
      <div class="fun-field"><span class="fun-label">${t('並べて表示する言語', 'Languages to show')}</span>
        <div class="fun-chips">${STRING_LANGS.map(([code]) =>
          `<label class="fun-chip fun-chip-check"><input type="checkbox" data-display-lang="${code}"${displayLangs.has(code) ? ' checked' : ''}>${escapeHtml(langName(code))}</label>`).join('')}</div>
      </div>
      <p class="fun-hint">${t('初回だけ、その言語のデータを読み込みます（1言語あたり約1MB）。出典：Zhiyu344/SkyStrings（MIT）', 'The first search in a language downloads its data (about 1 MB per language). Source: Zhiyu344/SkyStrings (MIT).')}</p>
    </div>
    ${statusHtml()}
  </div>`;
  if (activeId === 'ss-query') {
    const input = r.querySelector('#ss-query');
    if (input) {
      input.focus();
      if (selStart !== null) { try { input.setSelectionRange(selStart, selStart); } catch (e) { /* noop */ } }
    }
  }
}

function statusHtml() {
  if (status === 'loading') return `<div class="fun-empty"><p>${t('読み込み中…', 'Loading\u2026')}</p></div>`;
  if (status === 'error') return `<div class="fun-empty"><p>${t('データを読み込めませんでした。通信状態を確かめて、もう一度お試しください。', 'Could not load the data. Check your connection and try again.')}</p></div>`;
  if (status !== 'done') return '';
  if (!results.length) return `<div class="fun-empty"><p>${t('見つかりませんでした。別のキーワードでお試しください。', 'No matches. Try another keyword.')}</p></div>`;
  return `<section class="fun-section">
    <h2 class="fun-h2">${totalShown > MAX_RESULTS
      ? t('先頭50件を表示しています（もっとあります）', 'Showing the first 50 matches (there are more)')
      : t('{n}件見つかりました', '{n} matches').replace('{n}', String(results.length))}</h2>
    <ul class="ss-results">${results.map((hit, i) => `<li class="ss-result">
      <div class="ss-result-head"><code>${escapeHtml(hit.id)}</code>
        <button type="button" class="fun-btn small" data-copy-index="${i}">${t('コピー', 'Copy')}</button></div>
      ${hit.texts.filter(x => x.text).map(x => `<p class="ss-line"><span>${escapeHtml(langName(x.code))}</span>${escapeHtml(x.text)}</p>`).join('')}
    </li>`).join('')}</ul>
  </section>`;
}
