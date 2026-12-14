# 乐谱远程曲库搜索（2026-12-14）

## 实现

- 新增 `features/tai-score/import/remote-library.js`：曲库页「在线乐谱库」面板，
  搜索 Ai-Vonie/Sky1984-Sheets-Collection（许可证 Other，面板内注明来源）的
  16,090 首乐谱（Songs/ 15,116 + Multi-Sheet Songs/ 974；上游 txt 共 16,097，
  其余 7 个是 .vscode 字典等非乐谱，已排除），选中后按需拉该首 txt 导入现有
  乐谱格式并打开编辑器。预置 30 首精选（`data/preset-songs.js`）未动。
- 索引：打开面板时拉一次 GitHub git trees 目录（recursive），本地缓存 7 天
  （新键 `taiScoreRemoteIndex_v1`，只存路径字符串约 1MB；已有 storage key 未改）。
  GitHub 未登录 API 限 60 次/小时/IP，目录请求只在缓存过期时发；失败（403 等）
  回退过期缓存并在状态行注明，无缓存才报错。缓存写不下（配额）静默降级为内存缓存。
  单曲 txt 走 raw.githubusercontent.com，不占 API 额度。
- 解析：上游多为 Sky Studio recorded 格式（`type:'recorded'` + `songNotes`），
  现有 `pickImportableSongs` 会把它当 Specy 格式读出空谱；本模块先把带
  `songNotes` 的条目去掉 `type`，走旧 Sky Studio 解析路径，并校验至少一帧有音，
  空谱不导入、报错提示。
- 文案走 `pickLang(en, ja)`（第二参日文，中文由 zhTr 转）；样式只用现有
  token（`--card/--sep/--text/--text-2/--r-sm`），未改颜色 token；
  缓存版本 v221→v222，更新日志同日版 2026.12.14.13→.14 并加一条。

## 改动文件

- `features/tai-score/import/remote-library.js`（新）
- `features/tai-score/tai-score-view.js`（面板插入、两个动作、搜索输入监听）
- `css/tai-score.css`（面板最小样式）
- `js/changelog-data.js`、`service-worker.js`（版本）
- `tests/music-remote.test.mjs`（新）

## 验证

- `node tests/music-remote.test.mjs`：35 项断言全过（目录树过滤、搜索排序/上限、
  缓存序列化往返/过期、新鲜缓存不发请求、403 回退过期缓存、无缓存抛错、
  配额降级、raw URL 编码、recorded 规范化、空谱抛错）。
- 真实拉取（node）：目录树索引 16,090 首；搜「A Thousand Miles」10 条命中，
  导入第一首得 53 帧/79 音；「热爱105」16 条命中，导入 128 帧/126 音；
  Multi-Sheet「Against the Grain」导入 47 帧/92 音。
- 本地 Chromium 打开 `#/tai-score`：面板按钮与展开正常、无页面报错；但本机
  浏览器出口隧道连不上 api.github.com（ERR_TUNNEL_CONNECTION_FAILED），
  索引拉取在浏览器内没验成——node 同一路径已验通，api.github.com 的 CORS
  为 `Access-Control-Allow-Origin: *`，真实用户浏览器应可直连。
- `git diff --check` 通过。

## 限制

- 依赖 GitHub 可用性与未登录限流：同一 IP 一小时内首次打开超过 60 次
  （且无缓存）会拉不到索引，面板会报错提示稍后再试；有缓存则不受影响。
- 上游许可证为 Other（非标准许可），故不整库复制/同梱，只按需拉取并注明来源；
  单曲版权归原作者。
- 搜索只按文件名（歌名）匹配，不搜作者字段以外的元数据；同名多版本都会列出，
  靠路径区分。
- 极少数上游 txt 若为未支持格式或空谱，导入会报错，不会写入曲库。
