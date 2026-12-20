/**
 * From the Bot tablet on the home page to the Bot page (/work/bot), as one move, and that page's loading state.
 *
 * What moves: the tablet leaves its stand, turns to face the visitor and becomes the Bot page's cream panel (its screen is
 * the panel, its two eyes end as the face in "Talk to bot"), while the view comes down over the parts rack on the same mat.
 *
 * How it stays in one piece over a page change: everything here is a picture moved by transforms the browser plays on
 * its own (no script per frame), and where each thing is depends only on the clock since the click. The home page starts
 * the move and asks for the Bot page part way; the Bot page builds the same pieces and picks the move up at the same
 * moment. Nothing is loaded in a hidden frame: that would freeze the home page while it starts.
 *
 * The rack and the mat are two pictures of the 3D scene's own first frame (pictures.json, made by
 * scripts/bot/make-first-frame.mjs). Each lies on a flat plane in the scene's own space (the rack's board, the mat) and is
 * drawn through the page's own camera (the same rules as fit() in public/work/bot/index.html), so one pair fits every
 * window and the 3D lands exactly on top of it.
 *
 * Used in three places, always this one file: the 3D home (imported), the phone home (public/home-flat/bot-handoff.js) and
 * the Bot page (written into its HTML, so it runs before the first paint). After a change: node scripts/bot/make-first-frame.mjs --code
 */
import pictures from './pictures.json';

type V3 = readonly [number, number, number];
type Pt = readonly [number, number];
/** A 3 by 3 plane-to-screen map, by rows. */
type Map3 = readonly number[];
interface Picture { box: number[]; tiny: string }
const PICS = pictures as unknown as { ref: { w: number; h: number; top: number }; mat: Picture; rack: Picture; printers: Record<'wide' | 'tall', Picture & { ref: number[] }> };

export const BOT_PAGE = '/work/bot';
const STORE = 'bot-handoff';
const STILL = '/work/bot/still/';
/** The move, in ms from the click. */
export const T = { tablet: 1250, ask: 560, matIn: 170, matSet: 520, camFrom: 130, cam: 1200, show: 600 } as const;
const CREAM = '#efe9de'; const PAPER = '#faf6ef'; const BEZEL = '#16191c'; const MAT = '#1b62d4';

/* ---------- small maths ---------- */
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const mul = (a: Map3, b: Map3): Map3 => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]));
const inverse = (m: Map3): Map3 => {
  const [a, b, c, d, e, f, g, h, i] = m; const A = e * i - f * h; const B = f * g - d * i; const C = d * h - e * g; const D = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((x) => x / D);
};
const css = (m: Map3) => { const k = m.map((x) => x / m[8]); return `matrix3d(${[k[0], k[3], 0, k[6], k[1], k[4], 0, k[7], 0, 0, 1, 0, k[2], k[5], 0, 1].map((x) => +x.toFixed(9)).join(',')})`; };
/** The map that lays a w by h box on four screen points (top left, top right, bottom right, bottom left). */
function onto(q: readonly Pt[], w: number, h: number): Map3 {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const sx = x0 - x1 + x2 - x3; const sy = y0 - y1 + y2 - y3;
  const dx1 = x1 - x2; const dx2 = x3 - x2; const dy1 = y1 - y2; const dy2 = y3 - y2; const D = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / D; const k = (dx1 * sy - sx * dy1) / D;
  return mul([x1 - x0 + g * x1, x3 - x0 + k * x3, x0, y1 - y0 + g * y1, y3 - y0 + k * y3, y0, g, k, 1], [1 / w, 0, 0, 0, 1 / h, 0, 0, 0, 1]);
}
/** A CSS-style easing curve, as a function. */
const bezier = (x1: number, y1: number, x2: number, y2: number) => (x: number) => {
  let lo = 0; let hi = 1; const at = (p: number, q: number, t: number) => 3 * p * t * (1 - t) ** 2 + 3 * q * t * t * (1 - t) + t ** 3;
  for (let i = 0; i < 22; i++) { const t = (lo + hi) / 2; if (at(x1, x2, t) < x) lo = t; else hi = t; }
  return at(y1, y2, (lo + hi) / 2);
};

