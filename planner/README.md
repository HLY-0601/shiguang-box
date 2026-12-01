# sky-planner

光·遇数据站：先祖图鉴、先祖树勾选、季节与复刻排期。数据来自
`SkyGame-Data`（npm 包 `skygame-data@1.5.3`，MIT）。

```bash
npm install
npm run dev         # http://localhost:3000
npm run build       # 生产构建
npm run typecheck   # tsc --noEmit
npm run verify      # 真跑一遍数据构建 + 纯函数自检
```

## 页面

| 路由 | 内容 |
| --- | --- |
| `/` | 当前季节进度、复刻倒计时、最近来访、最近三季、全站花费合计 |
| `/spirits` | 221 位有树的先祖，类型 / 季节筛选 + 搜索；顶部是进度导出 / 导入工具条 |
| `/spirits/[guid]` | 单先祖的多棵树、逐节点勾选、剩余花费统计 |
| `/events` | 正在进行 / 即将开始 / 全部活动，展开看历次开放与商店 |
| `/shards` | 未来 7 天的红石 / 黑石预报，含落地时间、地点、升华蜡烛数量 |


进度存在 `localStorage` 的 `sky-planner:progress`，形状是
`{ version, dataVersion, updatedAt, ownedItems }`，跨标签页同步（`storage` 事件），
SSR 首屏看到的是空存档，挂载后再换成真实数据。

`npm run verify` 的实测输出（2026-12-01）：

```
seasons            31
spirits            280 (with trees 221)
trees              661 (tiered 96)
tree nodes         6974
items              3416 (auto-unlocked 9)
revisits           246
rootless trees     0
trees w/o spirit   90   ← 事件商店树，未接 events 数据
last visit         2026-11-19 -> 2026-11-22 Thoughtful Director
next visit guess   2026-12-03 -> 2026-12-06
search entries     3727
```

## 目录

```
data/
  sky/                  12 个原始 JSON，直接从 npm 包复制，未改动
  i18n/zh-names.json    中文名覆盖表（GUID → 中文），留空则回退英文名
src/
  app/                  Next.js App Router 页面（layout / 首页 / 图鉴 / 详情）
  components/           Client Components：图鉴筛选、先祖树、费用标签
  types/sky-raw.ts      原始 JSON 的类型，GUID 引用还是裸字符串
  types/sky.ts          视图模型 + CURRENCY_KEYS / WARDROBE_CATEGORIES
  types/sky-dto.ts      传给 Client Component 的精简结构
  lib/cost.ts           稀疏费用 ↔ 稠密总计的累加
  lib/tree.ts           树遍历、已解锁/剩余费用
  lib/tree-layout.ts    3 列网格布局（标准树 + 分阶段树）
  lib/sky-date.ts       Sky 时间（America/Los_Angeles）日期运算
  lib/data-version.ts   数据版本号，写进进度存档
  lib/sky-labels.ts     枚举中文标签 + 搜索匹配
  lib/progress.ts       进度存档的校验 / 序列化 / 合并
  lib/sky-data.ts       清洗 + 解引用 + 建索引（server-only）
  lib/sky-selectors.ts  页面级 selectors（server-only）
  hooks/use-progress.ts localStorage 进度 store（useSyncExternalStore）
scripts/verify.ts       自检脚本
```

## 和原始 TypeScript 草稿的差异

草稿是按 `SkyGame-Data` 仓库里的完整内部类型写的，而 npm 发布的 `assets/*.json`
是精简过的。照草稿直连会在运行时读到 `undefined`，所以这几处按真实数据改了，
**对外接口名保持不变**：

| 草稿假设 | 实际数据 | 现在的做法 |
| --- | --- | --- |
| `spirit.seasonGuid` | `spirits.json` 没有季节字段 | 用 `seasons[].spirits` 反查，建 `seasonBySpirit` |
| `spirit.treeGuids` | `spirit.tree` 单个 + `treeRevisions[]` | 两者合并去重 |
| `tree.spiritGuid` | `spirit-trees.json` 没有该字段 | 用 `spirit.tree` / `treeRevisions` / 复刻记录 / 特殊来访记录反查 |
| `season.number` | `seasons.json` 只有 `year/date/endDate` | 按 `date` 排序后给 1-based 序号 |
| `node.cost.c` 嵌套 | `c/ac/sc/ec/h/sh` 平铺在节点上 | `sparseCost()` 读平铺字段，输出 `SparseCost` |
| `node.hiddenItems` | 字段名就是 `hiddenItems` | 原样映射为 `hiddenItemGuids` |

