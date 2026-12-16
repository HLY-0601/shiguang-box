/* subculture.js — 亚文化层开关 + 悬停标签 + 指针柔光 + 点击星屑。
   全部回应操作，不做背景屏保（design-basics 21）。
   状态存 localStorage sky_subculture，默认开；关掉整层 CSS 失效。 */
(function () {
  var KEY = 'sky_subculture';
  var html = document.documentElement;
  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) {}
  function apply() {
    if (on) html.removeAttribute('data-subculture');
    else html.setAttribute('data-subculture', 'off');
    if (btn) btn.textContent = on ? '✦ 亚文化 ON' : '亚文化 OFF';
  }
  var btn = document.createElement('button');
  btn.className = 'sc-toggle';
  btn.type = 'button';
  btn.setAttribute('aria-label', '切换亚文化风格');
  btn.addEventListener('click', function () {
    on = !on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
    apply();
  });
  function mount() { document.body.appendChild(btn); apply(); }
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);

  /* 指针柔光：rAF 节流，只写 CSS 变量 */
  if (!reduced && window.matchMedia('(hover: hover)').matches) {
    var raf = 0, px = 0, py = 0;
    document.addEventListener('pointermove', function (e) {
      px = e.clientX; py = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        if (!on) return;
        html.style.setProperty('--mx', px + 'px');
        html.style.setProperty('--my', py + 'px');
      });
    }, { passive: true });
  }

  /* 悬停标签：有 title / aria-label 的可点元素，贴纸小签跟随 */
  var tip = document.createElement('div');
  tip.className = 'sc-tip';
  function mountTip() { document.body.appendChild(tip); }
  if (document.body) mountTip();
  else document.addEventListener('DOMContentLoaded', mountTip);
  document.addEventListener('pointerover', function (e) {
    if (!on || reduced) return;
    var el = e.target.closest && e.target.closest('a[title], button[title], [data-sc-label]');
    if (!el) { tip.classList.remove('on'); return; }
    var label = el.getAttribute('data-sc-label') || el.getAttribute('title');
    if (!label) return;
    tip.textContent = '✦ ' + label;
    tip.style.left = Math.min(e.clientX + 14, window.innerWidth - 160) + 'px';
    tip.style.top = (e.clientY + 18) + 'px';
    tip.classList.add('on');
  }, { passive: true });
  document.addEventListener('pointerout', function (e) {
    if (e.target.closest && e.target.closest('a[title], button[title], [data-sc-label]')) tip.classList.remove('on');
  }, { passive: true });

  /* 点击星屑：5 颗小星飞散，620ms 自删；连点有上限 */
  var sparks = 0;
  document.addEventListener('pointerdown', function (e) {
    if (!on || reduced || sparks > 30) return;
    for (var i = 0; i < 5; i++) {
      var s = document.createElement('span');
      s.className = 'sc-spark';
      s.textContent = '✦';
      var ang = (Math.PI * 2 * i) / 5 + Math.random() * 0.6;
      var dist = 26 + Math.random() * 30;
      s.style.left = e.clientX + 'px';
      s.style.top = e.clientY + 'px';
      s.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      s.style.setProperty('--dy', Math.sin(ang) * dist - 14 + 'px');
      document.body.appendChild(s);
      sparks++;
      (function (node) {
        setTimeout(function () { node.remove(); sparks--; }, 650);
      })(s);
    }
  }, { passive: true });
})();
