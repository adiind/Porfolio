/* Glyph × Nothing section. No libraries, no requestAnimationFrame.
   - Draws the row numbers as dot-matrix SVG (own 5x7 font, so it does not depend on glyph.js).
   - Row 02: the three light bars switch on one after another when the row comes into view.
     Without JS, or with reduced motion, all three bars stay lit. */
(() => {
  const root = document.getElementById('nothing');
  if (!root) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 5x7 digits, one string of 35 bits per character */
  const F = {
    0: '01110100011000110001100011000101110', 1: '00100011000010000100001000010001110',
    2: '01110100010000100010001000100011111', 3: '11110000010000101110000010000111110',
    4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110',
    6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000',
    8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100',
  };
  const dots = (text, p) => {
    let c = '', x = 0;
    for (const ch of text) {
      const g = F[ch];
      if (g) for (let i = 0; i < 35; i++) if (g[i] === '1') c += `<circle cx="${(x + (i % 5)) * p + p / 2}" cy="${Math.floor(i / 5) * p + p / 2}" r="${(p * 0.36).toFixed(2)}"/>`;
      x += 6;
    }
    const w = (x - 1) * p, h = 7 * p;
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="currentColor" aria-hidden="true">${c}</svg>`;
  };
  root.querySelectorAll('[data-nds-dots]').forEach((el) => {
    const t = el.dataset.ndsDots;
    el.innerHTML = dots(t, 8);
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', t);
  });

  /* row 02: light the bars in order: heard, thinking, ready */
  const lights = root.querySelector('.nds-lights');
  if (!lights || reduce || !('IntersectionObserver' in window)) return;
  root.classList.add('nds-js');
  let timers = [];
  const stop = () => { timers.forEach(clearTimeout); timers = []; };
  const play = () => {
    stop();
    lights.dataset.lit = '0';
    [1, 2, 3].forEach((n) => timers.push(setTimeout(() => { lights.dataset.lit = String(n); }, 250 + (n - 1) * 650)));
  };
  new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) play();
    else { stop(); lights.dataset.lit = '0'; }
  }), { threshold: 0.55 }).observe(lights);
})();
