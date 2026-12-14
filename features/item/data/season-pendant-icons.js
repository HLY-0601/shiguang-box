/* ================================================================
   season-pendant-icons.js — 季節ペンダントのアイコン画像

   item/profiles.js の SEASON_PENDANT_ICON / seasonPendantIconHtml を移植
   （necklaceカテゴリのペンダントのimgと同じ画像を、季節名で引けるようにした
   もの）。コスト集計の季節見出しなど、「季節名」を表示する場所で、汎用の
   線アイコンの代わりにその季節の実際のペンダント画像を小さな丸アイコンとして
   出すために使う。対応する季節が無い場合（日々イベント等）は線アイコンに
   フォールバックする。
   ================================================================ */

export const SEASON_PENDANT_ICON = {
  '感謝の季節': 'assets/item-icons/1_gratitude-e4b46d.webp',
  '光の探求者の季節': 'assets/item-icons/2_lightseekers-1d1505.webp',
  '想いを編む季節': 'assets/item-icons/3_belonging-497c5c.webp',
  'リズムが弾ける季節': 'assets/item-icons/4_rhythm-072126.webp',
  '魔法の季節': 'assets/item-icons/5_enchantment-01c9ce.webp',
  '楽園の季節': 'assets/item-icons/6_sanctuary-017788.webp',
  '預言者の季節': 'assets/item-icons/7_prophecy-df252d.webp',
  '夢かなう季節': 'assets/item-icons/8_dreams-8cc470.webp',
  '大樹に集う季節': 'assets/item-icons/9_assembly-95444a.webp',
  '星の王子さまの季節': 'assets/item-icons/10_little_prince-3548d9.webp',
  '羽ばたく季節': 'assets/item-icons/11_flight-5817a8.webp',
  '深淵の季節': 'assets/item-icons/season_of_abyss_icon-ff5e0c.webp',
  '表現者たちの季節': 'assets/item-icons/13_soperformance_logo-db3db4.webp',
  '砕ケル闇ノ季節': 'assets/item-icons/14_soshattering-19a75c.webp',
  'AURORAの季節': 'assets/item-icons/15_aurora-9295de.webp',
  '追慕の季節': 'assets/item-icons/16_soremembrance_logo-94d475.webp',
  'ならいの季節': 'assets/item-icons/17_sopassage_logo-86d35e.webp',
  '瞬きの季節': 'assets/item-icons/season_of_moments_icon-e47e27.webp',
  '復古の季節': 'assets/item-icons/season_of_revival_icon-22dfd0.webp',
  '九色の鹿の季節': 'assets/item-icons/season_of_the_nine_colored_deer_icon-eb711d.webp',
  '巣づくりの季節': 'assets/item-icons/season_of_nesting_icon-4b8fb6.webp',
  '重なる音色の季節': 'assets/item-icons/season_of_duets_icon-ed7dce.webp',
  'ムーミンの季節': 'assets/item-icons/season_of_moomin_icon-681883.webp',
  '光に染まる季節': 'assets/item-icons/season_of_radiance_icon-b0fbb3.webp',
  '青い鳥の季節': 'assets/item-icons/season_of_blue_bird_icon-19bbda.webp',
  'ふたつの灯火の季節　前編': 'assets/item-icons/season_of_the_two_embers_icon-7ea618.webp',
  '渡りの季節': 'assets/item-icons/season_of_migration_icon-7d15de.webp',
  '光の修繕者の季節': 'assets/item-icons/season_of_lightmending_icon-b1c49d.webp',
  'カーニバルの季節': 'assets/item-icons/season_of_carnival_icon-a4391d.webp',
  '親愛なるファン・ゴッホへ': 'assets/item-icons/dear_van_gogh_icon-498e95.webp',
  '遥かなる真珠の季節': 'assets/item-icons/season_of_pearl_icon-dc1aa9.webp',
};
// 季節名からその季節のペンダント画像を小さな丸アイコンとして返す。対応する季節が無い場合
// （日々イベント等）は従来通り線アイコン（fallbackSymbolId）にフォールバックする。
export function seasonPendantIconHtml(seasonName, size, fallbackSymbolId) {
  const url = SEASON_PENDANT_ICON[seasonName];
  if (!url) return `<svg class="inline-icon" width="${size}" height="${size}"><use href="#${fallbackSymbolId}"/></svg>`;
  const fallbackSvg = `<svg class=&quot;inline-icon&quot; width=&quot;${size}&quot; height=&quot;${size}&quot;><use href=&quot;#${fallbackSymbolId}&quot;/></svg>`;
  return `<img src="${url}" alt="" loading="lazy" referrerpolicy="no-referrer" width="${size}" height="${size}" style="border-radius:50%;object-fit:cover;vertical-align:-${Math.round(size*0.2)}px;flex-shrink:0;display:inline-block;" onerror="this.outerHTML='${fallbackSvg}'">`;
}
