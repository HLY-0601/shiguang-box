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
