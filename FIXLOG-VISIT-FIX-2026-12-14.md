# 到访 / 特别来访错误显示修复（2026-12-14）

## 根因
复刻先祖数据库（tai-revisit）数据与逻辑落后上游 tai-hub：
- 缺 2026-12-03 复刻先祖 Doublefive Light Catcher（12/3–12/7）记录，列表顶部仍是 11 月的特别来访；
- Dancing Performer 特别来访结束日写成 12/2，上游为 12/3；
- 「进行中・下次」区只收特别来访（SV），且无预测来访数据，显示为空；上游已改为 SV+带结束日的 TS，并新增 PREDICTED_VISITS（最有可能候选）。

## 改动
- `features/tai-revisit/data/revisit-data.js`：补 Doublefive 12/3–12/7 TS、修正 Dancing Performer 结束日 12/3、新增 PREDICTED_VISITS（Timid Bookworm 12/17–12/21，预计 12/16 确认）。本地图标路径保留，未整表覆盖上游。
- `features/tai-revisit/tai-revisit-view.js`：upcoming 收 SV+TS、预测来访进 upcoming 与卡片点线 chip/徽章（不计来访次数）。
- `features/tai-revisit/data/i18n-revisit.js`、`js/i18n-zh-extra.js`：predicted 文案 ja/en/zh。
- `css/tai-revisit.css`：predicted chip/badge/note 样式（只用现有 token）。
- `js/changelog-data.js` 2026.12.14.15、`service-worker.js` v223、`tests/visit-fix.test.mjs`。

## 验证
- node 自测通过；git diff --check 通过。
- 本地 Chromium 打开 #/tai-revisit：upcoming 显示 Timid Bookworm「最有可能/下次预定 2026/12/17–2026/12/21」及预测说明；列表顶部 Doublefive 2026/12/3、距上次 7 天；Dancing Performer 2026/11/26–2026/12/3；无页面报错。
- 国际服数据；国服排期不含。未改颜色 token 与已有 storage key。
