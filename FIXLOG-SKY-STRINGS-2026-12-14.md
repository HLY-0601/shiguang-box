# FIXLOG — 游戏内文本查询（SkyStrings 适配）2026-12-14

背景：Codex 在 OpenMinds 被账号级限流（429，6.1-sol 与 6.3-astra 都中），
乐谱扩充 + 文本查询两个模块没跑成。本补丁由 KIYA 直接实现文本查询这一件；
乐谱那件另见下方说明，未包含在本补丁里。

## 做了什么

- 新增 `features/sky-strings/sky-strings-view.js`（路由 `#/sky-strings`）：
  参考 Zhiyu344/SkyStrings（MIT）的多语言对照思路，纯前端实现。
  - 14 种语言（简/繁中文、日、英、韩、德、西、法、印尼、意、葡、俄、泰、越）。
  - 数据不进仓：只按需从 jsDelivr 拉搜索语言 + 显示语言的 `.strings`
    （每种 0.8–1.4MB），不像上游一次拉全部 14 种约 13MB；拉过的语言
    在页面内缓存。Service Worker 本就缓存 jsDelivr。
  - 关键词部分匹配（正文或 key 名，不分大小写），key 完全一致排最前，
    最多显示 50 条；每条并排显示所选语言，可复制搜索语言那行。
  - 明确标注：国际服数据，国服文本不含在内。
- 注册：`js/router-registry.js` 路由、`js/site-links.js` 相关工具入口
  （服饰图鉴之后）、`js/theme/css.js` VIEW_ROOTS、`css/fun-tools.css`
  新增 `.ss-` 样式（只用 --hub-* token）。
- 三语：日/英原文 + `js/i18n-zh-extra.js` 补中文词条。
- `service-worker.js` 缓存 v220 → v221；更新日志版本 2026.12.14.12 → .13
  并加一条新功能记录。

## 验证

- `node tests/sky-strings.test.mjs`：16 项断言全过（解析、转义、搜索、
  上限、14 语言齐全）。
- 真实数据实测（jsDelivr 拉取）：zh-hans 10,050 条、ja 9,867 条、
  en 11,028 条，均可解析可搜；各语言条数不同，缺 key 的语言行不显示。
- 本地起站 headless Chromium 打开 `#/sky-strings`：中文界面正常渲染，
  搜索框与语言选择都在。
- 改动文件逐个 `node --check` 通过。

## 乐谱扩充为什么没一起做

查实：枯昼乐谱制作的预置曲库已有 30 首，来源正是
Ai-Vonie/Sky1984-Sheets-Collection（`features/tai-score/data/preset-songs.js`
文件头有注明）。上游整库是 Songs / Multi-Sheet Songs / VSRG 三棵按字母
分层的深目录树、没有现成索引文件；要扩充得先生成一份索引快照
（或运行时走 GitHub tree API，有未登录限流问题），再决定是扩预置子集
还是做远程曲库浏览。这一步需要用户拍板方向，未擅自做。

## 未做 / 注意

- 未推送，等用户过目合并（或点头后由 KIYA 推）。
- 本地基线 HEAD 7444203，README 的本地改动未包含在本补丁内。
