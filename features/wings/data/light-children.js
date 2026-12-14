/* ================================================================
   光の子（Children of Light）リスト — 全124体、地方 → 場所 → 個別の階層
   （天空の1体は転生ボーナスと重複するため除外）。各1体につき光の翼1枚
   （星のキャンドル不要）。
   移植元: wings/index.html 内 LIGHT_CHILDREN（2158-2558行目）を
   byte-for-byteそのまま抽出したもの。
   Sources: JP wiki https://sky-children-of-the-light.fandom.com/ja/wiki/%E5%85%89%E3%81%AE%E5%AD%90
            EN wiki https://sky-children-of-the-light.fandom.com/wiki/Children_of_Light (used only to fill one gap noted below)
   NOTE: isle_10 (孤島 光の子10) does not appear on the JP wiki page's content section (only 9 of 10
   Isle children are documented there). Its label/id were constructed to match the JP page's own
   numbering convention, and its image was sourced from the EN wiki page instead (a far/wide shot,
   no close-up exists there either).
   ================================================================ */
export const LIGHT_CHILDREN = [
  {
    realm: { ja: '花鳥郷', en: 'Aviary Village' },
    areas: [
      {
        area: { ja: 'さすらいカーニバル', en: 'Wandering Carnival' },
        children: [
          { id: 'aviary_1', label: '花鳥郷 光の子1', img: 'assets/item-icons/carnival_winged_light_1-be3948.webp' },
          { id: 'aviary_2', label: '花鳥郷 光の子2', img: 'assets/item-icons/carnival_winged_light_2-bc2e4d.webp' },
        ]
      }
    ]
  },
  {
    realm: { ja: '孤島', en: 'Isle of Dawn' },
    areas: [
      {
        area: { ja: '孤島台地（砂丘）', en: 'Isle Plateau (Sand Dunes)' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'isle_1', label: '孤島 光の子1', img: 'assets/item-icons/img_5816-77ca98.webp' },
          { id: 'isle_2', label: '孤島 光の子2', img: 'assets/item-icons/starisle01-73a98c.webp' },
          { id: 'isle_3', label: '孤島 光の子3', img: 'assets/item-icons/starisle04-c03ed1.webp' },
          { id: 'isle_4', label: '孤島 光の子4', img: 'assets/item-icons/starisle03-c77d56.webp' },
          { id: 'isle_10', label: '孤島 光の子10', img: 'assets/item-icons/migration_wingedlight_in_isle-004ab6.webp' },
        ]
      },
      {
        area: { ja: '孤島の見晴らし台（蝶々の洞窟）', en: 'Isle Overlook (Butterfly Cave)' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'isle_5', label: '孤島 光の子5', img: 'assets/item-icons/img_5445-f8416c.webp' },
        ]
      },
      {
        area: { ja: '預言者の石窟', en: 'Cave of Prophecies' },
        children: [
          { id: 'isle_6', label: '孤島 光の子6', img: 'assets/item-icons/wl_water_trial-763408.webp' },
          { id: 'isle_7', label: '孤島 光の子7', img: 'assets/item-icons/trial_of_earth_wl-f27e66.webp' },
          { id: 'isle_8', label: '孤島 光の子8', img: 'assets/item-icons/air_wl-531ab6.webp' },
          { id: 'isle_9', label: '孤島 光の子9', img: 'assets/item-icons/trial_of_fire_wl-1b8d58.webp' },
        ]
      }
    ]
  },
  {
    realm: { ja: '草原', en: 'Prairie' },
    areas: [
      {
        area: { ja: '蝶々の住処', en: 'Butterfly Fields' },
        children: [
          { id: 'prairie_1', label: '草原 光の子1', img: 'assets/item-icons/butterflyfieldsstar3far-a3f785.webp' },
          { id: 'prairie_2', label: '草原 光の子2', img: 'assets/item-icons/starprairie01-328563.webp' },
          { id: 'prairie_3', label: '草原 光の子3', img: 'assets/item-icons/starprairie02-f1e1b7.webp' },
        ]
      },
      {
        area: { ja: '草原の村', en: 'Prairie Village' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'prairie_4', label: '草原 光の子4', img: 'assets/item-icons/starprairie06-8cde5c.webp' },
          { id: 'prairie_5', label: '草原 光の子5', img: 'assets/item-icons/starprairie07-dc612a.webp' },
          { id: 'prairie_6', label: '草原 光の子6', img: 'assets/item-icons/starprairie08-b75fd5.webp' },
        ]
      },
      {
        area: { ja: '草原高地（8人エレベーター）', en: 'Prairie Highlands (8-Player Elevator)' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'prairie_7', label: '草原 光の子7', img: 'assets/item-icons/8playerpuzzlestar-318672.webp' },
        ]
      },
      {
        area: { ja: '草原の神殿', en: 'Prairie Temple' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'prairie_8', label: '草原 光の子8', img: 'assets/item-icons/starprairie011-55e909.webp' },
          { id: 'prairie_9', label: '草原 光の子9', img: 'assets/item-icons/starprairie012-c2d546.webp' },
        ]
      },
      {
        area: { ja: '草原の洞窟', en: 'Prairie Caves' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'prairie_10', label: '草原 光の子10', img: 'assets/item-icons/starprairie09-338411.webp' },
          { id: 'prairie_11', label: '草原 光の子11', img: 'assets/item-icons/starprairie010-04ac4d.webp' },
        ]
      },
      {
        area: { ja: '鳥の巣（鳥の塔）', en: 'Bird Nest (Bird Tower)' },
        children: [
          { id: 'prairie_12', label: '草原 光の子12', img: 'assets/item-icons/starprairie4-2dc76b.webp' },
          { id: 'prairie_13', label: '草原 光の子13', img: 'assets/item-icons/starprairie5-3fb2dc.webp' },
        ]
      },
      {
        area: { ja: '楽園の島々', en: 'Sanctuary Islands' },
        children: [
          { id: 'prairie_14', label: '草原 光の子14', img: 'assets/item-icons/prairie_sanctuary_wl1-34c084.webp' },
          { id: 'prairie_15', label: '草原 光の子15', img: 'assets/item-icons/prairie_sanctuary_wl2-a6d817.webp' },
          { id: 'prairie_16', label: '草原 光の子16', img: 'assets/item-icons/prairie_sanctuary_wl3-b84ab4.webp' },
          { id: 'prairie_17', label: '草原 光の子17', img: 'assets/item-icons/prairie_sanctuary_wl4-b93b34.webp' },
          { id: 'prairie_18', label: '草原 光の子18', img: 'assets/item-icons/prairie_sanctuary_wl5-0f85b5.webp' },
          { id: 'prairie_19', label: '草原 光の子19', img: 'assets/item-icons/prairie_sanctuary_wl6-2d24c4.webp' },
          { id: 'prairie_20', label: '草原 光の子20', img: 'assets/item-icons/prairie_sanctuary_wl7-9abeb9.webp' },
          { id: 'prairie_21', label: '草原 光の子21', img: 'assets/item-icons/prairie_sanctuary_wl8-383b32.webp' },
        ]
      },
      {
        area: { ja: '草原連峰', en: 'Prairie Peaks' },
        children: [
          { id: 'prairie_22', label: '草原 光の子22', img: 'assets/item-icons/prairie_peaks_wl1-85937a.webp' },
          { id: 'prairie_23', label: '草原 光の子23', img: 'assets/item-icons/prairie_peaks_wl3-393228.webp' },
          { id: 'prairie_24', label: '草原 光の子24', img: 'assets/item-icons/prairie_peaks_wl2-b8d057.webp' },
        ]
      }
    ]
  },
  {
    realm: { ja: '雨林', en: 'Forest' },
    areas: [
      {
        area: { ja: '雨林の前庭（雨林の開拓地）', en: 'Forest Entrance (Forest Clearing)' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'forest_1', label: '雨林 光の子1', img: 'assets/item-icons/starforest01-6cfd98.webp' },
          { id: 'forest_2', label: '雨林 光の子2', img: 'assets/item-icons/starforest02-925958.webp' },
        ]
      },
      {
        area: { ja: '雨林の小川', en: 'Forest Brook' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'forest_3', label: '雨林 光の子3', img: 'assets/item-icons/starforest03-83bde3.webp' },
          { id: 'forest_4', label: '雨林 光の子4', img: 'assets/item-icons/starforest04-655e93.webp' },
          { id: 'forest_5', label: '雨林 光の子5', img: 'assets/item-icons/starforest05-7c29ba.webp' },
          { id: 'forest_6', label: '雨林 光の子6', img: 'assets/item-icons/starforest06-8dbc90.webp' },
        ]
      },
      {
        area: { ja: '雨林の墓場', en: 'Forest Graveyard' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'forest_7', label: '雨林 光の子7', img: 'assets/item-icons/starforest010-1a31cb.webp' },
          { id: 'forest_8', label: '雨林 光の子8', img: 'assets/item-icons/starforest09-0245d6.webp' },
          { id: 'forest_9', label: '雨林 光の子9', img: 'assets/item-icons/starforest011-6dae51.webp' },
        ]
      },
      {
        area: { ja: '高台広場（雨の途切れる地）', en: 'Elevated Clearing (Sunny Spell)' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'forest_10', label: '雨林 光の子10', img: 'assets/item-icons/starforest07-ebc494.webp' },
          { id: 'forest_11', label: '雨林 光の子11', img: 'assets/item-icons/starforest08-529577.webp' },
        ]
      },
      {
        area: { ja: '青い鳥劇場', en: 'Blue Bird Theater' },
        children: [
          { id: 'forest_12', label: '雨林 光の子12', img: 'assets/item-icons/blue_bird_winged_light_location-c8987e.webp' },
        ]
      },
      {
        area: { ja: '雨林の大空洞（雨林の地下洞）', en: 'Forest Cavern (Forest Underground Cave)' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'forest_13', label: '雨林 光の子13', img: 'assets/item-icons/caverns_star1-b1b32a.webp' },
          { id: 'forest_14', label: '雨林 光の子14', img: 'assets/item-icons/caverns_star3-304280.webp' },
          { id: 'forest_15', label: '雨林 光の子15', img: 'assets/item-icons/caverns_star2-c2ecd4.webp' },
          { id: 'forest_16', label: '雨林 光の子16', img: 'assets/item-icons/caverns_star4-82d38d.webp' },
        ]
      },
      {
        area: { ja: '聖なる池（雨林の端）', en: 'Sacred Pond (Edge of the Forest)' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'forest_17', label: '雨林 光の子17', img: 'assets/item-icons/starforest012-36a10b.webp' },
        ]
      },
      {
        area: { ja: 'ツリーハウス', en: 'Treehouse' },
        children: [
          { id: 'forest_18', label: '雨林 光の子18', img: 'assets/item-icons/soa_winglight_2-da8a53.webp' },
          { id: 'forest_19', label: '雨林 光の子19', img: 'assets/item-icons/soa_winglight_1-d8e84d.webp' },
        ]
      },
      {
        area: { ja: '風の街道', en: 'Wind Paths' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'forest_20', label: '雨林 光の子20', img: 'assets/item-icons/sof_winglight_1-5b1244.webp' },
          { id: 'forest_21', label: '雨林 光の子21', img: 'assets/item-icons/migration_wingedlight_in_windpath-63e89c.webp' },
        ]
      }
    ]
  },
  {
    realm: { ja: '峡谷', en: 'Valley' },
    areas: [
      {
        area: { ja: '凍った湖（アイスリンク）', en: 'Frozen Lake (Ice Rink)' },
        children: [
          { id: 'valley_1', label: '峡谷 光の子1', img: 'assets/item-icons/starvalley01-6c5f41.webp' },
          { id: 'valley_2', label: '峡谷 光の子2', img: 'assets/item-icons/starvalley02-f43d9f.webp' },
          { id: 'valley_3', label: '峡谷 光の子3', img: 'assets/item-icons/starvalley03-b1c7f9.webp' },
        ]
      },
      {
        area: { ja: '峡谷の陸通り（陸のレース）', en: 'Valley Passage (Land Race)' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'valley_4', label: '峡谷 光の子4', img: 'assets/item-icons/starvalley09-553f0a.webp' },
        ]
      },
      {
        area: { ja: '城塞都市', en: 'Citadel' },
        children: [
          { id: 'valley_5', label: '峡谷 光の子5', img: 'assets/item-icons/starvalley04-76633b.webp' },
          { id: 'valley_6', label: '峡谷 光の子6', img: 'assets/item-icons/starvalley05-4a86d0.webp' },
        ]
      },
      {
        area: { ja: '峡谷の空通り（空のレース）', en: 'Valley Skyway (Sky Race)' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'valley_7', label: '峡谷 光の子7', img: 'assets/item-icons/starvalley06-17438a.webp' },
          { id: 'valley_8', label: '峡谷 光の子8', img: 'assets/item-icons/starvalley07-0ab67f.webp' },
        ]
      },
      {
        area: { ja: '円形劇場', en: 'Coliseum' },
        children: [
          { id: 'valley_9', label: '峡谷 光の子9', img: 'assets/item-icons/starvalley08-594c2c.webp' },
          { id: 'valley_10', label: '峡谷 光の子10', img: 'assets/item-icons/screenshot_20201223_184359_sky-ef73ed.webp' },
        ]
      },
      {
        area: { ja: '峡谷の神殿', en: 'Valley Temple' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'valley_11', label: '峡谷 光の子11', img: 'assets/item-icons/temple_wl_11-4c02ad.webp' },
        ]
      },
      {
        area: { ja: '夢見の町', en: 'Village of Dreams' },
        children: [
          { id: 'valley_12', label: '峡谷 光の子12', img: 'assets/item-icons/sky_20210105_115647-e5ebfe.webp' },
          { id: 'valley_13', label: '峡谷 光の子13', img: 'assets/item-icons/valley_wl_13-497b1d.webp' },
          { id: 'valley_14', label: '峡谷 光の子14', img: 'assets/item-icons/wl_14-f656ad.webp' },
        ]
      },
      {
        area: { ja: '隠者の峠', en: 'Hermit Valley' },
        children: [
          { id: 'valley_15', label: '峡谷 光の子15', img: 'assets/item-icons/winglight4-a2448e.webp' },
          { id: 'valley_16', label: '峡谷 光の子16', img: 'assets/item-icons/hermit_valley_wl_16-fe196f.webp' },
        ]
      },
      {
        area: { ja: '夢見の劇場', en: 'Dream Theater' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'valley_17', label: '峡谷 光の子17', img: 'assets/item-icons/season_of_performance_wingedlight-bcdbb0.webp' },
        ]
      }
    ]
  },
  {
    realm: { ja: '捨てられた地', en: 'Wasteland' },
    areas: [
      {
        area: { ja: '外郭（倒壊した祠）', en: 'Outer Wall (Collapsed Shrine)' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'wasteland_1', label: '捨てられた地 光の子1', img: 'assets/item-icons/starwasteland01-9ea184.webp' },
          { id: 'wasteland_2', label: '捨てられた地 光の子2', img: 'assets/item-icons/starwasteland02-7722fc.webp' },
        ]
      },
      {
        area: { ja: '墓所', en: 'Graveyard' },
        children: [
          { id: 'wasteland_3', label: '捨てられた地 光の子3', img: 'assets/item-icons/starwasteland03-95cd3c.webp' },
          { id: 'wasteland_4', label: '捨てられた地 光の子4', img: 'assets/item-icons/starwasteland04-2b8dda.webp' },
          { id: 'wasteland_5', label: '捨てられた地 光の子5', img: 'assets/item-icons/starwasteland05-c24fa3.webp' },
          { id: 'wasteland_6', label: '捨てられた地 光の子6', img: 'assets/item-icons/starwasteland06-688a57.webp' },
          { id: 'wasteland_7', label: '捨てられた地 光の子7', img: 'assets/item-icons/starwasteland07-b889b9.webp' },
          { id: 'wasteland_8', label: '捨てられた地 光の子8', img: 'assets/item-icons/starwasteland08-4d799e.webp' },
        ]
      },
      {
        area: { ja: '戦場', en: 'Battlefield' },
        children: [
          { id: 'wasteland_9', label: '捨てられた地 光の子9', img: 'assets/item-icons/starwasteland012-4fca39.webp' },
          { id: 'wasteland_10', label: '捨てられた地 光の子10', img: 'assets/item-icons/starwasteland013-bd7222.webp' },
        ]
      },
      {
        area: { ja: '蟹の沼地（座礁船）', en: 'Crab Marsh (Shipwreck)' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'wasteland_11', label: '捨てられた地 光の子11', img: 'assets/item-icons/starwasteland09-0ad9d5.webp' },
          { id: 'wasteland_12', label: '捨てられた地 光の子12', img: 'assets/item-icons/starwasteland010-af86ae.webp' },
          { id: 'wasteland_13', label: '捨てられた地 光の子13', img: 'assets/item-icons/starwasteland011-f5e846.webp' },
        ]
      },
      {
        area: { ja: '捨てられた地の神殿', en: 'Wasteland Temple' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'wasteland_14', label: '捨てられた地 光の子14', img: 'assets/item-icons/starwasteland014-3e4ff5.webp' },
        ]
      },
      {
        area: { ja: '忘れられた方舟', en: 'Forgotten Ark' },
        children: [
          { id: 'wasteland_15', label: '捨てられた地 光の子15', img: 'assets/item-icons/forgotten_ark_star_1-a5a565.webp' },
          { id: 'wasteland_16', label: '捨てられた地 光の子16', img: 'assets/item-icons/forgotten_ark_star_2-ad980c.webp' },
        ]
      },
      {
        area: { ja: '秘宝の環礁', en: 'Treasure Reef' },
        children: [
          { id: 'wasteland_17', label: '捨てられた地 光の子17', img: 'assets/item-icons/season_of_abyss_winglight_1-0fa293.webp' },
          { id: 'wasteland_18', label: '捨てられた地 光の子18', img: 'assets/item-icons/season_of_abyss_winglight2-df6fc8.webp' },
        ]
      }
    ]
  },
  {
    realm: { ja: '書庫', en: 'Vault' },
    areas: [
      {
        area: { ja: '1〜3階', en: 'Floors 1-3' },
        children: [
          { id: 'vault_1', label: '書庫 光の子1', img: 'assets/item-icons/starvault01-7d4f6b.webp' },
          { id: 'vault_2', label: '書庫 光の子2', img: 'assets/item-icons/starvault02-7e570a.webp' },
        ]
      },
      {
        area: { ja: '4階〜最上階', en: 'Floor 4 - Top Floor' },
        children: [
          { id: 'vault_3', label: '書庫 光の子3', img: 'assets/item-icons/starvault03-a697d2.webp' },
          { id: 'vault_4', label: '書庫 光の子4', img: 'assets/item-icons/vaultnewstarfloor4-4385b8.webp' },
          { id: 'vault_5', label: '書庫 光の子5', img: 'assets/item-icons/starvault04-3b428c.webp' },
          { id: 'vault_6', label: '書庫 光の子6', img: 'assets/item-icons/starvault05-da2714.webp' },
        ]
      },
      {
        area: { ja: '資料庫', en: 'Archives' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'vault_7', label: '書庫 光の子7', img: 'assets/item-icons/vaultstar2-02bf19.webp' },
          { id: 'vault_8', label: '書庫 光の子8', img: 'assets/item-icons/vaultstar3-793f51.webp' },
        ]
      },
      {
        area: { ja: '星月夜の砂漠', en: 'Starlight Desert' },
        children: [
          { id: 'vault_9', label: '書庫 光の子9', img: 'assets/item-icons/sotlp_winglight_1-235341.webp' },
          { id: 'vault_10', label: '書庫 光の子10', img: 'assets/item-icons/sotlp_winglight_2-59feb4.webp' },
          { id: 'vault_11', label: '書庫 光の子11', img: 'assets/item-icons/sotlp_winglight_3-99641c.webp' },
        ]
      },
      {
        area: { ja: '君憶う保存庫', en: 'Chamber of Remembrance' }, // 未確認: 文脈からの推定訳
        children: [
          { id: 'vault_12', label: '書庫 光の子12', img: 'assets/item-icons/sor_winglight_1-1dec2a.webp' },
        ]
      },
      {
        area: { ja: '三日月オアシス', en: 'Crescent Oasis' },
        children: [
          { id: 'vault_13', label: '書庫 光の子13', img: 'assets/item-icons/crescent_oasis_wl1-16ae7f.webp' },
          { id: 'vault_14', label: '書庫 光の子14', img: 'assets/item-icons/crescent_oasis_wl2-487a1c.webp' },
          { id: 'vault_15', label: '書庫 光の子15', img: 'assets/item-icons/crescent_oasis_wl3-63a227.webp' },
        ]
      },
      {
        area: { ja: 'ムーミン谷', en: 'Moominvalley' },
        children: [
          { id: 'vault_16', label: '書庫 光の子16', img: 'assets/item-icons/season_of_moomin_winged_light-d8596b.webp' },
        ]
      }
    ]
  },
  {
    realm: { ja: '暴風域', en: 'Eye of Eden' },
    areas: [
      {
        area: { ja: '暴風域', en: 'Eye of Eden' },
        children: [
          { id: 'eden_1', label: '暴風域 光の子1', img: 'assets/item-icons/stareden01-9c2a72.webp' },
          { id: 'eden_2', label: '暴風域 光の子2', img: 'assets/item-icons/stareden02-5e7d11.webp' },
          { id: 'eden_3', label: '暴風域 光の子3', img: 'assets/item-icons/stareden3-238f5a.webp' },
          { id: 'eden_4', label: '暴風域 光の子4', img: 'assets/item-icons/stareden04-23a889.webp' },
          { id: 'eden_5', label: '暴風域 光の子5', img: 'assets/item-icons/stareden05-026c9d.webp' },
          { id: 'eden_6', label: '暴風域 光の子6', img: 'assets/item-icons/stareden06-ba479e.webp' },
          { id: 'eden_7', label: '暴風域 光の子7', img: 'assets/item-icons/stareden07-185a6f.webp' },
          { id: 'eden_8', label: '暴風域 光の子8', img: 'assets/item-icons/stareden08-8d73f8.webp' },
          { id: 'eden_9', label: '暴風域 光の子9', img: 'assets/item-icons/stareden09-d310d2.webp' },
          { id: 'eden_10', label: '暴風域 光の子10', img: 'assets/item-icons/stareden010-28a107.webp' },
        ]
      }
    ]
  },
  {
    realm: { ja: 'いにしえの追想', en: 'Void of Shattering' },
    areas: [
      {
        area: { ja: 'いにしえの追想', en: 'Void of Shattering' },
        children: [
          { id: 'shard_1', label: 'いにしえの追想 光の子1', img: 'assets/item-icons/soshattering_winged_light_jellyfish_void-42b40c.webp' },
          { id: 'shard_2', label: 'いにしえの追想 光の子2', img: 'assets/item-icons/soshattering_winged_light_crab_void-f22d33.webp' },
          { id: 'shard_3', label: 'いにしえの追想 光の子3', img: 'assets/item-icons/soshattering_winged_light_manta_void-74b0e7.webp' },
          { id: 'shard_4', label: 'いにしえの追想 光の子4', img: 'assets/item-icons/soshattering_winged_light_in_dark_dragon_void-7456bd.webp' },
          { id: 'shard_5', label: 'いにしえの追想 光の子5', img: 'assets/item-icons/soshattering_winged_light_whale_void-0aebb9.webp' },
          { id: 'shard_6', label: 'いにしえの追想 光の子6', img: 'assets/item-icons/soshattering_winged_light_elders_void-cd84c9.webp' },
        ]
      }
    ]
  }
];
