// node --experimental-vm-modules tests/wish-plan.test.mjs
// 真实视图、PT工具、排期与三语字典；仅替代DOM及无关页面依赖。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import vm from 'node:vm';

const base = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const viewPath = resolve(base, 'features/wish-plan/wish-plan-view.js');
let passed = 0;
function eq(a, b) { assert.deepEqual(a, b); passed++; }
function has(html, pattern) { assert.match(html, pattern); passed++; }
async function harness(lang = 'zh') {
  const storage = new Map([['sky_app_lang', lang]]), styles = new Map(), cache = new Map();
  let now = Date.parse('2026-12-14T12:00:00Z');
  class Clock extends Date { static now() { return now; } }
  const root = { innerHTML: '', addEventListener() {}, querySelectorAll: () => [], querySelector: () => null };
  const container = { innerHTML: '', querySelector: () => root };
  const context = vm.createContext({ Date: Clock, Intl, console, setTimeout, clearTimeout,
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) },
    document: { getElementById: id => styles.get(id), createElement: () => ({}), head: { appendChild: el => styles.set(el.id, el) } },
  });
  const stubs = new Map([
    ['js/state.js', { nsKey: k => 'profile:' + k, getWishIds: () => [], removeWishItem() {}, getCategoryState: () => ({ owned: {} }) }],
    ['js/router.js', { navigate() {} }],
    ['features/item/data/categories.js', { CATEGORY_REGISTRY: [] }],
    ['features/bingo/bingo-view.js', { injectStylesheet() {} }],
    ['features/shared/share-image.js', { toast() {} }],
    ['features/item/data/cost-data.js', { ITEM_COST_DATA: {} }],
    ['features/item/data/music-sheets-data.js', { MUSIC_SHEETS: [] }],
  ].map(([p, v]) => [resolve(base, p), v]));
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const stub = stubs.get(file);
    // 测试时暴露闭包函数，生产文件不增加export或拆分模块。
    const extra = file === viewPath ? '\nexport { gameDay, dayToIso, dayFromIso, lastDayOf, daysLeftTo, deadlineOptions, resolveDeadline, isGroupSchedule, onClick, onChange, render };\nexport function fixture(s, r, c) { settings = s; rows = r; containerEl = c; }\nexport function currentSettings() { return settings; }' : '';
    const module = stub ? new vm.SyntheticModule(Object.keys(stub), function () {
      for (const [k, v] of Object.entries(stub)) this.setExport(k, v);
    }, { context, identifier: file }) : new vm.SourceTextModule(readFileSync(file, 'utf8') + extra, {
      context, identifier: file,
      importModuleDynamically: async (specifier, ref) => {
        const dep = load(resolve(dirname(ref.identifier), specifier));
        if (dep.status === 'unlinked') await dep.link(linker);
        if (dep.status === 'linked') await dep.evaluate();
        return dep;
      },
    });
    cache.set(file, module); return module;
  }
  const linker = (specifier, ref) => load(resolve(dirname(ref.identifier), specifier));
  const module = load(viewPath);
  await module.link(linker); await module.evaluate();
  const v = module.namespace;
  const schedule = load(resolve(base, 'features/item/data/season-data.js')).namespace;
  const click = (kind, event) => v.onClick({ target: { closest: () => ({ dataset: { act: 'dl', kind, event } }) } });
  const mount = async s => {
    storage.set('profile:wishPlanSettings_v1', JSON.stringify(s));
    v.mount(container); await new Promise(setImmediate);
  };
  return { v, schedule, root, container, storage, styles, click, mount, at: iso => { now = Date.parse(iso); } };
}
const h = await harness(), { v, schedule } = h;
const isoDay = iso => v.dayFromIso(iso);
const gameDate = iso => v.dayToIso(v.gameDay(Date.parse(iso)));
eq(gameDate('2026-12-14T07:59:59Z'), '2026-12-13');
eq(gameDate('2026-12-14T08:00:00Z'), '2026-12-14');
eq(gameDate('2026-07-01T06:59:59Z'), '2026-06-30');
eq(gameDate('2026-07-01T07:00:00Z'), '2026-07-01');
eq(v.daysLeftTo(isoDay('2026-12-14'), Date.parse('2026-12-14T07:59:59Z')), 2);
eq(v.daysLeftTo(isoDay('2026-12-14'), Date.parse('2026-12-14T08:00:00Z')), 1);
eq(v.daysLeftTo(isoDay('2026-12-14'), Date.parse('2026-12-15T08:00:00Z')), 0);
// 春季23小时和秋季25小时都只跨一个游戏日。
for (const [from, to] of [['2026-03-08T08:00:00Z', '2026-03-09T07:00:00Z'], ['2026-11-01T07:00:00Z', '2026-11-02T08:00:00Z']]) {
  eq(v.gameDay(Date.parse(to)) - v.gameDay(Date.parse(from)), 1);
  eq(v.daysLeftTo(v.gameDay(Date.parse(to)), Date.parse(from)), 2);
}
for (const end of ['2026-12-20T23:59:59-08:00', '2026-12-21T00:00:00-08:00']) eq(v.dayToIso(v.lastDayOf(end)), '2026-12-20');
for (const bad of ['', null, {}, '2026-02-29', '2026-13-01', '2026-04-31', '2026-1-1', 'bad']) eq(v.dayFromIso(bad), null);
eq(v.dayToIso(isoDay('2028-02-29')), '2028-02-29');
const opts = v.deadlineOptions(Date.parse('2026-12-14T12:00:00Z'));
eq(v.dayToIso(opts.season.day), '2026-12-31');
eq(v.dayToIso(opts.revisit.day), '2026-12-20'); eq(opts.revisit.active, false);
eq(opts.revisit.spiritJa, ''); // 不把旧锚点先祖名沿用到未来周期。
eq(opts.group, null);
eq(Array.from(opts.days, ev => ev.name), ['分かち合いの日々', '聖なる星の日々']);
eq(Array.from(opts.days, ev => v.dayToIso(ev.day)), ['2026-12-17', '2027-01-07']);
eq(v.resolveDeadline({ deadline: 'days', event: '已结束活动' }, opts).name, '分かち合いの日々');
eq(v.resolveDeadline({ deadline: 'days', event: '聖なる星の日々' }, opts).name, '聖なる星の日々');
eq(v.resolveDeadline({ deadline: 'date', date: '' }, opts), null);
eq(v.resolveDeadline({ deadline: 'group' }, opts), null);
for (const [at, expected, active] of [
  ['2026-11-19T08:00:00Z', '2026-11-22', true],
  ['2026-12-21T07:59:59Z', '2026-12-20', true],
  ['2026-12-21T07:59:59.999Z', '2026-12-20', true],
  ['2026-12-21T08:00:00Z', '2027-01-03', false],
  ['2026-03-05T08:00:00Z', '2026-03-15', false],
  ['2026-11-01T07:00:00Z', '2026-11-08', false],
]) {
  const r = v.deadlineOptions(Date.parse(at)).revisit;
  eq(v.dayToIso(r.day), expected); eq(r.active, active);
  eq(new Date(r.day * 86400000).getUTCDay(), 0);
}
eq(Boolean(v.isGroupSchedule(schedule.REVISIT_SPIRIT_SCHEDULES[1])), false);
eq(Boolean(v.isGroupSchedule(schedule.REVISIT_SPIRIT_SCHEDULES[2])), true);
eq(v.dayToIso(v.deadlineOptions(Date.parse('2026-11-14T12:00:00Z')).group.day), '2026-11-26');
schedule.REVISIT_SPIRIT_SCHEDULES.push({ labelJa: '来訪する精霊団', start: '2026-12-22T00:00:00-08:00', end: '2026-12-29T00:00:00-08:00' });
eq(v.dayToIso(v.deadlineOptions(Date.parse('2026-12-14T12:00:00Z')).group.day), '2026-12-28');
eq(v.deadlineOptions(Date.parse('2026-12-29T08:00:00Z')).group, null);
schedule.REVISIT_SPIRIT_SCHEDULES.pop();
const recurring = schedule.REVISIT_SPIRIT_SCHEDULES[0];
const originalEnd = recurring.anchorEnd;
recurring.anchorEnd = '2026-11-23T00:00:00-08:00';
eq(v.dayToIso(v.deadlineOptions(Date.parse('2026-12-21T08:00:00Z')).revisit.day), '2027-01-03');
recurring.anchorEnd = originalEnd;
eq(v.resolveDeadline({ deadline: 'days', event: '分かち合いの日々' }, v.deadlineOptions(Date.parse('2026-12-18T08:00:00Z'))).name, '聖なる星の日々');
schedule.EVENT_SCHEDULE.push({ name: '自然の日々', start: '2027-02-01T00:00:00-08:00', end: '2027-02-15T00:00:00-08:00' });
eq(v.deadlineOptions(Date.parse('2026-12-14T12:00:00Z')).days.length, 2);
schedule.EVENT_SCHEDULE.pop();
await h.mount({ deadline: 'date', date: '2026-12-20', perDay: 15 });
eq(v.currentSettings().date, '2026-12-20'); eq(h.styles.size, 1);
h.click('revisit'); eq(JSON.parse(h.storage.get('profile:wishPlanSettings_v1')).deadline, 'revisit');
h.click('days', '聖なる星の日々');
eq(JSON.parse(h.storage.get('profile:wishPlanSettings_v1')).event, '聖なる星の日々');
has(h.root.innerHTML, /data-kind="days" aria-pressed="true" data-event="聖なる星の日々"/);
has(h.root.innerHTML, /data-kind="group" aria-pressed="false" disabled/);
has(h.root.innerHTML, /自动排期为国际服/); has(h.root.innerHTML, /国服请以国服公告为准/);
await h.mount({ deadline: 'unknown', date: '2026-02-29', perDay: -1 });
eq(v.currentSettings().deadline, 'season'); eq(v.currentSettings().date, ''); eq(v.currentSettings().perDay, 15);
eq(h.styles.size, 1);
h.click('date'); eq(v.currentSettings().date, '2026-12-31');
await h.mount({ deadline: 'days', event: '聖なる星の日々', perDay: 15 });
h.click('date'); eq(v.currentSettings().date, '2027-01-07');
// 实际render：15根今天攒够、累计30根次日完成；爱心与季之心分别计数。
const cat = { key: 'mask', name: 'マスク', nameEn: 'Mask' };
const rows = [15, 15].map((value, i) => ({ key: 'mask:' + i, cat, id: i, name: 'Item ' + i, cost: { type: 'candle', value } }));
rows.push({ key: 'mask:heart', cat, id: 'heart', name: 'Heart', cost: { type: 'heart', value: 5 } },
  { key: 'mask:season', cat, id: 'season', name: 'Season', cost: { type: 'seasonHeart', value: 3 } });
