# 亚文化层融合记录（miroir-notes design skill）

来源：https://miroir-notes.pages.dev/全文/design-brief.md（design-basics 25 条）+ modeling-workflow.md，2026-12-15 读。

## 融了什么
- 一套视觉语言：梦核贴纸小窗（规矩19 装饰从自己身上来：星点/蜡烛暖光/贴纸描边），不加第二套。
- 卡片贴纸化：描边+硬偏移影+胶带条，hover 上浮微旋交替方向；整页过渡/卡片 stagger/按钮回弹沿用已有 motion.js，不重复造。
- 小窗：侧栏/dock 窗框 + 标题栏三点。
- 悬停标签贴纸小签、星形鼠标、点击星屑、指针柔光——全部回应操作，不做背景屏保（规矩21）。
- 标题高亮笔触 + 圆润字形（规矩20）。
- 原位开关贴纸「✦ 亚文化 ON/OFF」，localStorage 记忆（规矩22 候选原位切换）。
- prefers-reduced-motion 全关动效；真内容不动（规矩16），只加 css/subculture.css + js/subculture.js + index 两行引用。

## 没验证
- 本机无浏览器截图工具，未做截图自查（规矩18 未闭环）；JS 已 node --check。需真机看：胶带条是否压卡片内容、开关贴纸是否挡右上按钮、暗色下描边对比。
