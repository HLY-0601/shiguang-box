# 动效重构（2026-12-15）

基线 origin/main 8d166a2。

## 选型
- 采用 anime.js v4（jsDelivr CDN ESM 动态 import）：无构建静态站可直接用，体积小，stagger/ease 齐全。
- motion（motiondivision）：偏 React/框架绑定与手势，本站原生模块用不上其主要价值，未引入。
- affectui：偏组件库，与现有 chrome 体系冲突，未引入。
- lottie-web：需设计师产出的 Lottie JSON 素材，本站没有，未引入。
- konva / two.js / lume：Canvas/WebGL 绘图引擎，UI 入场动画用不上，未引入。
- manim / motion-canvas / remotion skills：视频/数学动画生成工具，非网页 UI，未引入。
- gifenc：GIF 编码，与 UI 动效无关，未引入。
- shifty / TweenJS：老牌补间引擎，功能被 anime.js 覆盖，未引入。

## 实现
- `js/motion.js` 在原有弹簧工具上新增统一动效层：`animateEnter`（路由入场 stagger fade+rise）、`initButtonFeedback`（按钮按压反馈，事件委譲）、`prefersReducedMotion`。
- CDN 失败自动降级 WAAPI，再失败无动画正常显示；`prefers-reduced-motion` 时完全不动。
- `js/router.js` mount 成功后调用 animateEnter；`js/app.js` 注册按钮反馈。
- 未改颜色 token 与 storage key；缓存 v223→v224；更新日志 2026.12.15。

## 加强版（用户反馈「没什么区别」后）
- 路由切换整页过渡：opacity 0→1、translateY 36→0、scale .985→1，620ms。
- 卡片 stagger：范围扩到二级子元素（最多 36 个），translateY 34→0、scale .97→1、outBack 回弹，680ms、间隔 65ms。
- 卡片 hover 上浮 5px + 阴影；侧栏/导航菜单项 hover 右移 7px；按钮 hover 微上浮、按压 scale .90→1.05 回弹。
- 数字滚动计数：纯数字/百分比叶子元素 0→目标值 900ms（如达成率、件数）。
- 守 prefers-reduced-motion（样式注入与动画全跳过）、CDN 失败降级 WAAPI；未改颜色 token 与 storage key；缓存 v224→v225，更新日志 2026.12.15.2。
- 验证：本地 Chromium 首页→落石页切换，入场中途截图可见 stagger 透明度梯度，稳定后正常，无页面报错。

## 闪烁修复（加强版已推 main 17860a5 后）
- 问题：`animateEnter` 先 await CDN 的 anime.js 再开动画；CDN 慢时内容已完全可见，之后被打回 opacity 0 重新淡入（二次入场闪烁）。每次缓存 bump 后的首次访问都会暴露。
- 修复：`loadAnime` 加 150ms 超时竞速（`Promise.race`），超时返回 null 走现有 WAAPI 降级立即入场；底层 import 不取消，加载完成后后续路由 race 立即解决、照常使用 anime。
- `js/motion.js` 补进 service-worker `SHELL_ASSETS`（此前静态 import 却不在清单，原子性缺口）；缓存 v225→v226；更新日志 2026.12.15.2→.3 并加 fix 一条。
