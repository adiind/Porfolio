import { useEffect, useRef } from 'react';
import './work-section.css';
import { PROJECTS as ALL_PROJECTS } from '../../data/projects';
import { projectPath } from '../../lib/workRoutes';
import { layBento } from './workBento';
import { whenQuiet } from '../../lib/flipbook/quiet';
import { openCaseStudy } from '../../lib/mat/caseStudyHandoff';

/**
 * More projects on the mat, as one board of things lying on it: every project the old home page listed, in tiles of
 * different sizes (a bento), each tile a thick print or chip that is put down as the visitor scrolls to it, leans
 * toward the pointer, and opens its own page (the pages themselves are unchanged: /work/<id>).
 * The ids, titles, one-liners, pictures and status all come from data/projects.ts, the same list the old Selected Work
 * section drew.
 */

/**
 * Not on this board: what already lies on the mats right above it (the three human-centered design case studies as
 * clipboards, Surya and Jarvis as books), the lawn, and this site itself. (Adi agreed to the split on 2026-12-22; the three case
 * studies were on this board too from 2026-11-18 until then.)
 */
export const LEFT_OUT = ['familysync-jpmorgan', 'mcdonalds-interaction-design', 'pg-haircare', 'surya', 'jarvis', 'lawn', 'portfolio-website'];
// Standalone pages have their own HTML and don't use the project detail overlay.
const PROJECTS = [
  ...ALL_PROJECTS.filter((project) => !LEFT_OUT.includes(project.id)),
  {
    id: 'wildcat-roam',
    hero: { title: 'Wildcat Roam · Northwestern in 3D', oneLiner: 'I rebuilt my campus and downtown Evanston in code with AI.' },
    heroImage: '/work/wildcat-roam/tile.webp',
    outcome: { status: 'in-progress' },
  },
];
/** "Glyph: A Body for AI" becomes the name "Glyph" and the rest "A Body for AI". */
function splitTitle(title: string): { name: string; rest: string } {
  const at = title.search(/\s[–—-]\s|:\s|\s·\s|,\s/);
  if (at < 0) return { name: title, rest: '' };
  const cut = title.slice(at).match(/^(\s[–—-]\s|:\s|\s·\s|,\s)/)?.[0].length ?? 1;
  return { name: title.slice(0, at), rest: title.slice(at + cut) };
}

const STATUS: Record<string, string> = { shipped: 'Shipped', 'in-progress': 'In progress', archived: 'Archived', concept: 'Concept' };

/** (Where each project lies on the board is worked out by layBento, workBento.ts, from the projects that are present.) */
/** A small, steady turn for each tile, so they look laid down by hand and not printed on a grid. */
const TURN = [-0.7, 0.5, -0.3, 0.8, -0.6, 0.4, -0.8, 0.3, -0.4, 0.7, -0.5, 0.6];

/**
 * A tile answers at once: its page's own colour grows out of it while the page is on its way (caseStudyHandoff.ts, `quick`).
 * Without it nothing moved until the server had answered, and then the window was cut to black.
 */
const BAND: Record<string, string> = { 'wildcat-roam': '#1b62d4', glyph: '#161616', 'zero-my-ai': '#0f1f15', solopump: '#0b1a1f', helios: '#1c1309', plotter: '#3a0d0a' };
const openTile = (event: React.MouseEvent<HTMLAnchorElement>, id: string, title: string, partner: string) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const r = event.currentTarget.getBoundingClientRect();
  // (from under the pointer; from the tile's middle when it was the keyboard)
  const from = event.detail ? { x: event.clientX, y: event.clientY } : { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  openCaseStudy({ href: projectPath(id), title, partner, band: BAND[id] ?? '#10151c' }, from, window.matchMedia('(prefers-reduced-motion: reduce)').matches, true);
};