for (const lang of ['zh', 'ja', 'en']) {
  const x = lang === 'zh' ? h : await harness(lang);
  x.v.fixture({ deadline: 'date', date: '2026-12-14', perDay: 15 }, rows, x.container); x.v.render();
  has(x.root.innerHTML, /wp-row soon/); has(x.root.innerHTML, /wp-row late/);
  has(x.root.innerHTML, /id="wpSumSeasonHeart">3<\/b>/); has(x.root.innerHTML, /<b>30<\/b>/);
  has(x.root.innerHTML, /12(?:月|\/)15/);
  has(x.root.innerHTML, lang === 'zh' ? /今天可攒够/ : lang === 'ja' ? /今日のうちにそろいます/ : /15 more · today/);
  if (lang === 'ja') { assert.doesNotMatch(x.root.innerHTML, /季之心|持有|尚缺/); passed++; }
  x.at('2026-12-15T08:00:00Z'); x.v.render();
  has(x.root.innerHTML, lang === 'zh' ? /期限已过/ : lang === 'ja' ? /期限を過ぎています/ : /deadline has passed/);
  has(x.root.innerHTML, /<b>—<\/b>/);
  x.v.onChange({ target: { dataset: { cur: 'seasonHeart' }, value: '7' } });
  eq(JSON.parse(x.storage.get('profile:wishOwnCurrency')).seasonHeart, 7); x.v.unmount();
}
eq(Array.from(h.storage.keys()).sort(), ['profile:wishOwnCurrency', 'profile:wishPlanSettings_v1', 'sky_app_lang']);
console.log('wish-plan.test.mjs: ' + passed + ' assertions passed (TZ=' + (process.env.TZ || 'system') + ')');

