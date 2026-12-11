/* ================================================================
   glass.js — Apple Liquid Glass 材质挂载
   引擎：hyalite v0.5.0（MIT © 2026 VII-Cae，vendored 于
   js/hyalite.js）。真折射只在 Chromium 生效；其他浏览器
   supported() 为假、直接跳过，css/glass.css 的毛玻璃回退接管。
   watch 负责动态挂载的弹窗/抽屉/路由页主卡，元素移除自动卸载。
   ================================================================ */
import './hyalite.js';

export function initGlass() {
  const H = window.Hyalite;
  if (!H || !H.supported()) return;
  if (window.matchMedia('(prefers-reduced-transparency: reduce)').matches) return;

  // 大表面：弹窗 sheet、抽屉、单页主卡。折射带宽、厚度足。
  H.watch(document.body, '.pf-modal-card, .modal-card, .pf-drawer', {
    bevel: 30, thickness: 52, blur: 5, dispersion: 1.4, rim: 1.35, shade: 0.3, materialize: 700,
  });
  // 小表面：dock（全宽底栏，shade 压低免浅色发灰）、toast。
  H.watch(document.body, '.site-dock, .hub-refresh-toast', {
    bevel: 18, thickness: 34, blur: 3, dispersion: 1.1, rim: 1.2, shade: 0.18, materialize: 500,
  });
}
