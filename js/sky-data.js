/* ================================================================
   sky-data.js — SkyGame-Data（Silverfeelin/SkyGame-Data, MIT）の
   軽量スナップショットを読む層。

   ・データ本体は assets/data/sky-data.json（build 済み・約13KB）。
     元データは npm の skygame-data@1.5.3 から生成している。
     https://github.com/Silverfeelin/SkyGame-Data
   ・日付はすべて「Sky 時間」= America/Los_Angeles の YYYY-MM-DD。
     デイリーリセットが PT 0:00 なので、比較も PT の日付文字列で行う。
     （js/pacific-time.js の壁時計計算とは別物。ここは“日付だけ”を扱う）

   使い方:
     const data = await loadSkyData();       // 失敗時は null
     if (data) { nextTravelingStart(data); }
   ================================================================ */

export const SKY_DATA_URL = 'assets/data/sky-data.json';
/** 旅の精霊の再訪周期（実測 179 件中 172 件が 14 日） */
export const TRAVELING_GAP_DAYS = 14;
/** 再訪の開催日数（木曜リセット開始 → 日曜終わり） */
export const TRAVELING_VISIT_DAYS = 4;

export const SKY_TIME_ZONE = 'America/Los_Angeles';

const skyDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: SKY_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 今日の Sky 日付（YYYY-MM-DD） */
export function todaySky(now = new Date()) {
  return skyDateFormatter.format(now);
}

function toUtcMs(date) {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** YYYY-MM-DD に日数を足す */
export function addDays(date, days) {
  return new Date(toUtcMs(date) + days * 86400000).toISOString().slice(0, 10);
}

/** from → to の日数（to が後なら正） */
export function daysBetween(from, to) {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / 86400000);
}

/** 'YYYY-MM-DD' → 'M/D'（表示用） */
export function formatSkyDate(date) {
  const [, m, d] = date.split('-').map(Number);
  return `${m}/${d}`;
}

/** today から見た [start, end] の状態 */
export function phaseOf(start, end, today = todaySky()) {
  if (today < start) return 'upcoming';
  if (today > end) return 'past';
  return 'active';
}

let cache = null;
let pending = null;

/**
 * スナップショットを読む（モジュール内で1回だけ fetch）。
 * 失敗したら null を返し、呼び出し側は従来の手書きスケジュールに任せる。
 */
export function loadSkyData() {
  if (cache) return Promise.resolve(cache);
  if (pending) return pending;
  pending = fetch(SKY_DATA_URL, { cache: 'no-cache' })
    .then((res) => (res.ok ? res.json() : null))
    .then((json) => {
      if (!json || !Array.isArray(json.traveling)) return null;
      cache = json;
      return json;
    })
    .catch(() => null)
    .finally(() => { pending = null; });
  return pending;
}

/** 最新の再訪（データ上の最終来訪） */
export function latestTraveling(data) {
  const list = (data && data.traveling) || [];
  return list.length ? list[list.length - 1] : null;
}

/**
 * 次回の再訪開始日。データの最終来訪 + 14 日。
 * 既にその日を過ぎている場合は、今日以降で最初に来る周期へ進める。
 */
export function nextTravelingStart(data, today = todaySky()) {
  const last = latestTraveling(data);
  if (!last) return null;
  let next = addDays(last.d, (data.meta && data.meta.gapDays) || TRAVELING_GAP_DAYS);
  if (next < today) {
    const missed = Math.ceil(daysBetween(next, today) / TRAVELING_GAP_DAYS);
    next = addDays(next, missed * TRAVELING_GAP_DAYS);
  }
  return {
    start: next,
    end: addDays(next, TRAVELING_VISIT_DAYS - 1),
    lastVisit: last,
    lastSpirit: last.n || '',
  };
}

/** today 時点で開催中の季節（終了日を含む） */
export function currentSeason(data, today = todaySky()) {
  const seasons = (data && data.seasons) || [];
  for (let i = seasons.length - 1; i >= 0; i -= 1) {
    const s = seasons[i];
    if (s.d <= today && (!s.e || s.e >= today)) return s;
  }
  return null;
}

/** 直近の季節（終了済みも含む） */
export function latestSeason(data) {
  const seasons = (data && data.seasons) || [];
  return seasons.length ? seasons[seasons.length - 1] : null;
}