另外两处是草稿没写完、这次补的：

- `layoutStandardTree` 的 `edges` 和 `rows`：按可见节点连边，`rows` 取最大行号 + 1；
  另加 `layoutTieredTree` 处理 96 棵分阶段树。
- `useOwnedItems` 之后的 action 出口：`setItemsOwned` / `toggleItemsOwned` /
  `clearProgress` / `importProgress`，都是从 `lib/progress.ts` 的纯函数包一层。

## 事件与商店

`events` / `event-instances` / `event-instance-spirits` / `shops` 四个文件已经接进
`buildDataset()`：

- `events` 28 个、`eventInstances` 96 次运行（按 `start` 倒序）、`shops` 203 家。
- 树的归属靠四路反查：`spirit.tree`、`treeRevisions`、`traveling-spirits`、
  `special-visit-spirits`、`event-instance-spirits`。接入 events 后，
  无归属树从 90 棵降到 5 棵。
- 剩下 5 棵（`kZJKg9jxtn` / `TbheKd0E45` / `bkdgyeUcbZ` / `Ne9qn6B0kB` /
  `JczAIPXH-s`）在四个来源里都没有记录，也没有 `name`。其中
  `TbheKd0E45` 是 `Equipment Rack (pre 0.31.5)` 的老版本残留。它们保留在
  `treesByGuid` 里，但不会出现在任何页面上。
- 物品来源标签现在会用真实店名（如 `Days of Bloom Crate`、`Aviary Event Store`）。

`/events` 页面按「正在进行 / 即将开始 / 全部活动」三段展示，每个活动展开能看到
历次开放日期、当次的商店和先祖数量。

## 碎石预报

`/shards` 不依赖任何接口，纯按社区规则算（`src/lib/shards.ts`）：

- 日期奇数出红石、偶数出黑石；`(日 - 1) % 5` 定地图，同一索引从该地图的五个点位里挑。
- 时刻分五组：1:50 / 2:10（黑石，每 8 小时一次）、7:40 / 2:20 / 3:30（红石，每 6 小时一次），
  每组配一对「不出的星期」。
- 一天三次，每次持续 4 小时，落地时间是开门后 8 分 40 秒。
- 红石给升华蜡烛，默认按组给 2–3.5 根，雨林花园、梦想村、树屋、水母湾单独加权。

时区全部按 `America/Los_Angeles` 换算，页面主时间用游戏时间，括号里用设备本地时间
（`Intl` 在客户端格式化，所以换设备自动适配）。

规则改编自 [PlutoyDev/sky-shards](https://github.com/PlutoyDev/sky-shards)（MIT）。不是官方规则，
社区经验值，偶尔会不准。

## 中文名

`data/i18n/zh-names.json` 是 GUID → 中文的覆盖表，`nameZh` 为 `null` 时界面
自动回退英文名，所以随时可以加、可以改，不用动代码。

- `seasons`：30 条，手工校对过官方译名（感恩季、追光季……珍珠季）。
  `Season of The Two Embers - Part 1` 故意留空：原站也没有中文名，界面直接显示英文原名，
  不自己造。
- `spirits`：279 / 280 条。来源分两层——BWIKI 有的（26 条）用它的权威译名，
  其余用内置词典按结构规则翻译（`Season of X` → `X季`、`Days of X` →
  `X之日`、`X of Y` → `Y之X`、`A: B` → `A：B`）。专名（`Brigitta`、
  `Samantha`）保留原文不硬译。
- `items`：留空，3416 件物品专名太多，逐条硬翻译只会更糟，界面保持英文。

## 已知缺口

- **进度存档只认 10 位 nanoid**：`parseProgress` 用 `/^[A-Za-z0-9_-]{10}$/` 校验，
  这是当前数据集的 GUID 形状。哪天上游换了 ID 方案，这个正则要跟着改。
- **`Season of The Two Embers - Part 1` 没有中文名**：原站（sky-planner.com）也只用英文，
  这里保持一致，不硬翻。
- **5 棵无归属树**：原站同样处理——有名字的（`TbheKd0E45`）用树名当标题展示，
  其余 4 棵打开是空页。数据本身就没给它们归属，不需要额外归并。

## 数据来源

代码与数据来自 [Silverfeelin/SkyGame-Data](https://github.com/Silverfeelin/SkyGame-Data)，
MIT License，见 `data/sky/LICENSE`。
