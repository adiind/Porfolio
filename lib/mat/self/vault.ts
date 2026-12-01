/**
 * What is inside the Self vault: his role at the top, Agent Vault on the left, Privacy Agent on the right.
 * selfPlay.ts calls createInside(root) once, play() when the camera is inside, reset() on leaving.
 *
 * The site's own language only (no new type, colour or component):
 * - type: 'FB Bricolage' 800 for headings (as "Hi, I'm Adi."), 'FB Geist' 500-600 for everything else;
 * - paper #fbf6ea with its cut edge #e3d9c0 and the navy shadow (lib/mat/wordPieces.ts); the role strip at the top is
 *   the home's Self strip ("... at" + the real Self logo on cream) carrying the facts card's line (2026, AI Product
 *   Manager intern, Self);
 * - Self's own card colours from lib/mat/selfCards.ts + public/home-flat/self-cards.css: art panel #d9f6e8, the dark
 *   "role" card #084c38 with white words and #a5f4d4 kicker, green #065c46 for words on paper, #008d68 for marks;
 * - the white way-on pill with the arrow (fb-pill fb-pill--open, components/flipbook/flipbook.css), as the live
 *   "Visit Agent Vault" pill is; words from public/data/self-story.json and Adi's own words (2026-12-01).
 * - the four payment cards (Adi: "give each agent different color card") are drawn the way agentvault.io draws its
 *   own agent cards, one colour each (agentvault.io, read 2026-12-01); that look is print on an object only.
 * - Agent Vault facts only from agentvault.io and its docs: stand-in details, the kill switch, "Require confirmation
 *   above" a set amount, the per-transaction cap, all by the site's own names. No amounts anywhere (none invented),
 *   no enclave (the company's own pages disagree), no site numbers.
 *
 * Motion: the settled layout is the CSS resting state. play() runs transform and clip animations from an offset back
 * to rest (Web Animations, no opacity), reset() cancels them. Nothing loops. Reduced motion: the settled state only.
 */
import './vault.css';
import { CARDS, DEAL_ORDER, selfMark, vaultMarkup } from './vaultMarkup';

export interface Inside { play(): void; reset(): void }

const GLIDE = 'cubic-bezier(.16,1,.3,1)';

export function createInside(root: HTMLElement): Inside {
  root.innerHTML = vaultMarkup();

  // Self's real logo, inline, in its two places
  fetch('/images/self-logo.svg').then((r) => r.text()).then((svg) => {
    root.querySelector('.sv-self-ink')!.innerHTML = selfMark(svg, false, 'sv-self-ink');
    root.querySelector('.sv-self-white')!.innerHTML = selfMark(svg, true, 'sv-self-white');
  }).catch(() => { root.querySelectorAll('.sv-self').forEach((el) => { el.textContent = 'Self'; }); });

  // a tool whose icon cannot be loaded keeps its name only
  root.querySelectorAll<HTMLImageElement>('.sv-tool-icon').forEach((icon) => icon.addEventListener('error', () => icon.remove()));

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let running: Animation[] = [];
  const run = (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => { running.push(el.animate(frames, { fill: 'backwards', ...options })); };

  // while the vault is shut (#self-vault sits at opacity 0 over the mat) its links must not take the keyboard's focus
  root.inert = true;
  const stop = () => { running.forEach((a) => a.cancel()); running = []; };
  function reset() { stop(); root.inert = true; }

  function play() {
    stop();
    root.inert = false;
    if (reduced.matches) return;
    // the two halves rise into place together, the right a beat behind (his role at the top stays put: read first)
    root.querySelectorAll('.sv-half').forEach((half, i) => run(half, [{ transform: 'translateY(26px)' }, { transform: 'none' }], { duration: 1000, delay: i * 70, easing: GLIDE }));

    // the vault deals: each card comes up from below the tray and lands at its agent's feet, in an arc
    const panel = root.querySelector('.sv-agents') as HTMLElement;
    const pw = panel.clientWidth; const ph = panel.clientHeight;
    root.querySelectorAll<HTMLElement>('.sv-deal').forEach((deal, i) => {
      const card = deal.firstElementChild as HTMLElement;
      const cut = CARDS[i].deep;
      const cx = deal.offsetLeft + deal.offsetWidth / 2; const cy = deal.offsetTop + deal.offsetHeight / 2;
      // start below the tray, under its own agent and a little toward the middle (so it never rises across a neighbour's card)
      const sx = (pw / 2 - cx) * 0.35; const sy = ph + deal.offsetHeight * 0.9 - cy;
      const kx = sx * 0.42; const ky = -ph * 0.36; // the arc's pull: up past the spot, then down onto it
      const spin = (cx < pw / 2 ? -1 : 1) * 16;
      const steps = 24; const path: Keyframe[] = []; const shade: Keyframe[] = [];
      for (let s = 0; s <= steps; s += 1) {
        const u = s / steps; const v = 1 - u;
        const x = v * v * sx + 2 * v * u * kx; const y = v * v * sy + 2 * v * u * ky;
        const lift = Math.sin(Math.PI * Math.min(1, u * 1.15));
        path.push({ offset: u, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(spin * v).toFixed(2)}deg)` });
        shade.push({ offset: u, boxShadow: `-1.5px 2px 0 ${cut},${(-2 - 10 * lift).toFixed(1)}px ${(4 + 16 * lift).toFixed(1)}px ${(6 + 14 * lift).toFixed(1)}px -2px rgba(2,10,44,${(0.42 - 0.14 * lift).toFixed(2)})` });
      }
      // the outer two first, then the inner two, so no card ever crosses one that has already landed
      const timing = { duration: 950, delay: 260 + DEAL_ORDER.indexOf(i) * 110, easing: GLIDE };
      run(deal, path, timing);
      run(card, shade, timing);
    });

    // the privacy agent: each detail it found is wiped away and marked deleted, one after another
    root.querySelectorAll<HTMLElement>('.sv-rows li').forEach((row, i) => {
      const at = 420 + i * 170;
      run(row.querySelector('.sv-row-v i')!, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 520, delay: at, easing: GLIDE });
      run(row.querySelector('.sv-row-done')!, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 520, delay: at + 170, easing: GLIDE });
    });
  }

  return { play, reset };
}