/** `pictures`: false while the room is still dark: they lie two screens down, and must not take the line from what the light waits for. */
export default function WorkSection({ pictures = true }: { pictures?: boolean }) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const sec = root.current;
    if (!sec) return undefined;
    const tiles = Array.from(sec.querySelectorAll<HTMLElement>('.wk-card'));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) tiles.forEach((tile) => tile.classList.add('is-down'));
    // each tile is put down as it comes into view (the ones beside it a little after)
    const io = reduce || !('IntersectionObserver' in window) ? null : new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add('is-down'); io?.unobserve(entry.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.1 });
    if (io) tiles.forEach((tile) => io.observe(tile));
    // a tile leans toward the pointer, as a thick print lifts at one edge when it is touched (one frame at a time)
    let frame = 0;
    let at: { tile: HTMLElement; x: number; y: number } | null = null;
    const lean = () => {
      frame = 0;
      if (!at) return;
      const r = at.tile.getBoundingClientRect();
      const px = (at.x - r.left) / Math.max(1, r.width) - 0.5;
      const py = (at.y - r.top) / Math.max(1, r.height) - 0.5;
      at.tile.style.setProperty('--rx', `${(-py * 9).toFixed(2)}deg`);
      at.tile.style.setProperty('--ry', `${(px * 11).toFixed(2)}deg`);
    };
    const rest = (tile: HTMLElement) => { tile.style.removeProperty('--rx'); tile.style.removeProperty('--ry'); };
    const canLean = !reduce && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const onMove = (event: PointerEvent) => {
      const tile = (event.target as Element | null)?.closest<HTMLElement>('.wk-card');
      if (!tile || !tile.classList.contains('is-down')) return;
      if (at && at.tile !== tile) rest(at.tile);
      at = { tile, x: event.clientX, y: event.clientY };
      if (!frame) frame = window.requestAnimationFrame(lean);
    };
    const onLeave = () => { if (at) rest(at.tile); at = null; };
    if (canLean) { sec.addEventListener('pointermove', onMove); sec.addEventListener('pointerleave', onLeave); }
    return () => {
      io?.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      sec.removeEventListener('pointermove', onMove);
      sec.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  useEffect(() => {
    if (!pictures) return undefined;
    // The pictures are fetched ahead, at the first quiet moment a little after the board is built, and decoded then.
    // Left to "lazy", a fast flick to the bottom reached the board before they had come: blank tiles, then each picture
    // popping in with a slow frame (Adi, 2026-11-20: "jank if I am quickly scrolling to bottom").
    let gone = false;
    const warm = window.setTimeout(() => whenQuiet(() => {
      if (gone) return;
      root.current?.querySelectorAll<HTMLImageElement>('img.wk-pic').forEach((img) => { img.loading = 'eager'; img.decode?.().catch(() => undefined); });
    }, 2000), 1500);
    return () => { gone = true; window.clearTimeout(warm); };
  }, [pictures]);

  const places = layBento(PROJECTS.map((project) => project.id));
  return (
    <section className="mt-work" id="work" aria-label="More projects" ref={root}>
      <div className="wk-top">
        <h2>More <em>projects.</em></h2>
      </div>
      <ul className="wk-board">
        {PROJECTS.map((project, index) => {
          const { name, rest } = splitTitle(project.hero.title);
          const place = places[project.id];
          // The flat home already has the same images sized for these small tiles.
          const picture = project.id === 'plotter' || project.id === 'zero-my-ai'
            ? `/home-flat/assets/work/${project.id}.webp`
            : project.heroImage;
          const size = place.w * place.h >= 4 ? 'big' : place.w >= 2 ? 'wide' : 'chip';
          return (
            <li key={project.id} className="wk-cell" data-w={place.w} data-h={place.h} style={{ '--c': place.c, '--r': place.r, '--w': place.w, '--h': place.h } as React.CSSProperties}>
              <a className={`wk-card wk-${size}`} href={projectPath(project.id)} onClick={(event) => openTile(event, project.id, name, rest)} style={{ '--t': `${TURN[index % TURN.length]}deg`, '--d': `${(index % 4) * 80}ms` } as React.CSSProperties} aria-label={`${project.hero.title}. ${project.hero.oneLiner} Opens the project.`}>
                {picture ? <img className="wk-pic" src={pictures ? picture : undefined} alt="" loading="lazy" decoding="async" /> : <span className="wk-pic" />}
                <span className="wk-label">
                  <span className="wk-name">{name}</span>
                  {rest && size !== 'chip' && <span className="wk-rest">{rest}</span>}
                  {size === 'big' && <span className="wk-line">{project.hero.oneLiner}</span>}
                </span>
                {size !== 'chip' && <span className="wk-tag">{STATUS[project.outcome.status] ?? ''}</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
