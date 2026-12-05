// FamilySync: finish a scroll that stops between two states of a pinned scene.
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
  ScrollSettle.init({ rests, getScroll: () => (window.fsLenis ? window.fsLenis.scroll : ScrollSettle.page.y()), enabled: () => !root.classList.contains('still') });
})();
