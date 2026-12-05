// FamilySync: finish a scroll that stops between two states of a pinned scene, and say there is more to scroll.
(() => {
  if (!window.ScrollSettle) return;
  const root = document.documentElement;
  const doc = (el) => el.getBoundingClientRect().top + scrollY;
  const scene = document.querySelector('.scene'), climax = document.querySelector('[data-climax]');
  // Fractions of each pinned stretch where the picture is settled (scene: calendar open, closed, contacting; climax: the stage builds).
  const SCENE = [0, 0.3, 0.68, 0.9, 1], CLIMAX = [0.07, 0.22, 0.39, 0.57, 0.78, 1];
  const rests = () => {
    const list = [];
    if (scene) SCENE.forEach((p) => list.push({ y: doc(scene) + p * (scene.offsetHeight - innerHeight), strong: true, g: 'scene' }));
    if (climax) CLIMAX.forEach((p) => list.push({ y: doc(climax) + p * (climax.offsetHeight - innerHeight), strong: true, g: 'climax' }));
    document.querySelectorAll('[data-step]').forEach((el) => { if (el !== scene && el !== climax) list.push({ y: doc(el) - 8 }); });
    return list;
  };
  window.__rests = rests;
  // (Lenis's own position: it writes the scroll in its frame callback, so the last scroll event's value can be a frame old,
  // and a spring started from it stepped back a few pixels as it took over)
  const engine = ScrollSettle.init({ rests, getScroll: () => (window.fsLenis ? window.fsLenis.scroll : ScrollSettle.page.y()), enabled: () => !root.classList.contains('still') });
  root.style.setProperty('--ss-bg', '#0d1b33'); root.style.setProperty('--ss-accent', '#3e76c2'); root.style.setProperty('--ss-font', '"Geist", system-ui, sans-serif'); root.style.setProperty('--ss-lift', '16px');
  // (from the scroll and sizes ScrollSettle keeps: read here, on every scroll, after the scenes had written their styles,
  // they made the browser work the page out again each time)
  const P = ScrollSettle.page;
  const total = () => Math.max(1, P.height() - P.vh());
  ScrollSettle.pill({
    progress: () => P.y() / total(),
    show: () => [scene, climax].some((el) => { if (!el) return false; const top = P.box(el).top - P.y(); return top <= 1 && -top < P.vh() * 0.25; }),
    onClick: engine.advance,
  });
})();