/* ---------- the Bot page's layout ---------- */
/** Upright windows up to 900 wide stack the 3D over the panel; every other window puts them side by side (the page's CSS has the same rule). */
export const stacked = (w: number, h: number) => w <= 900 && w < h;
/** Where the 3D starts, under the page's header. The page measures it; the home pages, which have no such header, take these. */
const headerOf = (w: number, h: number) => (stacked(w, h) ? 95 : w <= 900 ? 60 : w >= 1320 ? 114 : 0);
/** The cream panel: its box and the margin round its paper. */
export function panelBox(w: number, h: number) {
  return stacked(w, h) ? { x: 0, y: Math.round(h * 0.44), w, h: h - Math.round(h * 0.44), pad: 8 } : { x: w * 0.55, y: 0, w: w * 0.45, h, pad: w <= 900 ? 8 : 14 };
}
interface Pane { cw: number; ch: number; top: number; f: number; eye: V3; look: V3; ox: number; oy: number }
const LOOK: V3 = [-3, 20.5, 0]; const UP_PITCH = Math.asin(0.7);
/** The rack's camera, as fit() sets it. `pitch` and `far` move it along its way in (1 = at rest). */
function paneOf(w: number, h: number, top: number, pitch = UP_PITCH, far = 1): Pane {
  const tall = stacked(w, h); const cw = tall ? w : Math.round(w * 0.55); const ch = (tall ? Math.round(h * 0.44) : h) - top; const aspect = cw / ch;
  const d = clamp((146 / (tall ? aspect : Math.min(aspect, 1.2))) * (tall ? 1.26 : (h / (ch + top)) * Math.min(1.3, (ch + top) / ch) * 0.97 * 0.89), 118, 460) * far;
  const look: V3 = [LOOK[0], LOOK[1] + (tall ? 9 : 0), LOOK[2]];
  return { cw, ch, top, f: ch / 2 / Math.tan(Math.PI / 12), look, eye: [look[0], look[1] + d * Math.sin(pitch), look[2] + d * Math.cos(pitch)], ox: tall ? Math.round(cw * 0.27) * 0.5 : cw * 0.004, oy: tall ? -ch * 0.03 : -ch * 0.08 };
}
/** The plane through `o` with axes `u` and `v`, as this camera draws it (in the pane's own pixels). */
function planeMap(p: Pane, o: V3, u: V3, v: V3): Map3 {
  const b = unit([p.eye[0] - p.look[0], p.eye[1] - p.look[1], p.eye[2] - p.look[2]]); const r = unit(cross([0, 1, 0], b)); const up = cross(b, r);
  const q: V3 = [o[0] - p.eye[0], o[1] - p.eye[1], o[2] - p.eye[2]];
  const col = (a: V3) => { const W = -dot(b, a); return [(p.cw / 2 - p.ox) * W + p.f * dot(r, a), (p.ch / 2 - p.oy) * W - p.f * dot(up, a), W]; };
  const [U, V, O] = [col(u), col(v), col(q)];
  return [U[0], V[0], O[0], U[1], V[1], O[1], U[2], V[2], O[2]];
}
// the rack's board in the scene: turned 0.22, leaning back 20 degrees, 1.9 times its size; the plane is set half way out to the drawers' fronts
const TURN = 0.22; const LEAN = Math.PI / 9; const S = 1.9;
const onRack = (x: number, y: number, z: number): V3 => { const y1 = y * Math.cos(LEAN) + z * Math.sin(LEAN); const z1 = -y * Math.sin(LEAN) + z * Math.cos(LEAN); return [S * (x * Math.cos(TURN) + z1 * Math.sin(TURN)), S * y1, S * (-x * Math.sin(TURN) + z1 * Math.cos(TURN))]; };
const RACK = { o: onRack(0, 0, 2.2), u: onRack(1, 0, 0), v: onRack(0, 1, 0) };
const FLOOR = { o: [0, 0, 0] as V3, u: [1, 0, 0] as V3, v: [0, 0, 1] as V3 };
const REF = paneOf(PICS.ref.w, PICS.ref.h, PICS.ref.top);
const REF_INV = { mat: inverse(planeMap(REF, FLOOR.o, FLOOR.u, FLOOR.v)), rack: inverse(planeMap(REF, RACK.o, RACK.u, RACK.v)) };
/** Picture pixels (the element is laid out at its box's size in the reference pane) to this pane's pixels. */
const picMap = (p: Pane, which: 'mat' | 'rack'): Map3 => {
  const on = which === 'mat' ? FLOOR : RACK; const [x, y] = PICS[which].box;
  return mul(mul(planeMap(p, on.o, on.u, on.v), REF_INV[which]), [1, 0, x, 0, 1, y, 0, 0, 1]);
};

