import { createHall, INTRO_END, STORY_END, clamp, smooth } from './hall';
import { cutTitle } from './title';

const journey = document.querySelector<HTMLElement>('.journey')!;
const opening = document.querySelector<HTMLElement>('.opening')!;
const masthead = document.querySelector<HTMLElement>('.masthead')!;
const lettering = document.querySelector<HTMLElement>('.lettering')!;
const enter = document.querySelector<HTMLAnchorElement>('.enter')!;
const enterLabel = enter.querySelector<HTMLElement>('.enter-label')!;
const exhibits = document.querySelector<HTMLElement>('#exhibits')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const capture = new URLSearchParams(location.search).has('capture');

document.documentElement.classList.add('has-motion');

const hall = await createHall(document.querySelector<HTMLElement>('.hall')!);
const title = cutTitle(hall.poster, lettering);

let runway = 0;
let journeyTop = 0;
let introStarted = performance.now();
let frame = 0;
let travelFrame = 0;
let onScreen = true;
let current = 0;
let travelling: number | null = null; // story time while "Walk through" plays; the page itself stays still

function measure() {
  runway = journey.clientHeight - opening.clientHeight;
  journeyTop = journey.getBoundingClientRect().top + scrollY;
}

/** The stage is pinned (position: fixed) for the whole runway and parked at the journey's foot afterwards, so it can never trail a scroll the way sticky does. */
function pin() {
  const parked = !reduced.matches && runway > 0 && scrollY >= journeyTop + runway;
  opening.classList.toggle('parked', parked);
}

const position = () => (runway > 0 ? clamp((scrollY - journeyTop) / runway) : 0);

/** s: story time. t: the cast's own clock, which never stops while the page is on screen. */
function paint(s: number, t: number, life = 1) {
  current = s;
  pin();
  hall.paint(s, t, life);
  title.paint(reduced.matches ? 9 : s);
  const leaving = smooth((s - 5.1) / 1.3);
  masthead.style.visibility = leaving >= 1 ? 'hidden' : 'visible';
  masthead.style.transform = `translate3d(0,${-leaving * 62}vh,0) scale(${1 + leaving * 0.18})`;
  // Backdrop follows the scene so a lagging sticky frame never flashes a mismatched colour.
  masthead.dataset.ready = '';
  const eyebrow = reduced.matches ? 1 : smooth((s - 2) / 0.6);
  masthead.style.setProperty('--eyebrow', String(eyebrow));
  const label = s > 18 ? 'Inside Campedia' : 'Walk through';
  if (enterLabel.textContent !== label) enterLabel.textContent = label;
}

function storyAt(now: number) {
  if (reduced.matches) return INTRO_END;
  if (travelling !== null) return travelling;
  const intro = Math.min(INTRO_END, (now - introStarted) / 1000);
  const p = position();
  // Scrolling leads from the first second: any scroll moves past the opening.
  return p > 0.002 ? INTRO_END + p * (STORY_END - INTRO_END) : intro;
}

function loop(now: number) {
  frame = 0;
  if (document.hidden || !onScreen || reduced.matches) return;
  paint(storyAt(now), now / 1000);
  frame = requestAnimationFrame(loop);
}

function wake() {
  if (capture) return;
  if (reduced.matches) { paint(INTRO_END, 2, 0); return; }
  if (!frame) frame = requestAnimationFrame(loop);
}

const scrollFor = (s: number) => journeyTop + runway * clamp((s - INTRO_END) / (STORY_END - INTRO_END));

/** Hands the walk back to ordinary scrolling at exactly the moment it was at, so a wheel or touch continues from there. */
function stopTravel() {
  if (travelFrame) cancelAnimationFrame(travelFrame);
  travelFrame = 0;
  if (travelling === null) return;
  const s = travelling;
  travelling = null;
  window.scrollTo(0, scrollFor(s));
  wake();
}

/**
 * Plays the rest of the walk on the story clock. The page is not scrolled frame by frame: a scripted scroll
 * makes the browser's compositor and the canvas disagree about where the stage is, which showed as the frame
 * sliding. The stage is fixed, so the scroll position only needs to catch up when the walk ends or is taken over.
 */
function walkThrough() {
  const from = Math.max(storyAt(performance.now()), INTRO_END);
  const start = performance.now();
  travelling = from;
  function step(now: number) {
    // Brisk down the aisle, then slower once the poster opens so the insides can be read.
    const e = (now - start) / 1000, slowAt = 14.4, fast = 1.08, slow = 0.62;
    const lead = Math.max(0, (slowAt - from) / fast);
    const s = Math.min(STORY_END, e <= lead ? from + e * fast : Math.max(from, slowAt) + (e - lead) * slow);
    travelling = s;
    if (s < STORY_END) { travelFrame = requestAnimationFrame(step); wake(); }
    else { travelFrame = 0; stopTravel(); }
  }
  travelFrame = requestAnimationFrame(step);
  wake();
}

function toExhibits() {
  exhibits.scrollIntoView();
  history.pushState(null, '', '#exhibits');
  exhibits.focus({ preventScroll: true });
}

enter.addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  stopTravel();
  if (reduced.matches || current > 18) toExhibits();
  else walkThrough();
});

window.addEventListener('wheel', stopTravel, { passive: true });
window.addEventListener('touchstart', stopTravel, { passive: true });
window.addEventListener('keydown', (event) => {
  if (['Escape', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) stopTravel();
});
window.addEventListener('scroll', () => { pin(); wake(); }, { passive: true });
document.addEventListener('visibilitychange', wake);
document.querySelector<HTMLAnchorElement>('a[href="#museum"]')!.addEventListener('click', () => {
  stopTravel();
  introStarted = performance.now();
  wake();
});
new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; wake(); }).observe(opening);
const resized = new ResizeObserver(() => {
  measure();
  hall.resize();
  title.layout();
  if (capture) paint(current, 0);
  else if (reduced.matches || !frame) wake();
});
resized.observe(journey);
resized.observe(opening);
reduced.addEventListener('change', () => { stopTravel(); measure(); wake(); });

measure();
introStarted = performance.now();
wake();

Object.assign(window, {
  museumPreview: {
    seek(s: number, t = s) {
      window.scrollTo(0, journeyTop + runway * clamp((s - INTRO_END) / (STORY_END - INTRO_END)));
      paint(s, t);
    },
    pose: () => hall.pose(),
    story: () => current,
    cast: hall.count,
    letters: title.count,
  },
});
