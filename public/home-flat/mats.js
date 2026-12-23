/* Draws the vinyl of the three cutting mats (mats.css) with the 3D home's own drawing (cutting-mat.js, written from
   lib/mat/cuttingMat.ts), at the size each mat comes out, once, and again only when its width changes. */
(function () {
  var mats = Array.prototype.slice.call(document.querySelectorAll('.cm'));
  if (!mats.length || !window.CuttingMat) return;
  var narrow = window.matchMedia('(max-width: 820px), (max-aspect-ratio: 4/5)');
  function draw(mat) {
    var old = mat.querySelector(':scope > canvas');
    if (!narrow.matches) { if (old) old.remove(); mat.__size = ''; return; }
    var w = mat.offsetWidth, h = mat.offsetHeight, size = w + 'x' + h;
    if (!w || !h || mat.__size === size) return;
    mat.__size = size;
    var c = CuttingMat.drawCuttingMat(mat.getAttribute('data-vinyl'), w, h, '', [], Math.min(2, window.devicePixelRatio || 1));
    c.setAttribute('aria-hidden', 'true');
    if (old) old.replaceWith(c); else mat.insertBefore(c, mat.firstChild);
  }
  function all() { mats.forEach(draw); }
  /* "See my work" and "Work" go to the first mat here; a wide window already shows the wall, so there they go on to More projects */
  var work = Array.prototype.slice.call(document.querySelectorAll('.bx a[href="#work"]'));
  function aim() { work.forEach(function (a) { a.setAttribute('href', narrow.matches ? '#jobs' : '#work'); }); }
  if (narrow.addEventListener) narrow.addEventListener('change', aim);
  aim();
  if ('ResizeObserver' in window) { var seen = new ResizeObserver(function (list) { list.forEach(function (e) { draw(e.target); }); }); mats.forEach(function (m) { seen.observe(m); }); }
  else window.addEventListener('resize', all);
  all();
})();
