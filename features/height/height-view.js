/* ================================================================
   height-view.js — 身高仪（新版外嵌）
   用户自己写的新版身高仪（单文件应用）放在 /height/index.html，
   这里只做一层外框，用 iframe 全宽嵌入，逻辑与界面全部由那个文件负责。
   旧的自制版本保留在 height-view-old.js（未挂路由，需要时改回来即可）。
   ================================================================ */

let container = null;

export function mount(cont) {
  container = cont;
  render();
}

export function unmount() {
  if (container) container.innerHTML = '';
  container = null;
}

function render() {
  if (!container) return;
  const src = new URL('../../height/index.html', import.meta.url).href;
  container.innerHTML = `
    <style>
      .ht-embed-wrap { margin: 0 auto; max-width: 1180px; padding: 8px 4px 0; }
      .ht-embed {
        width: 100%; height: calc(100vh - 150px); min-height: 620px;
        border: 0; border-radius: 14px; background: #1A201C; display: block;
        box-shadow: 0 8px 28px rgba(0,0,0,.18);
      }
      @media (max-width: 640px) {
        .ht-embed-wrap { padding: 0; }
        .ht-embed { height: calc(100vh - 96px); min-height: 560px; border-radius: 0; box-shadow: none; }
      }
    </style>
    <div class="ht-embed-wrap">
      <iframe class="ht-embed" src="${src}" title="光遇身高仪" loading="eager"
        allow="clipboard-read; clipboard-write; fullscreen"></iframe>
    </div>`;
}