/* ---------- the pieces ---------- */
const div = (style: string, html = '') => { const d = document.createElement('div'); d.setAttribute('aria-hidden', 'true'); d.style.cssText = style; d.innerHTML = html; return d; };
const ABS = 'position:absolute;left:0;top:0;';
/** A picture as its tiny soft copy, with the sharp one laid over it once it has come. */
function picture(which: 'mat' | 'rack', src = `${STILL}${which}.webp`): HTMLDivElement {
  const [, , w, h] = PICS[which].box; const el = div(`${ABS}width:${w}px;height:${h}px;transform-origin:0 0;will-change:transform`);
  const soft = div(`${ABS}width:100%;height:100%;background:url(${PICS[which].tiny}) 0 0/100% 100%;filter:blur(${which === 'mat' ? 5 : 3}px)`);
  const img = new Image(); img.alt = ''; img.decoding = 'sync'; img.style.cssText = `${ABS}width:100%;height:100%;opacity:0`;
  const sharp = () => { img.style.opacity = '1'; soft.remove(); };
  img.src = src; el.append(soft, img);
  // the mat runs out into the plain blue on its far sides (seen only on the way in: on a phone the window shows far more of it than its place does)
  if (which === 'mat') el.append(div(`${ABS}width:100%;height:100%;z-index:1;background:linear-gradient(0deg,${MAT},rgba(27,98,212,0) 26%),linear-gradient(270deg,${MAT},rgba(27,98,212,0) 14%)`));
  // (already in this browser's hands, as on the way in from a home page: shown sharp from the first frame)
  if (src.startsWith('data:') || (img.complete && img.naturalWidth)) sharp();
  const come = img.decode().then(() => { if (img.dataset.late && soft.parentNode) { img.style.transition = 'opacity .25s'; void img.offsetWidth; img.style.opacity = '1'; window.setTimeout(sharp, 260); } else sharp(); }, () => undefined);
  (el as HTMLDivElement & { come?: Promise<unknown> }).come = come;
  return el;
}
/** The two pictures themselves, as data addresses: a home page hands them over with the note, so the Bot page has them sharp in its very first frame. */
type Pics = { mat?: string; rack?: string };
const held: Pics = {};
export interface Stage { el: HTMLDivElement; place(w: number, h: number, top: number): void; ready: Promise<unknown>; late(): void; parts: HTMLDivElement[]; band: HTMLDivElement; tab(status: boolean): void }
/** The left side: the mat and the rack on it, as pictures. */
export function buildStage(given: Pics = {}): Stage {
  const el = div(`${ABS}width:100%;height:100%;background:${MAT};overflow:hidden`); const pane = div('position:absolute;left:0'); el.append(pane);
  const parts = [picture('mat', given.mat), picture('rack', given.rack)]; pane.append(...parts);
  // the plain blue the page's header stands on: the mat runs over the whole window while the view comes down, and the header brings this with it
  const band = div(`${ABS}width:100%;height:0;background:${MAT}`); el.append(band);
  let box = [1, 1, 0]; let prn: HTMLDivElement | null = null;
  const place = (w: number, h: number, top: number) => {
    box = [w, h, top]; const p = paneOf(w, h, top);
    band.style.height = `${top}px`; pane.style.top = `${top}px`; pane.style.width = `${p.cw}px`; pane.style.height = `${p.ch}px`;
    parts[0].style.transform = css(picMap(p, 'mat')); parts[1].style.transform = css(picMap(p, 'rack'));
    if (prn) { // the printer's picture: scaled from the pane it was taken in, about the point its camera looks at
      const pic = PICS.printers[stacked(w, h) ? 'tall' : 'wide']; const [rw, rh] = pic.ref; const k = p.ch / rh;
      prn.style.cssText = `position:absolute;left:${(p.cw - rw * k) / 2}px;top:0;width:${rw * k}px;height:${rh * k}px;background:url(${pic.tiny}) 0 0/100% 100%;filter:blur(${(rw * k) / 190}px);transform:scale(1.02)`;
    }
  };
  const all = Promise.all(parts.map((x) => (x as HTMLDivElement & { come?: Promise<unknown> }).come));
  return {
    el, place, parts, band, ready: all, late: () => parts.forEach((x) => { const img = x.querySelector('img'); if (img) img.dataset.late = '1'; }),
    tab(status) { if (status && !prn) { prn = div(''); pane.append(prn); } if (prn) { prn.hidden = !status; place(box[0], box[1], box[2]); if (!status) { prn.remove(); prn = null; } } },
  };
}

