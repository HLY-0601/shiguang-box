# Wish Plan 期限适配（2026-12-14）

## 上游依据

通过 GitHub API 检查 taipak5000/tai-hub 提交 a4b64c5ce91029a8e3e342687033a162854fe81a（2026-12-13，ほしいもの計画: 期限に再訪・日々イベント・来訪団を追加し、ゲームの日付で数える）及该提交的 season-data.js。上游为期限增加复刻、Days 活动、来访先祖团选项；用 PT 游戏日和包含今天的天数推算蜡烛获取日期，并为手动日期和新 UI 增加说明。

## 本次适配

- 在现有 features/wish-plan/wish-plan-view.js 中加入期限选项和游戏日运算：复刻、Days 活动、来访先祖团、季节及手选日期。PT 每日 0 点切换；蜡烛预计日期和剩余天数包含今天，按活动结束前最后可攒蜡烛的游戏日截止。复刻离开于周一更新，显示前一周日为期限；结束时间为 PT 23:59:59 或次日 00:00 均映射到同一最后游戏日。
- Days 活动来自本地国际服 EVENT_SCHEDULE，只列出进行中或 31 天内开始、尚未结束的「日々」活动；选中的活动过期后自动转到下一个。
- 复刻周期使用共享 pacific-time.js 的周期计算。未来周期只显示推算出的周日，不把旧周期的先祖姓名套到未来日期。
- 来访团识别本地上游更新前的数据形状：优先使用上游 labelJa/labelEn 标记；本地旧数据中，独立的长周期、无单个先祖名的排期视为先祖团，并排除与 Days 活动同起止的月灯兑换活动。目前本地团 15 于 2026-11-26 PT 结束，因此当前选项不可用；新团数据到达后会按标记或旧格式自动显示。
- 页面明确说明自动排期来自国际服。国服日期以国服公告为准，通过手选日期输入；所选日期仍以 PT 游戏日解释。
- 保留单文件视图结构、绘制前主题加载、防闪烁行为、主题色 token、季之心独立统计，以及 wishPlanOrder_v1、wishPlanSettings_v1、wishPlanGroups_v1、wishOwnCurrency storage key。存储字段仅向现有设置对象增加 event。
- 按枯昼 pickLang(en, ja) 约定使用英文在前、日文在后；中文用显式第三个参数或日文键翻译。

## 改动文件

- features/wish-plan/wish-plan-view.js：期限逻辑、显示和选择处理；没有引入上游独立 deadline.js，也没有改 CSS、色 token、排期数据或 storage key。
- tests/wish-plan.test.mjs：Node VM 加载实际视图、时间工具、排期和 i18n 模块，隔离 DOM 和无关页面依赖，验证日期逻辑、渲染和存储兼容。
- FIXLOG-WISH-PLAN-2026-12-14.md：本说明。

## 验证

- node --check features/wish-plan/wish-plan-view.js
- node --check tests/wish-plan.test.mjs
- git diff --check
- node --experimental-vm-modules tests/wish-plan.test.mjs 分别设 TZ=UTC、TZ=Asia/Shanghai、TZ=America/Los_Angeles：每次 102 项断言通过。
- 覆盖 PT 换日和夏令时 23/25 小时日、结束时刻边界、复刻周期周日截止、活动自动衔接、来访团识别和过期、无效旧日期、三语实际渲染、今日及次日攒够状态、过期期限、原 storage key 与季之心金额。
- 差异范围检查确认未修改主题、入口、共享状态或 season-data.js。未提交。

## 与上游差异

- 上游新增 features/wish-plan/deadline.js 并修改 css/fun-tools.css；枯昼要求保持 wish-plan 单视图文件纪律，因此将纯期限逻辑并入现有视图，新增样式通过视图现有的延迟注入方式写入局部 style，不编辑共享 CSS。
- 枯昼现有排期的来访团没有上游新加的 labelJa/labelEn，因此增加对旧数据的识别；既有排期不在原数据中补标签，也不改变排期来源。
- 上游目标是日文/英文站。枯昼额外保留中文产品文案并明确区分国际服自动排期与国服手选日期；没有虚构国服排期。
- 保留枯昼已有季之心统计及本地分组/树状愿望计划行为，上游该提交没有这些枯昼实现。
