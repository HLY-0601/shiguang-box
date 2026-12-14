// node tests/sky-strings.test.mjs
// .strings の解析と検索（純関数部分）だけを検証する。取得・描画は対象外。
import assert from 'node:assert/strict';
import { parseStrings, searchStrings, STRING_LANGS } from '../features/sky-strings/sky-strings-view.js';

let passed = 0;
const eq = (a, b) => { assert.deepEqual(a, b); passed++; };

const sample = [
  '"candle_name" = "キャンドル";',
  '"heart_name" = "ハート";',
  '"quoted" = "彼は\\"光\\"と言った";',
  '"multiline" = "一行目\\n二行目";',
  '壊れた行は読み飛ばす',
  '"Candle_shop" = "キャンドル屋";',
  '',
].join('\n');
const map = parseStrings(sample);
eq(map.size, 5);
eq(map.get('candle_name'), 'キャンドル');
eq(map.get('quoted'), '彼は"光"と言った');
eq(map.get('multiline'), '一行目\n二行目');
eq(parseStrings('').size, 0);
eq(parseStrings(null).size, 0);

// 本文の部分一致（2件）
eq(searchStrings(map, 'キャンドル').map(h => h.id), ['candle_name', 'Candle_shop']);
// キー完全一致が先頭、大文字小文字を区別しない
eq(searchStrings(map, 'CANDLE_NAME').map(h => h.id)[0], 'candle_name');
// キー名の部分一致
eq(searchStrings(map, 'heart').map(h => h.id), ['heart_name']);
// 空・空白・不一致
eq(searchStrings(map, ''), []);
eq(searchStrings(map, '   '), []);
eq(searchStrings(map, '存在しない'), []);
// 上限
const big = new Map(Array.from({ length: 80 }, (_, i) => ['k' + i, '光 ' + i]));
eq(searchStrings(big, '光').length, 50);
eq(searchStrings(big, '光', 3).length, 3);
// 14言語そろっている
eq(STRING_LANGS.length, 14);
eq(new Set(STRING_LANGS.map(l => l[0])).size, 14);

console.log(`sky-strings: ${passed} assertions passed`);