/* ---------- the move ---------- */
const glide = bezier(0.24, 0.1, 0.12, 1); const comeDown = bezier(0.16, 0.3, 0.1, 1);
const STEPS = 46;
const times = (duration: number, frame: (t: number) => Keyframe): Keyframe[] => Array.from({ length: STEPS + 1 }, (_, i) => ({ ...frame((i / STEPS) * duration), offset: i / STEPS, easing: 'linear' }));
/** Plays a list of frames, joined at `at` (the click, in Date.now() time). */
export class Play {
  all: Animation[] = [];
  constructor(readonly at: number) {}
  add(el: Element, frames: Keyframe[], duration: number, delay = 0, easing = 'linear') {
    const a = el.animate(frames, { duration, delay, easing, fill: 'both' }); a.currentTime = Date.now() - this.at; this.all.push(a); return a;
  }
  /** Everything goes back the way it came. */
  back(rate: number, end: number) { this.all.forEach((a) => { a.pause(); a.currentTime = end; a.playbackRate = -rate; a.play(); }); }
}
/** The view comes down from over the mat to the page's own camera: the rack rises into its slant as it does. */
function playStage(play: Play, stage: Stage, w: number, h: number, top: number) {
  const frames = (which: 'mat' | 'rack') => times(T.cam, (t) => { const e = comeDown(t / T.cam); return { transform: css(picMap(paneOf(w, h, top, mix(1.42, UP_PITCH, e), mix(1.9, 1, e)), which)) }; });
  play.add(stage.parts[0], frames('mat'), T.cam, T.camFrom); play.add(stage.parts[1], frames('rack'), T.cam, T.camFrom);
}
// the tablet's eyes, as shares of its screen (measured off public/images/mat/bot/face.webp)
const EYES = [0.357, 0.623]; const EYE = { w: 0.066, h: 0.118, y: 0.5 };
/** What makes the panel a tablet while it flies: its dark edge, its screen's colour and the two eyes. */
export interface Tablet { under: HTMLDivElement[]; screen: HTMLDivElement; eyes: HTMLDivElement[]; line: HTMLDivElement }
export function buildTablet(w: number, h: number): Tablet {
  const b = panelBox(w, h); const iw = b.w - b.pad * 2; const ew = iw * EYE.w; const eh = iw * EYE.h;
  const square = div(`${ABS}width:100%;height:100%;background:${CREAM}`);
  const body = div(`${ABS}width:100%;height:100%;background:${BEZEL};border-radius:34px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)`);
  const screen = div(`${ABS}width:100%;height:100%;z-index:9;background:linear-gradient(160deg,#f2e5d4,#eaddca)`);
  const eyes = EYES.map((x) => div(`position:absolute;left:${x * 100}%;top:${EYE.y * 100}%;width:${ew}px;height:${eh}px;margin:${-eh / 2}px 0 0 ${-ew / 2}px;z-index:10;border-radius:50%;background:#14171a`));
  const line = div(`position:absolute;left:50%;top:calc(50% + ${eh * 1.5}px);width:120px;height:4px;margin-left:-60px;z-index:10;border-radius:4px;background:rgba(24,32,79,.14);overflow:hidden;opacity:0`, `<div style="width:100%;height:100%;border-radius:4px;background:#18204f;transform:scaleX(0);transform-origin:0 0"></div>`);
  return { under: [square, body], screen, eyes, line };
}
const centre = (q: readonly Pt[]): Pt => [(q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4];
const span = (q: readonly Pt[]) => [(Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) + Math.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1])) / 2, (Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) + Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])) / 2];
/** `from`: the tablet's four corners on the screen at the click. `flyer` is laid out where the panel rests. */
function playTablet(play: Play, flyer: HTMLElement, parts: Tablet, from: readonly Pt[], w: number, h: number, shadow?: HTMLElement) {
  const b = panelBox(w, h); const c0 = centre(from); const c1: Pt = [b.x + b.w / 2, b.y + b.h / 2]; const [w0, h0] = span(from);
  const unitOf = from.map(([x, y]) => [(x - c0[0]) / w0, (y - c0[1]) / h0] as Pt); const rest: Pt[] = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  const at = (t: number) => {
    const e = glide(clamp(t / T.tablet, 0, 1));
    // it grows as a thing coming closer does (by shares, not by pixels), is square to the visitor before it arrives, and travels in an arc
    const W = w0 * (b.w / w0) ** e; const H = h0 * (b.h / h0) ** e; const faced = 1 - (1 - e) ** 1.6; const arc = Math.sin(Math.PI * e);
    const cx = mix(c0[0], c1[0], e) - arc * b.w * (stacked(w, h) ? 0.02 : 0.1); const cy = mix(c0[1], c1[1], e) - arc * b.h * (stacked(w, h) ? 0.16 : -0.02);
    const tip = arc * 0.05; // its top comes toward the visitor first
    const q = unitOf.map(([x, y], i) => { const X = mix(x, rest[i][0], faced); const Y = mix(y, rest[i][1], faced); return [cx + X * W * (1 - Y * 2 * tip), cy + Y * H] as Pt; });
    return { e, W, H, q };
  };
  const move = mul([1, 0, -b.x, 0, 1, -b.y, 0, 0, 1], [1, 0, 0, 0, 1, 0, 0, 0, 1]);
  flyer.style.transformOrigin = '0 0';
  play.add(flyer, times(T.tablet, (t) => ({ transform: css(mul(move, onto(at(t).q, b.w, b.h))) })), T.tablet);
  const fade = (a: number, z: number) => times(T.tablet, (t) => ({ opacity: clamp((at(t).e - a) / (z - a), 0, 1) }));
  play.add(parts.under[0], fade(0.955, 0.995), T.tablet);
  play.add(parts.under[1], fade(0.95, 0.72), T.tablet);
  // the eyes keep their shape while the panel is still the tablet's shape, and blink once as it lifts off
  const eye = times(T.tablet, (t) => { const { W, H } = at(t); const shut = Math.exp(-(((t - 150) / 48) ** 2)) * 0.9; return { transform: `scaleY(${((W / b.w / (H / b.h)) * (1 - shut)).toFixed(4)})` }; });
  parts.eyes.forEach((x) => play.add(x, eye, T.tablet));
  if (shadow) play.add(shadow, times(T.tablet, (t) => { const s = at(t); const up = Math.sin(Math.PI * Math.min(1, s.e * 1.15)); return { transform: css(mul(move, onto(s.q.map(([x, y]) => [x - s.W * 0.16 * up - 4, y + s.H * 0.12 * up + 4] as Pt), b.w, b.h))), opacity: 0.5 * (1 - clamp((s.e - 0.6) / 0.35, 0, 1)) }; }), T.tablet);
}
/** A line that fills while something is still on its way, shown only if it takes long enough to notice. */
export function playLine(line: HTMLElement, from: number) {
  const now = Date.now(); const join = (a: Animation) => { a.currentTime = now - from; return a; };
  return [join(line.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, fill: 'both' })), join((line.firstElementChild as HTMLElement).animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(.6)', offset: 0.25 }, { transform: 'scaleX(.94)' }], { duration: 9000, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' }))];
}

