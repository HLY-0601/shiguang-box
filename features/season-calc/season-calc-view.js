/* ================================================================
   season-calc-view.js — 先祖计算器（#/season-calc）

   按站长要求原封不动照抄 skydata-lab/skydata 的 spirit.html
   （MIT，Copyright (c) 2026 Huaji，见 ./skydata/LICENSE）。
   本文件只是路由入口：以 iframe 嵌入 ./skydata/spirit.html，
   页面内容与交互与原版一致，数据为 ./skydata/data/spirits.json。
   ================================================================ */

export function mount(container) {
  container.innerHTML = `
    <iframe src="features/season-calc/skydata/spirit.html"
      title="先祖计算器"
      style="width:100%;height:calc(100dvh - 120px);min-height:600px;border:0;display:block;border-radius:12px;background:#fff"></iframe>`;
}

export function unmount() {}
