/* Glyph story. No libraries.
   - Builds each device from the lights-off render plus one overlay per light (build/layers.py).
   - The screen is live HTML sitting on the render's display plane (build/screen_geom.py).
   - Each agent has its own wrist screen and its own small copy of the real app beside it.
   - State changes run on timers and scroll events, never on requestAnimationFrame,
     so the page still updates when its tab is in the background. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- dot-matrix lettering, like the device's own display ---------- */
  const F = {
    A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01111100001000010000100001000001111',
    D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', G: '01111100001000010111100011000101111',
    H: '10001100011000111111100011000110001', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
    M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110',
    P: '11110100011000111110100001000010000', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110',
    T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', Y: '10001100010101000100001000010000100',
    0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111',
    3: '11110000010000101110000010000111110', ' ': '0'.repeat(35),
  };
  function dots(text, p) {
    let c = '', x = 0;
    for (const ch of text.toUpperCase()) {
      const g = F[ch] || F[' '];
      for (let i = 0; i < 35; i++) if (g[i] === '1') c += `<circle cx="${(x + (i % 5)) * p + p / 2}" cy="${Math.floor(i / 5) * p + p / 2}" r="${(p * 0.34).toFixed(2)}"/>`;
      x += 6;
    }
    const w = (x - 1) * p, h = 7 * p;
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="currentColor" aria-hidden="true">${c}</svg>`;
  }
  $$('[data-dots]').forEach((el) => {
    const t = el.dataset.dots;
    el.innerHTML = dots(t, +el.dataset.dot || 4);
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', t);
  });

  /* ---------- the agents ---------- */
  const NAMES = { muse: 'Muse', grok: 'Grok Bot', claude: 'Claude', chatgpt: 'ChatGPT' };
  const ORDER = ['muse', 'grok', 'claude', 'chatgpt'];
  const logo = (k) => `./img/logo-${k}.png`;
  const bot = (k) => `./img/grok/${k}.png`;
  const wave = '<b class="wave"><i></i><i></i><i></i><i></i></b>';

  /* what each agent shows on the wrist, in its own app's look */
  const WRIST = {
    muse: `<div class="ui ui-muse" data-ui="muse"><span class="ui-name">${dots('MUSE', 6.2)}</span><img class="ui-logo" src="${logo('muse')}" alt="">
      <p class="w-ts">9:42 AM</p>
      <div class="w-card c1" data-at="1">Your 10am moved to 10:30.</div>
      <div class="w-card c2" data-at="2">Two small things before it.</div>
      <div class="w-open" data-at="2"><i></i>Calendar<u>Open</u></div></div>`,
    grok: `<div class="ui ui-grok" data-ui="grok"><span class="ui-name">${dots('GROK BOT', 6.2)}</span>
      <div class="w-bot" style="top:126px"><img src="${bot('alfred')}" alt=""><span><b>Alfred</b><em><span>Working…</span></em></span></div>
      <div class="w-bot" style="top:236px"><img src="${bot('codecoach')}" alt=""><span><b>Code Coach</b><em><span data-only="1">Working…</span><span class="ok" data-at="2">Done</span></em></span></div>
      <div class="w-bot" style="top:402px"><img src="${bot('homebase')}" alt=""><span><b>Homebase</b><em><span data-only="1">Working…</span><span class="ok" data-at="2">Done</span></em></span></div>
      <div class="w-bot" style="top:512px"><img src="${bot('devbot')}" alt=""><span><b>Devbot</b><em><span data-only="1">Working…</span><span data-only="2">Working…</span><span class="bad" data-at="3">Needs you</span></em></span></div>
      <div class="w-bub" data-at="3">2 done. Devbot needs you.</div>
      <div class="w-msg">Message Devbot${wave}</div></div>`,
    claude: `<div class="ui ui-claude" data-ui="claude"><span class="ui-name">${dots('CLAUDE', 6.2)}</span><img class="ui-logo" src="${logo('claude')}" alt="">
      <p class="w-line" data-only="1">I have the file.</p>
      <p class="w-think" data-only="2"><span class="spark"></span>Thinking</p>
      <p class="w-line" data-only="3">Here’s the short version.<span class="w-sub">Three points</span></p>
      <div class="w-timer" data-only="1">Heard<b>The 40-page brief</b></div>
      <div class="w-timer" data-only="2">Reading<b>Page 18 of 40</b></div>
      <div class="w-timer" data-only="3">Thought for<b>48 seconds</b></div>
      <div class="w-read" data-at="3">Read it</div></div>`,
    chatgpt: `<div class="ui ui-gpt" data-ui="chatgpt"><span class="ui-name">${dots('CHATGPT', 6.2)}</span><img class="ui-logo" src="${logo('chatgpt')}" alt="">
      <div class="w-orb" data-only="1"><i></i><i></i><i></i><i></i></div><p class="w-listen" data-only="1">Listening</p>
      <p class="w-me" data-at="2">What can I cook with eggs, lemons, and pasta?</p>
      <p class="w-ans" data-at="3">Lemon pasta.<small>15 minutes. You have everything.</small></p>
      <div class="w-ask">Ask anything${wave}</div></div>`,
  };
  function screenHTML() {
    const rows = [[130, 285], [240, 285], [400, 346], [510, 346]];
    let h = `<div class="screen"><div class="ui ui-all" data-ui="all"><span class="ui-name">${dots('AGENTS', 6.2)}</span>`;
    ORDER.forEach((k, i) => { h += `<div class="ui-row" data-row="${k}" style="top:${rows[i][0]}px;width:${rows[i][1]}px"><img src="${logo(k)}" alt="">${NAMES[k].toUpperCase()}</div>`; });
    h += `<div class="ui-sel"><small>Selected</small><strong data-selname>Muse</strong><em>Tilt to switch</em></div></div>`;
    return h + ORDER.map((k) => WRIST[k]).join('') + '</div>';
  }

  /* each agent's moment, frame by frame: how long it holds and what the device does */
  const SEQ = {
    muse: [{ ms: 2600, st: { agent: 'muse', f: 1, step: 3 } }, { ms: 4000, st: { agent: 'muse', f: 2, step: 3 } }, { ms: 1100, st: { agent: 'clock', step: 0 } }],
    grok: [{ ms: 2200, st: { agent: 'grok', f: 1, step: 2, fill: 22 } }, { ms: 2400, st: { agent: 'grok', f: 2, step: 2, fill: 62 } }, { ms: 4200, st: { agent: 'grok', f: 3, step: 3, fill: 62 } }],
    claude: [{ ms: 1700, st: { agent: 'claude', f: 1, step: 1 } }, { ms: 3400, st: { agent: 'claude', f: 2, step: 2 } }, { ms: 4200, st: { agent: 'claude', f: 3, step: 3 } }],
    chatgpt: [{ ms: 2500, st: { agent: 'chatgpt', f: 1, step: 0, red: 1 } }, { ms: 2000, st: { agent: 'chatgpt', f: 2, step: 2 } }, { ms: 4200, st: { agent: 'chatgpt', f: 3, step: 3 } }],
  };

  /* ---------- devices ---------- */
  const BOX = { bar1: [213, 187, 119.5, 144], bar2: [209.5, 326, 128.5, 146], bar3: [228.5, 467, 96, 180], red: [82, 287, 166.5, 401], strip: [355.5, 167.5, 121.5, 377.5], clock: [72, 301, 178, 291] };
  const layer = (n, cls) => { const [x, y, w, h] = BOX[n]; return `<img class="d-on d-${n} ${cls || ''}" src="./img/on-${n}.webp" alt="" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">`; };
  const devices = {};
  $$('[data-device]').forEach((el) => {
    el.innerHTML = `<div class="device-tilt"><div class="device-box"><img class="d-base" src="./img/device-off.webp" alt="" style="left:0;top:0;width:610px;height:840px">${screenHTML()}${layer('clock')}${layer('bar1', 'd-bar')}${layer('bar2', 'd-bar')}${layer('bar3', 'd-bar')}${layer('red')}${layer('strip')}</div></div>`;
    const fit = () => el.style.setProperty('--s', (el.clientWidth / 610).toFixed(4));
    fit(); new ResizeObserver(fit).observe(el);
    devices[el.dataset.device] = { el, screen: $('.screen', el), app: $(`[data-app="${el.dataset.device}"]`), timers: [] };
  });
  /* the small app copies swap a few lines of text from frame to frame */
  $$('[data-swap]').forEach((el) => { el._swap = el.dataset.swap.split('|'); });

  function show(d, st) {
    const { el, screen, app } = d;
    el.dataset.step = st.step || 0;
    el.dataset.red = st.red ? 1 : 0;
    el.style.setProperty('--fill', (st.fill == null ? 100 : st.fill) + '%');
    const ui = st.agent && st.agent !== 'clock' ? st.agent : null;
    el.dataset.screen = ui ? 1 : 0;
    el.dataset.clock = st.agent === 'clock' ? 1 : 0;
    $$('.ui', screen).forEach((u) => { const on = u.dataset.ui === ui; u.classList.toggle('is-on', on); if (on) u.dataset.f = st.f || 0; });
    if (ui === 'all' && st.sel) {
      $$('.ui-row', screen).forEach((r) => r.classList.toggle('sel', r.dataset.row === st.sel));
      $('[data-selname]', screen).textContent = NAMES[st.sel];
    }
    if (app) {
      const f = st.f || 0; app.dataset.f = f;
      $$('[data-swap]', app).forEach((s) => { const t = s._swap[Math.min(Math.max(f, 1), s._swap.length) - 1]; if (s.innerHTML !== t) s.innerHTML = t; });
    }
  }
  const clear = (d) => { d.timers.forEach(clearTimeout); d.timers = []; };
  const later = (d, ms, fn) => d.timers.push(setTimeout(fn, ms));

  /* play one agent's frames; loop or hand on when they finish */
  function playAgent(d, k, opt = {}) {
    clear(d); d.el.style.setProperty('--rock', '0deg');
    const frames = opt.loop ? SEQ[k] : SEQ[k].filter((fr) => fr.st.agent === k);
    let t = 0;
    frames.forEach((fr) => { later(d, t, () => show(d, fr.st)); t += fr.ms; });
    if (opt.loop) later(d, t, () => playAgent(d, k, opt));
    else if (opt.then) later(d, t, opt.then);
  }
  const lastFrame = (k) => { const f = SEQ[k].filter((fr) => fr.st.agent === k); return f[f.length - 1].st; };
  /* what an agent page shows before it starts playing, so scrolling to it never jumps backwards */
  const restFrame = (k) => (reduce ? lastFrame(k) : SEQ[k].find((fr) => fr.st.agent === k).st);
  /* the list of all agents, with the highlight walking down it as the wrist tilts */
  function playAll(d, opt = {}) {
    clear(d);
    const gap = 760;
    ORDER.forEach((k, i) => later(d, i * gap, () => { d.el.style.setProperty('--rock', i % 2 ? '2.2deg' : '-2.2deg'); show(d, { agent: 'all', sel: k, step: 0 }); }));
    if (opt.loop) later(d, ORDER.length * gap + 500, () => playAll(d, opt));
    if (opt.then) later(d, ORDER.length * gap + 300, opt.then);
  }

  /* ---------- chips ---------- */
  const allDot = '<span class="all" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
  const heroChips = $('[data-chips="hero"]');
  heroChips.innerHTML = `<button class="chip" type="button" data-pick="all" aria-pressed="false">${allDot}<span>All agents</span></button>` +
    ORDER.map((k) => `<button class="chip" type="button" data-pick="${k}" aria-pressed="false"><img src="${logo(k)}" alt=""><span>${NAMES[k]}</span></button>`).join('');
  $('[data-chips="jump"]').innerHTML = ORDER.map((k) => `<a class="chip" href="#${k}"><img src="${logo(k)}" alt=""><span>${NAMES[k]}</span></a>`).join('');
  const press = (k) => $$('.chip', heroChips).forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.pick === k)));

  /* ---------- hero: switches itself on, then walks through the agents until you tap ---------- */
  const hero = $('#hero'), hd = devices.hero;
  let heroAuto = true, heroNow = 'all', heroStarted = reduce;
  function heroShow(k) {
    heroNow = k; hero.dataset.tint = k; press(k);
    if (k === 'all') playAll(hd, { then: () => heroAuto && heroShow(ORDER[0]) });
    else playAgent(hd, k, { then: () => { if (!heroAuto) return; const n = ORDER.indexOf(k) + 1; heroShow(n < ORDER.length ? ORDER[n] : 'all'); } });
  }
  if (reduce) { show(hd, { agent: 'all', sel: 'muse' }); press('all'); }
  else {
    show(hd, { step: 0, fill: 0 });
    later(hd, 350, () => show(hd, { step: 1, fill: 0 }));
    later(hd, 650, () => show(hd, { step: 2, fill: 0 }));
    later(hd, 950, () => show(hd, { step: 3, red: 1, fill: 0 }));
    later(hd, 1300, () => show(hd, { step: 3, red: 1, agent: 'clock' }));
    later(hd, 3000, () => { heroStarted = true; heroShow('all'); });
  }
  heroChips.addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    /* the first tap hands control to the visitor: the walk-through stops for good */
    heroAuto = false; heroStarted = true;
    if (reduce && b.dataset.pick !== 'all') { clear(hd); hero.dataset.tint = b.dataset.pick; press(b.dataset.pick); show(hd, lastFrame(b.dataset.pick)); }
    else heroShow(b.dataset.pick);
  });
  if (!reduce && matchMedia('(hover:hover) and (pointer:fine)').matches) {
    const tilt = $('.device-tilt', hd.el);
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.transform = `perspective(1400px) rotateY(${(x * 9).toFixed(2)}deg) rotateX(${(-y * 6).toFixed(2)}deg)`;
    });
    hero.addEventListener('pointerleave', () => { tilt.style.transform = ''; });
  }

  /* ---------- the pinned lights scene ---------- */
  const lightsEl = $('#lights'), ld = devices.lights;
  const LIGHT_STATES = [{ step: 1, fill: 0 }, { step: 2, fill: 0 }, { step: 3, fill: 0 }, { step: 3, red: 1, fill: 0 }, { step: 3, red: 1, fill: 100 }];
  let lightCur = -1;
  function lightsStep(i) {
    $$('.signals li', lightsEl).forEach((li, n) => {
      li.classList.toggle('on', n === i); li.classList.toggle('done', n < i);
      const btn = $('.sig-btn', li); if (btn) btn.setAttribute('aria-pressed', String(n === i));
    });
    $$('.sig-dots [data-sig]', lightsEl).forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    show(ld, { agent: 'clock', ...LIGHT_STATES[i] });
  }
  function jumpLight(i) {
    lightCur = i; lightsStep(i);
    const top = lightsEl.getBoundingClientRect().top + scrollY;
    const span = Math.max(1, lightsEl.offsetHeight - innerHeight);
    window.scrollTo({ top: Math.round(top + ((i + 0.35) / 5) * span), behavior: 'instant' });
  }
  $$('.signals li', lightsEl).forEach((li, i) => {
    const btn = $('.sig-btn', li) || li;
    btn.addEventListener('click', () => jumpLight(i));
  });
  $$('.sig-dots [data-sig]', lightsEl).forEach((b) => b.addEventListener('click', () => jumpLight(+b.dataset.sig)));
  function onScroll() {
    const r = lightsEl.getBoundingClientRect(), vh = innerHeight;
    if (r.bottom < -vh || r.top > 2 * vh) return;
    const i = Math.floor(Math.min(0.9999, Math.max(0, -r.top / (r.height - vh))) * 5);
    if (i !== lightCur) { lightCur = i; lightsStep(i); }
  }
  lightsEl.style.setProperty('--steps', 5);
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  lightsStep(0); lightCur = 0; onScroll();

  /* ---------- agent pages and the list: each plays only while it is on screen ---------- */
  const scenes = [[hero, () => { if (heroStarted && !reduce) heroShow(heroNow); }, () => clear(hd)],
    [$('#agents'), () => (reduce ? show(devices.all, { agent: 'all', sel: 'muse' }) : playAll(devices.all, { loop: true })), () => clear(devices.all)]];
  ORDER.forEach((k) => scenes.push([$('#' + k), () => (reduce ? show(devices[k], lastFrame(k)) : playAgent(devices[k], k, { loop: true })), () => clear(devices[k])]));
  ORDER.forEach((k) => show(devices[k], restFrame(k)));
  show(devices.all, { agent: 'all', sel: 'muse' });
  if ('IntersectionObserver' in window) {
    const seen = new Map(scenes.map(([el]) => [el, el === hero]));
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      /* once an agent page is fully off screen, wind it back while nobody can see it */
      if (!e.isIntersecting && ORDER.includes(e.target.id)) { clear(devices[e.target.id]); show(devices[e.target.id], restFrame(e.target.id)); }
      const on = e.isIntersecting && e.intersectionRatio >= 0.3;
      if (seen.get(e.target) === on) return; seen.set(e.target, on);
      const s = scenes.find(([el]) => el === e.target); (on ? s[1] : s[2])();
    }), { threshold: [0, 0.3] });
    scenes.forEach(([el]) => io.observe(el));
  } else scenes.slice(1).forEach((s) => s[1]());

  /* ---------- jumps inside the page ---------- */
  /* replace, not push: a new history entry here would be what the portfolio's Back button undoes */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); location.replace(a.href);
  });

  /* ---------- reveal on scroll ---------- */
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
    $$('.reveal').forEach((el) => io.observe(el));
  } else $$('.reveal').forEach((el) => el.classList.add('in'));
})();

/* Shown inside the portfolio's case-study frame, Back and Escape hand control to the parent page, which closes the dialog. Opened on its own, Back is a plain link to the home page. */
(() => {
  if (window.parent === window) return;
  const close = () => window.parent.postMessage({ type: 'glyph-case-close' }, location.origin);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.querySelectorAll('[data-close]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); close(); }));
})();