/* ---------- leaving a home page ---------- */
let warmed = false;
/** Fetch what the Bot page needs, into the browser's own store: nothing of it runs here. */
export function warmBot(): void {
  if (warmed) return; warmed = true;
  const net = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection; if (net?.saveData) return;
  const get = (url: string) => fetch(url, { credentials: 'same-origin', priority: 'low' } as RequestInit);
  (['mat', 'rack'] as const).forEach((x) => { void fetch(`${STILL}${x}.webp`).then((r) => r.blob()).then((b) => { const f = new FileReader(); f.onload = () => { held[x] = String(f.result); const i = new Image(); i.src = held[x]!; }; f.readAsDataURL(b); }).catch(() => undefined); });
  void get(BOT_PAGE).then((r) => r.text()).then(async (html) => {
    const doc = new DOMParser().parseFromString(html, 'text/html'); const base = `${location.origin}${BOT_PAGE}/`;
    const files = [...doc.querySelectorAll('link[rel="modulepreload"],link[rel="preload"]')].map((x) => new URL(x.getAttribute('href') || '', base).href);
    await Promise.all([0, 1, 2, 3].map(async () => { for (let f = files.shift(); f; f = files.shift()) await get(f).then((r) => r.arrayBuffer()).catch(() => undefined); }));
  }).catch(() => undefined);
}
export interface LeaveOptions { href: string; from: readonly Pt[]; reduced: boolean; started?(): void; returned?(ms: number): void; ended?(): void }
let away: (() => void) | null = null;
/**
 * Leave for the Bot page. `from`: the tablet's corners on the screen. `returned`: the visitor is back on this page (the
 * browser kept it) or called it off with Escape, and the tablet is on its way back to its place (ms); `ended`: it is there.
 */
