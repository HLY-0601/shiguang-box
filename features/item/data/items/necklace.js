/* necklace category item data, extracted verbatim from item/necklace.html's ITEMS_DATA.

   【並び順の約束】この配列の順番がそのまま一覧の表示順になる。
   1) 季節の吊坠（季卡终极礼物）は季節の古い順に並べる。前の季節の吊坠のすぐ後ろへ、
      新しい季節の吊坠を足していく（＝吊坠の並びは「前の季節で終わって、その次に新しい季節」）。
   2) 吊坠以外の季節アクセ・小物は、そのあとに季節順で続ける。
   3) 季節に属さない小物（コラボ・ロイヤリティクラブ・テスト服ショップなど）は配列の末尾へ置く。
   ── 現在の吊坠の末尾: … 嘉年华吊坠 → 致親愛的梵高吊坠 → 遥かなる真珠の吊坠 → 集いのペンダント
   ── 現在のリスト末尾: … 向日葵領結 → 集いの斥候ネックレス → テスト服のネックレス */
export const ITEMS = [

  // ── 汇聚季（Season of Gathering）· 图标来自 @Hung ǒyuan 素材包 ──


  // ── 测试服商店（Beta Shop）· 图标已清晰化 ──
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
{ id: 'necklace_001', img: 'assets/item-icons/1_gratitude-40c22e.webp', nameEn: "Gratitude Ultimate Pendant", name: '感謝のペンダント', nameZh: '感恩吊坠', event: '感謝の季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_002', img: 'assets/item-icons/2_lightseekers-59b1a2.webp', nameEn: "Lightseekers Ultimate Pendant", name: '光の探求者のペンダント', nameZh: '追光者吊坠', event: '光の探求者の季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_003', img: 'assets/item-icons/3_belonging-04507b.webp', nameEn: "Belonging Ultimate Pendant", name: '想いを編むペンダント', nameZh: '编织心意吊坠', event: '想いを編む季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_004', img: 'assets/item-icons/4_rhythm-43475e.webp', nameEn: "Rhythm Ultimate Pendant", name: 'リズムのペンダント', nameZh: '节奏吊坠', event: 'リズムが弾ける季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_005', img: 'assets/item-icons/5_enchantment-9e1012.webp', nameEn: "Enchantment Ultimate Pendant", name: '魔法のペンダント', nameZh: '魔法吊坠', event: '魔法の季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_006', img: 'assets/sky-icons/sanctuary-pendant.webp', nameEn: "Sanctuary Ultimate Pendant", name: '楽園のペンダント', nameZh: '乐园吊坠', event: '楽園の季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_007', img: 'assets/item-icons/7_prophecy-4d408b.webp', nameEn: "Prophecy Ultimate Pendant", name: '預言のペンダント', nameZh: '预言吊坠', event: '預言者の季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_008', img: 'assets/item-icons/8_dreams-7228d8.webp', nameEn: "Dreams Ultimate Pendant", name: '夢見のペンダント', nameZh: '筑梦吊坠', event: '夢かなう季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_009', img: 'assets/item-icons/9_assembly-e0a7ea.webp', nameEn: "Assembly Ultimate Pendant", name: '大樹のペンダント', nameZh: '大树吊坠', event: '大樹に集う季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_010', img: 'assets/item-icons/10_little_prince-11d0b8.webp', nameEn: "Little Prince Ultimate Pendant", name: '星の王子さまのペンダント', nameZh: '小王子吊坠', event: '星の王子さまの季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_011', img: 'assets/item-icons/11_flight-0fcda3.webp', nameEn: "Flight Ultimate Pendant", name: '羽ばたくペンダント', nameZh: '振翅吊坠', event: '羽ばたく季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_012', img: 'assets/sky-icons/abyss-necklace_012.webp', nameEn: "Abyss Ultimate Pendant", name: '深淵のペンダント', nameZh: '深渊吊坠', event: '深淵の季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_013', img: 'assets/item-icons/13_soperformance_logo-8c7ffc.webp', nameEn: "Performance Ultimate Pendant", name: '表現者たちのペンダント', nameZh: '表演者吊坠', event: '表現者たちの季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_014', img: 'assets/item-icons/14_soshattering-2a6028.webp', nameEn: "Shattering Ultimate Pendant", name: '砕ける闇のペンダント', nameZh: '碎暗吊坠', event: '砕ケル闇ノ季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_015', img: 'assets/item-icons/15_aurora-1cb5b8.webp', nameEn: "AURORA Ultimate Pendant", name: 'AURORAのペンダント', nameZh: 'AURORA 吊坠', event: 'AURORAの季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_016', img: 'assets/item-icons/16_soremembrance_logo-af69e0.webp', nameEn: "Remembrance Ultimate Pendant", name: '追慕のペンダント', nameZh: '追慕吊坠', event: '追慕の季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_017', img: 'assets/item-icons/17_sopassage_logo-b4f9fc.webp', nameEn: "Passage Ultimate Pendant", name: 'ならいのペンダント', nameZh: '礼习吊坠', event: 'ならいの季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_018', img: 'assets/item-icons/season_of_moments_icon-5e538c.webp', nameEn: "Moments Ultimate Pendant", name: '瞬きのペンダント', nameZh: '瞬间吊坠', event: '瞬きの季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_019', img: 'assets/item-icons/season_of_revival_icon-f9c22c.webp', nameEn: "Revival Ultimate Pendant", name: '復古のペンダント', nameZh: '复古吊坠', event: '復古の季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_020', img: 'assets/item-icons/season_of_the_nine_colored_deer_icon-7bfa7e.webp', nameEn: "Nine-Colored Deer Ultimate Pendant", name: '九色の鹿のペンダント', nameZh: '九色鹿吊坠', event: '九色の鹿の季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_021', img: 'assets/item-icons/season_of_nesting_icon-23298a.webp', nameEn: "Nesting Ultimate Pendant", name: '巣づくりのペンダント', nameZh: '筑巢吊坠', event: '巣づくりの季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_022', img: 'assets/item-icons/season_of_duets_icon-d8ae61.webp', nameEn: "Duets Ultimate Pendant", name: '音色のペンダント', nameZh: '音色吊坠', event: '重なる音色の季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_023', img: 'assets/item-icons/season_of_moomin_icon-36349a.webp', nameEn: "Moomin Ultimate Pendant", name: 'ムーミンのペンダント', nameZh: '姆明吊坠', event: 'ムーミンの季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_024', img: 'assets/item-icons/season_of_radiance_icon-2176c4.webp', nameEn: "Radiance Ultimate Pendant", name: '光に染まるペンダント', nameZh: '染光吊坠', event: '光に染まる季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_025', img: 'assets/item-icons/season_of_blue_bird_icon-a2ce93.webp', nameEn: "Blue Bird Ultimate Pendant", name: '青い鳥のペンダント', nameZh: '青鸟吊坠', event: '青い鳥の季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_026', img: 'assets/item-icons/season_of_the_two_embers_icon-0e2785.webp', nameEn: "Two Embers Part 1 Ultimate Pendant", name: 'ふたつの灯火　前編ペンダント', nameZh: '双灯前篇吊坠', event: 'ふたつの灯火の季節　前編', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_027', img: 'assets/item-icons/season_of_migration_icon-eefe0b.webp', nameEn: "Migration Ultimate Pendant", name: '渡りのペンダント', nameZh: '迁徙吊坠', event: '渡りの季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_028', img: 'assets/item-icons/season_of_lightmending_icon-32590c.webp', nameEn: "Lightmending Ultimate Pendant", name: '光の修繕者のペンダント', nameZh: '补光者吊坠', event: '光の修繕者の季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_029', img: 'assets/item-icons/season_of_carnival_icon-47dc40.webp', nameEn: "Carnival Ultimate Pendant", name: 'カーニバルのペンダント', nameZh: '嘉年华吊坠', event: 'カーニバルの季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_029b', img: 'assets/item-icons/dear_van_gogh_icon-1af6ee.webp', nameEn: "Dear Van Gogh Ultimate Pendant", name: '親愛なるファン・ゴッホへ　ペンダント', nameZh: '致亲爱的梵高吊坠', event: '親愛なるファン・ゴッホへ', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_061', img: 'assets/items-extra/pearl-pendant.png', nameEn: "Pearl Ultimate Pendant", name: '遥かなる真珠のペンダント', nameZh: '遥远珍珠吊坠', event: '遥かなる真珠の季節', cost: 'premium', dye: false, noReprint: true },
  {id: "gathering_pass", img: "assets/items-extra/gathering-pendant.webp", nameEn: "Gathering Ultimate Pendant (Season Pass)", name: "集いのペンダント（シーズンパス）", nameZh: "汇聚季季卡项链（汇聚吊坠）", event: "集いの季節", cost: "premium", dye: false, noReprint: true, src: "season-gathering" },
    { id: 'necklace_030', img: 'assets/item-icons/icon_pendant_bowtie-f4a16b.webp', nameEn: "Hiking Grouch Neck Accessory", name: 'ハイキングする気むずかし屋　ネックレス', nameZh: '徒步的坏脾气项链', event: '楽園の季節', cost: 'free', dye: false, noReprint: false },
  { id: 'necklace_031', img: 'assets/item-icons/icon_pendant_little_prince_neckerchief-adb54c.webp', nameEn: "Star Collector Neck Accessory", name: '星の収集家 ネックレス', nameZh: '星辰收藏家项链', event: '星の王子さまの季節', cost: 'free', dye: false, noReprint: false },
  { id: 'necklace_032', img: 'assets/item-icons/icon_season_of_flight_neckpiece_talented_builder-0bcc17.webp', nameEn: "Talented Builder Neck Accessory", name: '腕利きの工匠 ネックレス', nameZh: '能工巧匠项链', event: '羽ばたく季節', cost: 'free', dye: false, noReprint: false },
  { id: 'necklace_033', img: 'assets/item-icons/soshattering_dark_crab_neck_accessory_icon_morybel_0146-4e7c74.webp', nameEn: "Ancient Darkness Neck Accessory", name: '万古の闇 ネックレス', nameZh: '万古之暗项链', event: '砕ケル闇ノ季節', cost: 'free', dye: false, noReprint: false },
  { id: 'necklace_034', img: 'assets/item-icons/crab_accessory_icon_star-d03247.webp', nameEn: "Crab Plush Pin Keychain - Classic", name: '闇の蟹ぬいぐるみバッジ', nameZh: '暗蟹玩偶挂件', event: 'That Sky Shop', cost: 'premium', dye: false, noReprint: false },
  { id: 'necklace_035', img: 'assets/item-icons/crab_accessory_special_i_icon_star-c80aec.webp', nameEn: "Crab Plush Pin Keychain - Special Edition I", name: '闇の蟹ぬいぐるみバッジリボン', nameZh: '暗蟹玩偶挂件·缎带版', event: 'That Sky Shop', cost: 'premium', dye: false, noReprint: false },
  { id: 'necklace_036', img: 'assets/item-icons/soremembrance_pleading_child_necklace_icon_morybel_0146-91d4b8.webp', nameEn: "Pleading Child Neck Accessory", name: '懇願する幼子 ネックレス', nameZh: '恳求的孩子项链', event: '追慕の季節', cost: 'free', dye: true, noReprint: false },
  { id: 'necklace_037', img: 'assets/item-icons/soremembrance_ultimate_gift_sash_icon_morybel_0146-44fcf6.webp', nameEn: "Remembrance Ultimate Neck Accessory", name: '追慕のネックレス', nameZh: '追慕项链', event: '追慕の季節', cost: 'premium', dye: true, noReprint: true },
  { id: 'necklace_038', img: 'assets/item-icons/passage_oddball_outcast_neck_accessory_icon_morybel_0146-d176da.webp', nameEn: "Oddball Outcast Neck Accessory", name: '風変わりなひとり好き ネックレス', nameZh: '古怪的独行侠项链', event: 'ならいの季節', cost: 'free', dye: false, noReprint: false },
  { id: 'necklace_039', img: 'assets/item-icons/sense_of_self_neck_accessory_icon-05da94.webp', nameEn: "Sense of Self Neck Accessory", name: '自己の確立 ネックレス', nameZh: '自我确立项链', event: 'ムーミンの季節', cost: 'free', dye: false, noReprint: false },
  { id: 'necklace_040', img: 'assets/item-icons/hattifattener_shoulder_buddy_icon-5c482c.webp', nameEn: "Hattifattener Shoulder Buddy", name: '肩乗りニョロニョロ', nameZh: '肩上小精灵', event: 'ムーミンの季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_041', img: 'assets/item-icons/comfort_of_kindness_neck_accessory_icon-b9249f.webp', nameEn: "Comfort of Kindness Neck Accessory", name: '慈愛の安らぎ ネックレス', nameZh: '慈爱的安宁项链', event: 'ムーミンの季節', cost: 'free', dye: false, noReprint: false },
  { id: 'necklace_042', img: 'assets/item-icons/roving_snufkin_scarf_icon-972f16.webp', nameEn: "Roving Snufkin Scarf", name: 'スナフキンのスカーフ', nameZh: '史力奇围巾', event: 'ムーミンの季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_043', img: 'assets/item-icons/inspiration_of_inclusion_neck_accessory_icon-5c46c6.webp', nameEn: "Inspiration of Inclusion Neck Accessory", name: '包容力の源 ネックレス', nameZh: '包容之源项链', event: 'ムーミンの季節', cost: 'free', dye: false, noReprint: false },
  { id: 'necklace_044', img: 'assets/item-icons/carnival_juggler_neck_accessory_icon-2e5b35.webp', nameEn: "Carnival Juggler Neck Accessory", name: 'カーニバルの曲芸師 ネックレス', nameZh: '嘉年华杂技师项链', event: 'カーニバルの季節', cost: 'free', dye: true, noReprint: false },
  { id: 'necklace_044b', img: '/shiguang-box/assets/collab/starry-scarf.png', nameEn: "Starry Night's Scarf", name: '星月夜の外套', nameZh: '星月夜围巾', event: '親愛なるファン・ゴッホへ', cost: 'premium', dye: true, noReprint: false },
  { id: 'necklace_045', img: 'assets/item-icons/days_of_love_neck_bow_icon_morybel_0146-ea716d.webp', nameEn: "Days of Love Classy Cravat", name: '愛しみの装いクラバット', nameZh: '爱怜典雅领巾', event: '愛しみの日々', cost: 'premium', dye: false, noReprint: false },
  { id: 'necklace_046', img: 'assets/item-icons/icon_pendant_shell_pendant-e4dd2f.webp', nameEn: "Ocean Necklace", name: 'オーシャンネックレス', nameZh: '海洋项链', event: '自然の日々', cost: 'premium', dye: true, noReprint: false },
  { id: 'necklace_047', img: 'assets/item-icons/days_of_nature_2022_turtle_accessory_icon_morybel_0146-f8b058.webp', nameEn: "Nature Turtle Accessory", name: '自然のウミガメアクセサリー', nameZh: '自然海龟挂饰', event: '自然の日々', cost: 'premium', dye: false, noReprint: false },
  { id: 'necklace_048', img: 'assets/item-icons/ocean_blue_scarf_icon-23f262.webp', nameEn: "Nature Wave Scarf", name: 'オーシャン・ブルースカーフ', nameZh: '海洋蓝围巾', event: '自然の日々', cost: 'free', dye: true, noReprint: false },
  { id: 'necklace_049', img: 'assets/item-icons/days_of_sunlight_jellyfish_neck_accessory_morybel_0146-011bcb.webp', nameEn: "Jelly Shoulder Buddy", name: '陽光の肩乗り海月', nameZh: '阳光肩上水母', event: '陽光の日々', cost: 'premium', dye: false, noReprint: false },
  { id: 'necklace_049b', img: '/shiguang-box/assets/collab/feline-necklace.png', nameEn: "Mischief Feline Friend", name: 'いたずら肩乗り猫', nameZh: '顽皮肩猫', event: 'いたずらな日々', cost: 'premium', dye: false, noReprint: false },
  { id: 'necklace_050', img: 'assets/item-icons/style_dapper_necktie_icon-346d34.webp', nameEn: "Style Dapper Necktie", name: 'お洒落スタイリッシュタイ', nameZh: '时尚领带', event: 'お洒落な日々', cost: 'premium', dye: false, noReprint: false },
  { id: 'necklace_051', img: 'assets/item-icons/icon_pendant_holly_pendant-a77e62.webp', nameEn: "Feast Necktie", name: '聖なる木の葉タイ', nameZh: '宴会叶纹领带', event: '聖なる星の日々', cost: 'free', dye: false, noReprint: false },
  { id: 'necklace_052', img: 'assets/item-icons/days_of_feast_scarf_icon-48ca0c.webp', nameEn: "Winter Feast Scarf", name: '冬編むマフラー', nameZh: '冬织围巾', event: '聖なる星の日々', cost: 'free', dye: true, noReprint: false },
  { id: 'necklace_053', img: 'assets/item-icons/feast_scarf_icon_star-c0b04c.webp', nameEn: "Transparent Winter Feast Scarf", name: '冬編むマフラー', nameZh: '冬织透明围巾', event: 'That Sky Shop', cost: 'premium', dye: false, noReprint: false },
  { id: 'necklace_054', img: 'assets/item-icons/cinnamoroll_pop_up_cafe_bowtie_icon-1d132d.webp', nameEn: "Cinnamoroll Pop-Up Cafe Bowtie", name: 'シナモロール蝶ネクタイ', nameZh: '玉桂狗领结', event: 'もくもくカフェ', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_055', img: 'assets/item-icons/treasure_mate_companion_necklace_icon-2422cc.webp', nameEn: "Treasure Mate Companion", name: '宝探しの相棒', nameZh: '寻宝伙伴', event: '宝探しの日々', cost: 'premium', dye: false, noReprint: false },
  { id: 'necklace_056', img: 'assets/item-icons/moomintroll_tail_accessory_icon-19528b.webp', nameEn: "Moomintroll Tail", name: 'ムーミントロールのしっぽ', nameZh: '姆明尾巴', event: 'ムーミンの季節', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_057', img: 'assets/item-icons/vestige_of_dark_dragon_tail_icon-32594b.webp', nameEn: "Vestige of Dark Dragons Tail", name: '暗黒竜の痕跡', nameZh: '暗黑龙的痕迹·尾', event: 'ふたつの灯火の季節　前編', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_058', img: 'assets/item-icons/spirited_manatee_tail_icon-08df82.webp', nameEn: "Spirited Manatee Tail", name: '元気いっぱいマナティパック', nameZh: '活力海牛尾巴', event: 'ふたつの灯火の季節　前編', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_059', img: 'assets/item-icons/days_of_mischief_feline_accessory_tail_icon-1146ad.webp', nameEn: "Mischief Feline Tail Accessory", name: '猫ねこしっぽアクセサリー', nameZh: '顽皮猫尾挂饰', event: 'いたずらな日々', cost: 'premium', dye: true, noReprint: false },
  { id: 'necklace_060', img: 'assets/item-icons/moonlight_bunny_tail_icon-63327e.webp', nameEn: "Moonlight Tufted Tail Accessory", name: '月灯りしっぽアクセサリー', nameZh: '月光绒尾挂饰', event: '月灯りの日々', cost: 'free', dye: false, noReprint: false },
  // ── お洒落な日々（テスト版） ──
  { id: 'necklace_062', img: '/shiguang-box/assets/fashion-day/bow-tie.png', nameEn: "Style Bow Tie", name: 'スタイル　リボンタイ', nameZh: '时尚蝴蝶结领结', event: 'お洒落な日々', cost: 'free', dye: true, noReprint: false },
  { id: 'necklace_063', img: '/shiguang-box/assets/fashion-day/necklace.png', nameEn: "Style Necklace", name: 'スタイル　ネックレス', nameZh: '时尚项链', event: 'お洒落な日々', cost: 'free', dye: false, noReprint: false },
  // ── 聖なる星の日々 2026（テスト版） ──
  { id: 'necklace_065', img: '/shiguang-box/assets/kfc/necklace.png', nameEn: "KFC Collab Bow Tie", name: 'ケンタッキーコラボ　タイ', nameZh: '肯德基联名领结', event: 'ケンタッキーコラボ', cost: 'premium', dye: false, noReprint: true },
  { id: 'necklace_066', img: '/shiguang-box/assets/collab/bird-shoulder-strap.png', nameEn: "Bird Shoulder Strap", name: '飛鳥の肩帯', nameZh: '飞鸟肩带', event: '七夕節（国服・限定）', cost: 'premium', dye: false, noReprint: false },
  { id: 'necklace_076', img: 'assets/items-extra/sunflower-neck-tie.webp', nameEn: "Sunflower Neck Tie", name: 'ひまわりクロスタイ', nameZh: '向日葵领结', event: 'ロイヤリティクラブ', cost: 'premium', dye: true, noReprint: false },

  // ── リスト末尾：季節に属さない小物（吊坠は上の季節順の中に置く） ──
  {id: "gathering_013", img: "assets/season-gathering/scout_necklace.webp", nameEn: "Fiery Chuckling Scout · Necklace", name: "项链", nameZh: "火爆轻笑斥候项链", event: "集いの季節", cost: "", dye: false, noReprint: false, src: "season-gathering", dark: true },
  {id: "beta_008", img: "assets/beta-shop/necklace.webp", nameEn: "Necklace", name: "", nameZh: "领带项链", event: "", cost: "", dye: false, noReprint: false, src: "beta-shop", dark: false },
  { id: 'necklace_067', img: 'assets/items-extra/feast-wreath.webp', nameEn: "Feast Wreath", name: '聖なる花の輪', nameZh: '盛宴花环', event: '聖なる星の日々' },
];
