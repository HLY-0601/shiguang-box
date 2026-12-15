/* ================================================================
   season-calc-view.js — 先祖计算器（#/season-calc）

   按站长要求原封不动照抄 skydata-lab/skydata 的 spirit.html
   （MIT，Copyright (c) 2026 Huaji，见 ./skydata/LICENSE）。
   本文件只是路由入口：以 iframe 嵌入 ./skydata/spirit.html，
   页面内容与交互与原版一致，数据为 ./skydata/data/spirits.json。
   ================================================================ */

let onResize = null;
function fitFrame(frame) {
  if (!frame || !frame.isConnected) return;
  const top = frame.getBoundingClientRect().top;
  frame.style.height = Math.max(420, window.innerHeight - top - 76) + 'px';
}

export function mount(container) {
  container.innerHTML = `
    <iframe src="features/season-calc/skydata/spirit.html"
      title="先祖计算器"
      style="width:100%;height:calc(100dvh - 76px);min-height:420px;border:0;display:block;border-radius:12px;background:#fff"></iframe>`;
  const frame = container.querySelector('iframe');
  requestAnimationFrame(() => fitFrame(frame));
  setTimeout(() => fitFrame(frame), 1300);
  onResize = () => fitFrame(frame);
  window.addEventListener('resize', onResize);
}

export function unmount() {
  if (onResize) window.removeEventListener('resize', onResize);
  onResize = null;
}