export function leaveForBot(o: LeaveOptions): void {
  if (away) return;
  const w = innerWidth; const h = innerHeight; const at = Date.now(); const b = panelBox(w, h);
  const host = div('position:fixed;inset:0;z-index:2147482000;overflow:hidden;pointer-events:auto;contain:strict');
  host.dataset.botHandoff = ''; const stage = buildStage(held); const tablet = buildTablet(w, h); const play = new Play(at); const top = headerFor(w, h);
  stage.place(w, h, top); if (!o.reduced) stage.band.hidden = true;
  const flyer = div(`position:absolute;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;will-change:transform`);
  const paper = div(`position:absolute;inset:${b.pad}px;border-radius:18px;overflow:hidden;background:${PAPER}`); paper.append(tablet.screen, ...tablet.eyes, tablet.line); flyer.append(...tablet.under, paper);
  const shadow = div(`position:absolute;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;transform-origin:0 0;border-radius:34px;background:#020a2c;filter:blur(26px)`);
  let line: Animation[] = [];
  if (o.reduced) { host.append(stage.el, flyer); tablet.under[1].remove(); play.add(host, [{ opacity: 0 }, { opacity: 1 }], 180); } else {
    host.append(stage.el, shadow, flyer);
    play.add(stage.el, [{ opacity: 0 }, { opacity: 1 }], T.matSet - T.matIn, T.matIn, 'ease-in-out');
    playStage(play, stage, w, h, top); playTablet(play, flyer, tablet, o.from, w, h, shadow);
  }
  document.body.append(host); o.started?.();
  const note = () => { try { sessionStorage.setItem(STORE, JSON.stringify({ at, from: o.from, w, h, reduced: o.reduced, pics: held })); } catch { /* the page opens as on a direct visit */ } };
  const ask = window.setTimeout(() => { asked = true; note(); location.assign(o.href); }, o.reduced ? 190 : T.ask);
  const wait = window.setTimeout(() => { line = playLine(tablet.line, Date.now()); }, 1700);
  let asked = false;
  const end = o.reduced ? 180 : T.tablet + 80;
  const home = () => {
    if (!away) return; away = null; window.clearTimeout(ask); window.clearTimeout(wait); line.forEach((a) => a.cancel());
    try { sessionStorage.removeItem(STORE); } catch { /* nothing kept */ }
    host.style.pointerEvents = 'none'; const ms = end / 1.9; play.back(1.9, Math.min(end, Math.max(60, Date.now() - at))); o.returned?.(ms);
    window.setTimeout(() => { host.remove(); o.ended?.(); }, ms);
    removeEventListener('pageshow', shown); removeEventListener('keydown', key, true);
  };
  const shown = (e: PageTransitionEvent) => { if (e.persisted) home(); };
  const key = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); if (asked) window.stop(); home(); };
  away = home; addEventListener('pageshow', shown); addEventListener('keydown', key, true);
}
/** The header's height at this window's size: as the Bot page last measured it here, or the usual one. */
function headerFor(w: number, h: number): number {
  const usual = headerOf(w, h); if (usual) return usual;
  // (901 to 1319 wide: the sentence takes one line or two above the tabs)
  return w * 0.55 - 44 > 690 ? 148 : 171;
}

/* ---------- arriving on the Bot page ---------- */
interface Note { at: number; from: Pt[]; w: number; h: number; reduced: boolean; pics?: Pics }
export interface Arrival { early: { tab?: string; pick?: string; talk?: boolean }; prints(w: number, h: number, top: number): void; reveal(canvas: HTMLElement): void; leave(): void; stacked: typeof stacked; header(): number }
/** Runs in the page's HTML, right after its body is parsed and before the first paint. */
export function arrive(): Arrival {
  const $ = (q: string) => document.querySelector<HTMLElement>(q)!; const body = document.body; const soft = $('#soft'); const side = $('#side'); const win = $('#side .win');
  let note: Note | null = null;
  try { note = JSON.parse(sessionStorage.getItem(STORE) || 'null'); sessionStorage.removeItem(STORE); } catch { note = null; }
  const fresh = !!note && Date.now() - note.at < 60000 && performance.getEntriesByType('navigation').every((n) => (n as PerformanceNavigationTiming).type === 'navigate');
  if (fresh) history.replaceState({ ...(history.state || {}), fromHome: true }, '');
  const early: Arrival['early'] = {}; const stage = buildStage(fresh && note?.pics || {}); soft.append(stage.el);
  const measure = () => { const i = $('#intro'); return Math.round(i.offsetTop + i.offsetHeight) + 4; }; // (where it rests, not where its entrance has it)
  const prints = (w: number, h: number, top: number) => {
    const tall = stacked(w, h); const cw = tall ? w : Math.round(w * 0.55); const ch = (tall ? Math.round(h * 0.44) : h) - top; const small = !tall && h < 560;
    const put = (k: string, x: number, y: number, pw: number) => { const e = $(`.print[data-k=${k}]`); e.style.setProperty('--x', `${Math.round(x)}px`); e.style.setProperty('--y', `${Math.round(y)}px`); e.style.setProperty('--w', `${Math.round(pw)}px`); };
    const simB = tall ? 0 : small ? 8 : 14; const bar = tall ? 0 : ($('#sim').offsetHeight || 54) + 12; document.documentElement.style.setProperty('--sim-b', `${simB}px`);
    const m = tall || small ? 10 : 24; const right = cw - m; const wR = Math.min(Math.round(cw * 0.27) - m, ch * 0.95); const rW = Math.min(cw * 0.36, ch * 0.325);
    if (tall) put('rack', right - wR, top + (ch - wR * 0.68) / 2, wR); else put('rack', right - rW, top + ch - rW * 0.69 - (small ? 8 : 18), rW); // wide: in the empty corner below the rack's raised end
    const hS = ch - (tall ? 0 : simB + bar) - (tall || small ? 14 : 22); const W = Math.min(cw * (tall ? 0.39 : 0.36), hS / 1.5); const y0 = top + (tall ? 7 : 12) + Math.max(0, (hS - W * 1.48) / 2); const x0 = right - W;
    put('printers', x0, y0, W); put('printer', x0 - W * 0.01, y0 + W * 0.64, W * 0.54); put('light', x0 + W * 0.55, y0 + W * 0.73, W * 0.46);
  };
  const place = () => { const top = measure(); stage.place(innerWidth, innerHeight, top); prints(innerWidth, innerHeight, top); };
  place(); addEventListener('resize', place); void document.fonts?.ready.then(place);

  // the line on the chosen tab, while the 3D is still on its way
  const line = $('#load'); let lines = playLine(line, Date.now() + 500);
  // a click before the 3D is here is answered at once and finished when it lands
  const tabTo = (t: string) => { early.tab = t; body.classList.toggle('t-status', t === 'status'); body.classList.toggle('t-bot', t === 'bot'); document.querySelectorAll<HTMLElement>('#tabs button').forEach((x) => x.setAttribute('aria-checked', String(x.dataset.t === t))); stage.tab(t === 'status'); place(); };
  const press = (e: Event) => {
    const x = (e.target as Element).closest<HTMLElement>('#tabs button,#toPrinters,#talkGo,#pick .grid button,#pick .res button'); if (!x) return; e.stopPropagation();
    if (x.id === 'talkGo') early.talk = true; else if (x.id === 'toPrinters') tabTo('status'); else if (x.dataset.t) tabTo(x.dataset.t);
    else { early.pick = x.dataset.n; document.querySelectorAll('#pick .on').forEach((o) => o.classList.remove('on')); document.querySelectorAll(`#pick [data-n="${x.dataset.n}"]`).forEach((o) => o.classList.add('on')); }
  };
  document.addEventListener('click', press, true);
  if (new URLSearchParams(location.search).get('tab') === 'status') tabTo('status');

  let settled = 0; // when the 3D may take over from the pictures
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (fresh && note && !note.reduced && !still && note.w === innerWidth && note.h === innerHeight) {
    const w = innerWidth; const h = innerHeight; const top = measure(); const play = new Play(note.at); const tablet = buildTablet(w, h); const late = Math.max(Date.now() + 30, note.at + T.show);
    side.prepend(...tablet.under); side.style.background = 'transparent'; win.append(tablet.screen, ...tablet.eyes);
    playStage(play, stage, w, h, top); playTablet(play, side, tablet, note.from, w, h);
    settled = Math.max(note.at + T.camFrom + T.cam - 120, Date.now());
    const on = (el: Element, frames: Keyframe[], ms: number, delay = 0, easing = 'cubic-bezier(.16,.84,.3,1)') => el.animate(frames, { duration: ms, delay: late - Date.now() + delay, easing, fill: 'backwards' });
    // the header comes down, the photograph is laid, the panel's own things come up on the screen
    on($('#close'), [{ transform: 'translateY(-90px)' }, { transform: 'none' }], 520); on($('#intro'), [{ transform: 'translateY(-170px)' }, { transform: 'none' }], 620, 30); on(stage.band, [{ transform: 'translateY(-100%)' }, { transform: 'none' }], 620, 30);
    on($('#prints'), [{ transform: stacked(w, h) ? `translate(${w * 0.34}px,-30px) rotate(9deg)` : `translate(${w * 0.05}px,${h * 0.42}px) rotate(5deg)` }, { transform: 'none' }], 700, 60);
    [...document.querySelectorAll('#pick .mock,#pick .sec,#pick .lst')].forEach((x, i) => on(x, [{ transform: 'translateY(26px)' }, { transform: 'none' }], 560, i * 45));
    tablet.screen.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: late - Date.now() + 130, easing: 'ease-out', fill: 'both' });
    // the eyes go to the face in "Talk to bot"
    const face = $('#talkGo agent-robot-avatar'); let x = 0; let y = 0; for (let n: HTMLElement | null = face; n && n !== win; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
    const paper = { w: win.clientWidth, h: win.clientHeight }; const seen = y < paper.h - 20;
    tablet.eyes.forEach((eye, i) => {
      const k = 8 / eye.offsetWidth; const ky = 9 / eye.offsetHeight; const dx = x + 26 + (i ? 7.4 : -7.4) - paper.w * EYES[i]; const dy = y + 27.3 - paper.h * EYE.y;
      eye.animate([{ translate: '0 0', scale: '1 1', opacity: 1 }, { opacity: 1, offset: 0.86 }, { translate: `${dx}px ${seen ? dy : paper.h * 0.6}px`, scale: `${k} ${ky}`, opacity: 0 }], { duration: 560, delay: late - Date.now(), easing: 'cubic-bezier(.3,.1,.1,1)', fill: 'both' });
    });
    face.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: 470, delay: late - Date.now(), fill: 'backwards' });
    window.setTimeout(() => { play.all.forEach((a) => a.cancel()); side.style.background = ''; side.style.transformOrigin = ''; [...tablet.under, tablet.screen, ...tablet.eyes].forEach((e) => e.remove()); }, Math.max(note.at + T.tablet, late + 600) - Date.now() + 40);
  }
  stage.late();

  return {
    early, prints, stacked, header: measure,
    /** The 3D has drawn its first frame: it takes the pictures' place once they have come to rest. */
    reveal(canvas) {
      document.removeEventListener('click', press, true); removeEventListener('resize', place);
      lines.forEach((a) => a.cancel()); lines = []; line.remove();
      canvas.style.opacity = '0'; canvas.style.visibility = '';
      setTimeout(() => { canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'linear' }).onfinish = () => soft.remove(); canvas.style.opacity = ''; }, Math.max(0, settled - Date.now()));
    },
    /** Back to the mat: to the home page as it was left when the visitor came from it, else to a fresh one. */
    leave() { if (history.state?.fromHome) history.back(); else location.assign('/'); },
  };
}
