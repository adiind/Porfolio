/**
 * The circuit the mat turns into when Self is clicked: procedural, seeded, deterministic.
 * Everything is in page pixels on the home's 1440 by 900 drawing (x right, y down). The mat's thin lines are every 24 px
 * (x = 16, y = 4 mod 24) and its crosses every 120 (x = 40, y = 4 mod 120), at scroll 0. Buses keep a 6 or 12 px pitch
 * but are not snapped to the mat's lines; only the stitching vias sit on its crosses.
 *
 * It knows nothing about where the things on the mat lie: the traces belong to the mat and pass under everything.
 *
 * How it grows, like a board laid out by hand:
 *  1. the chip: 16 pins on each side of the Self block, escaping in three groups that spread out at 45 degrees;
 *  2. buses: each group walks outward as one bundle (its tracks keep their spacing through every 45-degree bend), jogs,
 *     forks (some tracks peel off), and ends in staggered vias or in a part (an IC, or a register of bits that it feeds);
 *  3. taps: one or two tracks peel off a bus into open board and end in a small part that sends short buses of its own.
 * It does not fill the mat (Adi, 2026-12-01: "I don't think we need to cover up the entire mat"): it is dense round the
 * chip and thins out with distance (REACH). Buses end there cleanly, in a via, a pad or a part, never cut off; a few long
 * ones run on, each to a part of its own. Everything that lights is reached by a drawn trace.
 * Every point carries `t`: how far the signal has run from the chip to reach it (page pixels along the traces).
 */

export type Cls = 'fine' | 'mid' | 'power' | 'data';
/** Half-width of the lit core, spacing of a bus, brightness. */
export const CLASSES: Record<Cls, { pitch: number; w: number; glow: number }> = {
  fine: { pitch: 6, w: 0.95, glow: 0.9 },
  mid: { pitch: 12, w: 1.55, glow: 1 },
  power: { pitch: 18, w: 2.5, glow: 0.95 },
  data: { pitch: 12, w: 0.55, glow: 0.55 },
};

export interface Track { pts: number[]; ts: number[]; w: number; glow: number; data: boolean }
/** A pad: rect (round 0) to round (1); hole: drill radius in px (0 none); rot in radians. */
export interface Pad { x: number; y: number; w: number; h: number; round: number; hole: number; rot: number; t: number; glow: number }
export interface Body { x: number; y: number; w: number; h: number; t: number; kind: 'ic' | 'register' }
export interface Glyph { x: number; y: number; size: number; bit: number; t: number; glow: number }
export interface Circuit { tracks: Track[]; pads: Pad[]; bodies: Body[]; glyphs: Glyph[]; maxT: number; domain: { x0: number; y0: number; x1: number; y1: number } }

const DX = [1, 1, 0, -1, -1, -1, 0, 1];
const DY = [0, 1, 1, 1, 0, -1, -1, -1];
const R2 = Math.SQRT1_2;
const ux = (d: number) => DX[((d % 8) + 8) % 8] * (d % 2 ? R2 : 1);
const uy = (d: number) => DY[((d % 8) + 8) % 8] * (d % 2 ? R2 : 1);
const wrap = (d: number) => ((d % 8) + 8) % 8;
/** +n, the side a positive offset lies on: turning toward it is d + 1 */
const nx = (d: number) => -uy(d);
const ny = (d: number) => ux(d);

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Which bits of the board are taken: 2 px cells, capsules marked and tested. Each mark carries a stamp, so a walker can
 * test its next run while ignoring only the run it has just drawn (that run is marked at once, so no other bus can
 * cross it, however the walkers take turns).
 */
class Occupancy {
  readonly cell = 2;
  readonly nx: number;
  readonly ny: number;
  readonly a: Int32Array;
  readonly x0: number;
  readonly y0: number;
  constructor(x0: number, y0: number, x1: number, y1: number) {
    this.x0 = x0; this.y0 = y0;
    this.nx = Math.ceil((x1 - x0) / this.cell);
    this.ny = Math.ceil((y1 - y0) / this.cell);
    this.a = new Int32Array(this.nx * this.ny);
  }
  private walk(ax: number, ay: number, bx: number, by: number, r: number, hit: (i: number) => boolean): boolean {
    const c = this.cell;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - this.x0) / c));
    const i1 = Math.min(this.nx - 1, Math.ceil((Math.max(ax, bx) + r - this.x0) / c));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by) - r - this.y0) / c));
    const j1 = Math.min(this.ny - 1, Math.ceil((Math.max(ay, by) + r - this.y0) / c));
    const vx = bx - ax; const vy = by - ay; const ll = vx * vx + vy * vy || 1e-9;
    const rr = r * r;
    for (let j = j0; j <= j1; j++) {
      const py = this.y0 + (j + 0.5) * c;
      for (let i = i0; i <= i1; i++) {
        const px = this.x0 + (i + 0.5) * c;
        const k = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / ll));
        const dx = px - (ax + vx * k); const dy = py - (ay + vy * k);
        if (dx * dx + dy * dy <= rr && hit(j * this.nx + i)) return true;
      }
    }
    return false;
  }
  mark(ax: number, ay: number, bx: number, by: number, r: number, stamp = -1) { this.walk(ax, ay, bx, by, r, (i) => { if (this.a[i] === 0 || stamp === -1) this.a[i] = stamp; return false; }); }
  free(ax: number, ay: number, bx: number, by: number, r: number, ignore = 0) { return !this.walk(ax, ay, bx, by, r, (i) => this.a[i] !== 0 && this.a[i] !== ignore); }
  rect(x: number, y: number, w: number, h: number, pad: number, set: boolean, ignore = 0): boolean {
    const c = this.cell;
    const i0 = Math.max(0, Math.floor((x - pad - this.x0) / c)); const i1 = Math.min(this.nx - 1, Math.ceil((x + w + pad - this.x0) / c));
    const j0 = Math.max(0, Math.floor((y - pad - this.y0) / c)); const j1 = Math.min(this.ny - 1, Math.ceil((y + h + pad - this.y0) / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const v = this.a[j * this.nx + i];
      if (set) this.a[j * this.nx + i] = -1; else if (v !== 0 && v !== ignore) return false;
    }
    return true;
  }
  /** Share of free cells in a box. */
  emptiness(x: number, y: number, w: number, h: number) {
    const c = this.cell; let n = 0; let f = 0;
    for (let j = Math.max(0, Math.floor((y - this.y0) / c)); j < Math.min(this.ny, Math.ceil((y + h - this.y0) / c)); j += 2) {
      for (let i = Math.max(0, Math.floor((x - this.x0) / c)); i < Math.min(this.nx, Math.ceil((x + w - this.x0) / c)); i += 2) { n++; if (!this.a[j * this.nx + i]) f++; }
    }
    return n ? f / n : 0;
  }
}

interface Walker {
  cls: Cls; pitch: number; w: number; glow: number;
  ids: number[]; offs: number[];
  pts: number[]; ts: number[]; dirs: number[]; dirIn: number;
  d: number; H: number; T: number; run: number; budget: number;
  /** the stamp of the run drawn last: its own next run may touch it at the bend (nothing else may) */
  pending: number;
  /** runs left that must go straight on (after a fork, so the tracks join without a kink) */
  straight: number;
  /** a jog: come back to the heading after this diagonal */
  jog: boolean;
  /** how to end when blocked or spent */
  depth: number;
  /** skip the first part of the first run's test (a fork's children start inside their parent's band) */
  skip: number;
  /** a peeled branch's first bend */
  peelTo?: number;
  /** (a spent tap or leaf has been given one more run to square up) */
  squared?: boolean;
  /** (times a spent tap has walked on to find room for its part) */
  tries?: number;
  /**
   * bus: forks, taps, ends near the edge of REACH (in a part, which may send it on, or in vias); far: one of the few long
   * buses, runs on to REACH_FAR and ends in a part; tap: a short branch ending in a small part that grows leaves;
   * leaf: a short bus from such a part, ending in vias
   */
  role: 'bus' | 'far' | 'tap' | 'leaf';
}

/**
 * How far the circuit reaches from the chip, in page pixels: an ellipse round the chip, longer to the right and down,
 * where most of the mat lies. Within 0.78 of it the board is dense; from there its buses end; nothing but the few long
 * buses goes past 1. About 60% of the 1440 by 900 view carries the circuit; the far corners stay dark.
 */
const REACH = { left: 540, right: 660, up: 300, down: 450 };
const REACH_FAR = 1.42;
/** Where things may end: on screen, so every end is seen ending (the 1440 by 900 drawing, a little in). */
const FRAME = { x0: 18, y0: 8, x1: 1422, y1: 888 };

export function buildCircuit(opts: { cx: number; cy: number; half: number; seed: number }): Circuit {
  const rnd = mulberry32(opts.seed);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
  const range = (a: number, b: number) => a + rnd() * (b - a);
  const occ = new Occupancy(FRAME.x0 - 40, FRAME.y0 - 40, FRAME.x1 + 40, FRAME.y1 + 40);
  const S = { x: opts.cx, y: opts.cy };
  const onFrame = (x: number, y: number) => x > FRAME.x0 && x < FRAME.x1 && y > FRAME.y0 && y < FRAME.y1;
  /** how far out a point is: 1 on the edge of REACH */
  const reach = (x: number, y: number) => { const dx = x - S.x; const dy = y - S.y; return Math.hypot(dx / (dx < 0 ? REACH.left : REACH.right), dy / (dy < 0 ? REACH.up : REACH.down)); };

  /** (from: where a data track's ones and zeros begin, past the chip's escape) */
  const tracks: Array<{ pieces: number[][]; tpieces: number[][]; w: number; glow: number; data: boolean; trim: number; from: number }> = [];
  const pads: Pad[] = [];
  const bodies: Body[] = [];
  const glyphs: Glyph[] = [];
  const newTrack = (cls: Cls, glow = 1) => { const c = CLASSES[cls]; tracks.push({ pieces: [], tpieces: [], w: c.w, glow: c.glow * glow * range(0.86, 1.12), data: cls === 'data', trim: 0, from: 0 }); return tracks.length - 1; };
  const via = (x: number, y: number, r: number, t: number, glow = 1) => pads.push({ x, y, w: r * 2, h: r * 2, round: 1, hole: r * 0.42, rot: 0, t, glow });
  const smd = (x: number, y: number, w: number, h: number, t: number, glow = 1) => pads.push({ x, y, w, h, round: 0.18, hole: 0, rot: 0, t, glow });

  // ---- 0. the block itself is taken ----
  const hb = opts.half;
  occ.rect(S.x - hb, S.y - hb, hb * 2, hb * 2, 1, true);

  const walkers: Walker[] = [];
  /** every walker that ever ran (their centre lines become the tracks) */
  const finished: Walker[] = [];
  const spawn = (w: Omit<Walker, 'pts' | 'ts' | 'dirs' | 'pending' | 'run'> & { x: number; y: number }) => {
    const { x, y, ...rest } = w;
    const wk: Walker = { ...rest, pts: [x, y], ts: [w.T], dirs: [], pending: 0, run: 0 };
    walkers.push(wk); finished.push(wk);
  };
  const bandOf = (k: number, pitch: number, w: number) => ((k - 1) / 2) * pitch + w + 1.2;

  // ---- 1. the chip's pins and their escape ----
  // per side: 16 pins at 6 px; three groups spread to their bus pitch and away from each other
  const N = 16;
  const sideCls: Cls[][] = [
    ['fine', 'data', 'fine'], // east
    ['fine', 'data', 'fine'], // south
    ['fine', 'mid', 'fine'], // west
    ['fine', 'data', 'mid'], // north
  ];
  const groups = [[0, 5], [5, 11], [11, 16]];
  for (let side = 0; side < 4; side++) {
    const d = side * 2; // E, S, W, N
    const ox = ux(d); const oy = uy(d); const lx = nx(d); const ly = ny(d);
    const p = (i: number) => (i - (N - 1) / 2) * 6;
    groups.forEach(([a, b], g) => {
      const cls = sideCls[side][g];
      const pitch = CLASSES[cls].pitch;
      const k = b - a;
      const centre = g === 1 ? 0 : (g === 0 ? -1 : 1) * (pitch * (k - 1) / 2 + 3 * 6 + (sideCls[side][1] === 'fine' ? 0 : 1) * 30 + 12);
      const ids: number[] = []; const offs: number[] = [];
      const at = (along: number, across: number) => [S.x + ox * (hb + along) + lx * across, S.y + oy * (hb + along) + ly * across];
      let longest = 0;
      for (let i = a; i < b; i++) longest = Math.max(longest, Math.abs(centre + (i - a - (k - 1) / 2) * pitch - p(i)));
      for (let i = a; i < b; i++) {
        const q = centre + (i - a - (k - 1) / 2) * pitch;
        const shift = q - p(i);
        const id = newTrack(cls);
        ids.push(id); offs.push(q - centre);
        // pad under the block's edge, straight out, 45 degrees across, straight to the launch line
        const a0 = 12;
        const launch = a0 + longest + 10;
        const P0 = at(-5, p(i)); const P1 = at(a0, p(i)); const P2 = at(a0 + Math.abs(shift), q); const P3 = at(launch, q);
        const pts = [...P0, ...P1, ...P2, ...P3];
        let T = 0; const ts = [0];
        for (let s = 1; s < 4; s++) { T += Math.hypot(pts[s * 2] - pts[s * 2 - 2], pts[s * 2 + 1] - pts[s * 2 - 1]); ts.push(T); }
        // (the whole group arrives at the launch line together, as a bus does)
        const T0 = 27 + longest * 1.414;
        tracks[id].pieces.push(pts); tracks[id].tpieces.push(ts.map((v) => (v * T0) / T));
        tracks[id].from = T0;
        const [px, py] = at(3, p(i));
        pads.push({ x: px, y: py, w: side % 2 ? 2.6 : 9, h: side % 2 ? 9 : 2.6, round: 0.2, hole: 0, rot: 0, t: 0, glow: 1.1 });
        for (let s = 0; s < 3; s++) occ.mark(pts[s * 2], pts[s * 2 + 1], pts[s * 2 + 2], pts[s * 2 + 3], CLASSES[cls].w + 1.2);
      }
      const L = at(12 + longest + 10, centre);
      const T0 = 27 + longest * 1.414;
      // the outer groups splay away at 45 degrees before heading out; the middle goes straight
      const splay = g === 1 ? 0 : g === 0 ? -1 : 1;
      const far = (g === 1 && side !== 3) || (side === 3 && g === 2);
      spawn({ cls, pitch, w: CLASSES[cls].w, glow: 1, ids, offs, dirIn: d, d, H: d, T: T0, budget: 2600, straight: 1, jog: false, depth: 0, skip: 0, role: far ? 'far' : 'bus', x: L[0], y: L[1] });
      if (splay) walkers[walkers.length - 1].peelTo = wrap(d + splay);
    });
  }
  // power: two thick pairs from opposite corners of the block, diagonally out
  for (const [cxs, cys, dd, h] of [[1, -1, 7, 6], [-1, 1, 3, 4], [-1, -1, 5, 4], [1, 1, 1, 2]] as const) {
    const ids = [newTrack('power'), newTrack('power')];
    spawn({ cls: 'power', pitch: 18, w: CLASSES.power.w, glow: 1, ids, offs: [-9, 9], dirIn: dd, d: dd, H: h, T: 6, budget: 700, straight: 1, jog: false, depth: 2, skip: 0, role: 'bus', x: S.x + cxs * (hb + 4), y: S.y + cys * (hb + 4) });
  }

  // ---- 2. the walk: whoever has run least goes next, so the buses share the board fairly ----
  const outward = (x: number, y: number) => {
    const a = Math.atan2(y - S.y, x - S.x);
    return wrap(Math.round(a / (Math.PI / 4)));
  };
  /** one 45-degree step from d toward h (or d itself) */
  const toward = (d: number, h: number) => (d === h ? d : wrap(d + (wrap(h - d) <= 4 ? 1 : -1)));
  const limitOf = (wk: Walker) => (wk.role === 'far' ? REACH_FAR : wk.role === 'tap' ? 0.92 : 1);
  const minSeg = (wk: Walker) => Math.max(10, bandOf(wk.ids.length, wk.pitch, wk.w) * 0.9 + 6);
  const commit = (wk: Walker, x: number, y: number, d: number) => {
    const n = wk.pts.length;
    const lx = wk.pts[n - 2]; const ly = wk.pts[n - 1];
    const R = bandOf(wk.ids.length, wk.pitch, wk.w);
    wk.pending = ++stamps;
    occ.mark(lx, ly, x, y, R, wk.pending);
    wk.T += Math.hypot(x - lx, y - ly);
    wk.pts.push(x, y); wk.ts.push(wk.T); wk.dirs.push(d); wk.d = d;
    wk.budget -= Math.hypot(x - lx, y - ly);
  };
  let stamps = 0;
  /** the walker's last run stops being its own: from here on it blocks it too */
  const flush = (wk: Walker) => { wk.pending = 0; };
  /**
   * Try to go `len` in direction d; shortens before giving up. 'edge': the walker's reach (or the screen) stops it here,
   * and it should end where it is rather than creep along the edge (that would draw the edge as a line).
   */
  const tryRun = (wk: Walker, d: number, len: number): 'ok' | 'blocked' | 'edge' => {
    // (never a bend sharper than 45 degrees: a sharper one would fold the bus's offset tracks over themselves)
    const prev = wk.dirs.length ? wk.dirs[wk.dirs.length - 1] : wk.dirIn;
    if (Math.min(wrap(d - prev), wrap(prev - d)) > 1) return 'blocked';
    const n = wk.pts.length;
    const x = wk.pts[n - 2]; const y = wk.pts[n - 1];
    const R = bandOf(wk.ids.length, wk.pitch, wk.w);
    // (a fork's child starts inside its parent's rounded end: its first run must get clear of it)
    const min = Math.max(minSeg(wk), wk.skip + 6);
    const lim = limitOf(wk);
    // the farthest it may go this way and stay within its reach and on screen (the whole band, not just its middle)
    let room = Math.max(len, min);
    const fits = (L: number) => { const ex = x + ux(d) * (L + R); const ey = y + uy(d) * (L + R); return reach(ex, ey) <= lim && onFrame(ex + nx(d) * R, ey + ny(d) * R) && onFrame(ex - nx(d) * R, ey - ny(d) * R); };
    if (!fits(room)) { let lo = 0; let hi = room; for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; } room = Math.floor(lo / 6) * 6; }
    if (room < min) return 'edge';
    for (let L = room; L >= min; L = L > min * 1.6 ? Math.round(L * 0.6) : L - 100) {
      const ex = x + ux(d) * L; const ey = y + uy(d) * L;
      const from = Math.max(R + 2, wk.skip);
      if (occ.free(x + ux(d) * from, y + uy(d) * from, ex, ey, R, wk.pending)) {
        wk.skip = 0;
        commit(wk, ex, ey, d);
        if (room < len) wk.budget = Math.min(wk.budget, 1);
        return 'ok';
      }
    }
    return 'blocked';
  };
  /** End a walker's tracks; false if a spent tap found no room for its part and walks on a little to look for some. */
  const endTracks = (wk: Walker, spent = false): boolean => {
    // (the last run is marked after the part is placed: its rounded end would otherwise take the part's own spot)
    const n = wk.pts.length;
    const x = wk.pts[n - 2]; const y = wk.pts[n - 1];
    const d = wk.d;
    const k = wk.ids.length;
    const e = reach(x, y);
    // a part, when there is room ahead: a tap's small part grows leaves; a bus's part takes the bus (and, near the chip,
    // sends it on from its far side); a long bus ends at a part of its own
    const placed = d % 2 === 0 && (
      (wk.role === 'tap' && rnd() < 0.92 && tryPart(wk, x, y, d, 'hub'))
      || (wk.role === 'leaf' && wk.depth < 6 && e < 0.86 && rnd() < 0.5 && tryPart(wk, x, y, d, 'hub'))
      || (wk.role === 'far' && k >= 2 && tryPart(wk, x, y, d, 'end'))
      || (wk.role === 'bus' && k >= 3 && wk.depth < 3 && rnd() < 0.6 && tryPart(wk, x, y, d, e < 0.72 && rnd() < 0.75 ? 'relay' : 'end')));
    if (!placed && spent && wk.role === 'tap' && (wk.tries ?? 0) < 3 && e < 0.85) { wk.tries = (wk.tries ?? 0) + 1; wk.budget = 48; return false; }
    flush(wk);
    if (placed) return true;
    // otherwise staggered vias (a fine bus has no room for a via on every track side by side)
    const r = wk.cls === 'power' ? 6 : wk.cls === 'fine' ? 2.9 : 3.8;
    const stag = wk.pitch < r * 2 + 2;
    wk.ids.forEach((id, i) => {
      const back = stag && i % 2 ? 9 : 0;
      tracks[id].trim = back;
      const o = wk.offs[i];
      via(x + nx(d) * o - ux(d) * back, y + ny(d) * o - uy(d) * back, r, wk.T - back, 1);
    });
    return true;
  };
  /** short buses out of a small part's sides (each ends in vias) */
  const leaves = (cxp: number, cyp: number, bw: number, bh: number, sides: number[], t: number, depth: number) => {
    for (const sd of sides) {
      const half = sd % 4 === 0 ? bw / 2 : bh / 2;
      const sideLen = sd % 4 === 0 ? bh : bw;
      const cls: Cls = rnd() < 0.5 ? 'data' : 'fine';
      const pitch = CLASSES[cls].pitch;
      const k = Math.max(1, Math.min(Math.floor((sideLen - 8) / pitch) + 1, pick([2, 3, 4, 4, 5])));
      const ids = Array.from({ length: k }, () => newTrack(cls, 0.85));
      const offs = ids.map((_, i) => (i - (k - 1) / 2) * pitch);
      const sx = cxp + ux(sd) * (half + 4); const sy = cyp + uy(sd) * (half + 4);
      ids.forEach((_, i) => smd(sx + nx(sd) * offs[i], sy + ny(sd) * offs[i], sd % 4 === 0 ? 7 : 2.8, sd % 4 === 0 ? 2.8 : 7, t + 8, 0.95));
      spawn({ cls, pitch, w: CLASSES[cls].w, glow: 0.85, ids, offs, dirIn: sd, d: sd, H: sd, T: t + 10, budget: range(60, 230), straight: 1, jog: false, depth, skip: 5, role: 'leaf', x: sx, y: sy });
    }
  };
  /**
   * A part where a bus ends: 'relay' sends the bus on from its far side; 'end' is where the bus goes (its other sides
   * have pins with short stubs); 'hub' is a tap's small part, which grows short buses (leaves) out of its sides.
   */
  const tryPart = (wk: Walker, x: number, y: number, d: number, mode: 'relay' | 'end' | 'hub'): boolean => {
    const k = wk.ids.length;
    const span = (k - 1) * wk.pitch;
    // (a long bus most often ends in a register: the ones and zeros it carried, held)
    const register = mode !== 'hub' && k >= 3 && k <= 9 && rnd() < (wk.role === 'far' ? 0.85 : 0.55);
    const across = mode === 'hub' ? Math.max(span + 14, pick([24, 30, 30, 36])) : Math.max(span + 14, register ? 0 : 30);
    const deep = register ? 0 : mode === 'hub' ? across : Math.max(26, Math.min(60, across * range(0.6, 1)));
    // a register's bits read left to right, rows of 8
    const bitsW = 8 * 7.4 + 10; const rows = register ? (k > 6 ? 3 : 2) : 0;
    const bitsH = rows * 11 + 8;
    // the part in page axes
    const horiz = d === 0 || d === 4;
    let bw: number; let bh: number;
    if (register) { bw = horiz ? bitsW : Math.max(bitsW, across); bh = horiz ? Math.max(bitsH, across) : bitsH; } else { bw = horiz ? deep : across; bh = horiz ? across : deep; }
    const gap = 9; // pads between the bus's end and the body
    const along = (horiz ? bw : bh);
    const cxp = x + ux(d) * (gap + along / 2); const cyp = y + uy(d) * (gap + along / 2);
    const bx = cxp - bw / 2; const by = cyp - bh / 2;
    if (!onFrame(bx - 14, by - 14) || !onFrame(bx + bw + 14, by + bh + 14)) return false;
    if (wk.role !== 'far' && reach(cxp, cyp) > 1.02) return false;
    // room round it, but not on the side the bus comes in by (that is the bus itself)
    const room = mode === 'hub' ? 7 : 10;
    const padL = d === 0 ? 2 : room; const padR = d === 4 ? 2 : room; const padT = d === 2 ? 2 : room; const padB = d === 6 ? 2 : room;
    if (!occ.rect(bx - padL, by - padT, bw + padL + padR, bh + padT + padB, 0, false, wk.pending)) return false;
    occ.rect(bx, by, bw, bh, 4, true);
    const t = wk.T + gap;
    bodies.push({ x: cxp, y: cyp, w: bw, h: bh, t, kind: register ? 'register' : 'ic' });
    // the bus's pins
    wk.ids.forEach((_, i) => {
      const o = wk.offs[i];
      const px = x + nx(d) * o + ux(d) * 4; const py = y + ny(d) * o + uy(d) * 4;
      smd(px, py, horiz ? 8 : Math.min(3.4, wk.pitch * 0.6), horiz ? Math.min(3.4, wk.pitch * 0.6) : 8, wk.T, 1.05);
    });
    if (register) {
      for (let r = 0; r < rows; r++) for (let b = 0; b < 8; b++) {
        glyphs.push({ x: bx + 5 + 3.7 + b * 7.4, y: by + 4 + 5.5 + r * 11 + (bh - bitsH) / 2, size: 9, bit: rnd() < 0.5 ? 0 : 1, t: t + 6 + b * 5 + r * 14, glow: 1 });
      }
    } else {
      // a hub grows leaves out of one or two of its other sides; every other side has pins, some with a short stub
      const others = [wrap(d + 2), wrap(d - 2), d];
      const grow = mode === 'hub' ? others.sort(() => rnd() - 0.5).slice(0, rnd() < 0.35 ? 1 : rnd() < 0.7 ? 2 : 3) : [];
      if (grow.length) leaves(cxp, cyp, bw, bh, grow, t + 6, Math.max(3, wk.depth + 1));
      for (const sd of others) {
        if (grow.includes(sd) || (sd === d && mode === 'relay')) continue;
        const sideLen = sd % 4 === 0 ? bh : bw;
        const count = Math.max(2, Math.floor((sideLen - 8) / 6));
        for (let i = 0; i < count; i++) {
          const o = (i - (count - 1) / 2) * 6;
          const half = sd % 4 === 0 ? bw / 2 : bh / 2;
          const px = cxp + ux(sd) * (half + 3) + nx(sd) * o; const py = cyp + uy(sd) * (half + 3) + ny(sd) * o;
          smd(px, py, sd % 4 === 0 ? 6 : 2.6, sd % 4 === 0 ? 2.6 : 6, t + 14 + Math.abs(o), 0.9);
          if (rnd() < 0.5) {
            const len = (i % 2 ? 8 : 16) + Math.floor(rnd() * 3) * 6;
            const ex = px + ux(sd) * (3 + len); const ey = py + uy(sd) * (3 + len);
            if (onFrame(ex, ey) && occ.free(px + ux(sd) * 4, py + uy(sd) * 4, ex, ey, 3.2)) {
              const id = newTrack('fine', 0.85);
              const tt = t + 14 + Math.abs(o);
              tracks[id].pieces.push([px, py, ex, ey]); tracks[id].tpieces.push([tt, tt + len + 3]);
              occ.mark(px, py, ex, ey, 2.4);
              via(ex, ey, 2.6, tt + len + 3, 0.9);
            }
          }
        }
      }
    }
    // a relay sends the bus on from its far side
    if (mode === 'relay') {
      const far = (horiz ? bw : bh) / 2;
      const ids = wk.ids.map(() => newTrack(wk.cls));
      const sx = cxp + ux(d) * (far + 4); const sy = cyp + uy(d) * (far + 4);
      ids.forEach((_, i) => { const o = wk.offs[i]; smd(sx + nx(d) * o, sy + ny(d) * o, horiz ? 8 : Math.min(3.4, wk.pitch * 0.6), horiz ? Math.min(3.4, wk.pitch * 0.6) : 8, t + along + 8, 1.05); });
      spawn({ cls: wk.cls, pitch: wk.pitch, w: wk.w, glow: wk.glow, ids, offs: wk.offs.slice(), dirIn: d, d, H: wk.H, T: t + along + 10, budget: 900, straight: 1, jog: false, depth: wk.depth + 1, skip: 5, role: 'bus', x: sx, y: sy });
    }
    return true;
  };

  const walkAll = () => {
  let guard = 0;
  while (walkers.length && guard++ < 20000) {
    // the one that has run least
    let bi = 0;
    for (let i = 1; i < walkers.length; i++) if (walkers[i].T < walkers[bi].T) bi = i;
    const wk = walkers[bi];
    const n = wk.pts.length;
    const x = wk.pts[n - 2]; const y = wk.pts[n - 1];
    const k = wk.ids.length;
    const e = reach(x, y);
    // (a tap or leaf that is spent on a 45-degree run squares up first, so its part can sit square to it)
    if (wk.budget <= 0 && wk.d % 2 === 1 && (wk.role === 'tap' || wk.role === 'leaf') && !wk.squared) { wk.squared = true; wk.budget = 30; wk.jog = false; if (wk.H % 2 === 1) wk.H = wrap(wk.d + (rnd() < 0.5 ? 1 : -1)); }
    if (wk.budget <= 0) { if (endTracks(wk, true)) walkers.splice(bi, 1); continue; }
    // past the dense middle an ordinary bus ends soon (cleanly, where it is)
    if (wk.role === 'bus' && wk.straight <= 0 && !wk.jog && e > 0.78 && rnd() < (e - 0.78) * 1.8) { endTracks(wk); walkers.splice(bi, 1); continue; }
    wk.run += 1;
    const forkable = wk.role === 'bus' || wk.role === 'far';
    // a tap: one or two tracks off the bus's edge, into open board, to a small part of their own
    if ((forkable || (wk.role === 'leaf' && wk.depth < 6)) && wk.straight <= 0 && !wk.jog && wk.d === wk.H && k >= 3 && wk.run > 1 && e < 0.8 && rnd() < (forkable ? 0.32 : 0.2)) {
      flush(wk);
      const m = rnd() < 0.5 ? 1 : 2;
      const high = rnd() < 0.5;
      const d = wk.d;
      const tapIds = high ? wk.ids.slice(k - m) : wk.ids.slice(0, m);
      const tapOffs = high ? wk.offs.slice(k - m) : wk.offs.slice(0, m);
      const restIds = high ? wk.ids.slice(0, k - m) : wk.ids.slice(m);
      const restOffs = high ? wk.offs.slice(0, k - m) : wk.offs.slice(m);
      for (const [ids, offs, tap] of [[restIds, restOffs, false], [tapIds, tapOffs, true]] as const) {
        const oc = offs.reduce((s2, o) => s2 + o, 0) / offs.length;
        // (its first test starts past the parent's rounded end and its own: they start inside each other)
        const skip = bandOf(k, wk.pitch, wk.w) + bandOf(ids.length, wk.pitch, wk.w) + 2;
        const turnTo = high ? 1 : -1;
        spawn({
          cls: wk.cls, pitch: wk.pitch, w: wk.w, glow: wk.glow, ids: [...ids], offs: offs.map((o) => o - oc), dirIn: d, d, H: tap ? wrap(d + turnTo * 2) : d, T: wk.T,
          budget: tap ? range(50, 150) : wk.budget, straight: 1, jog: false, depth: Math.max(wk.depth, tap ? 3 : 0), skip, role: tap ? 'tap' : wk.role,
          x: x + nx(d) * oc, y: y + ny(d) * oc,
        });
        if (tap) walkers[walkers.length - 1].peelTo = wrap(d + turnTo);
      }
      walkers.splice(bi, 1);
      continue;
    }
    // a fork: some tracks peel off at 45 degrees and go their own way (a long bus stays long on its straight side only)
    if (forkable && wk.straight <= 0 && !wk.jog && wk.d === wk.H && k >= 4 && wk.run > 1 && e < 0.85 && rnd() < (wk.cls === 'fine' ? 0.26 : 0.18)) {
      flush(wk);
      const m = Math.max(2, Math.min(k - 2, Math.round(k * range(0.3, 0.7))));
      const peelHigh = rnd() < 0.5;
      const lo = { ids: wk.ids.slice(0, m), offs: wk.offs.slice(0, m) };
      const hi = { ids: wk.ids.slice(m), offs: wk.offs.slice(m) };
      const d = wk.d;
      [lo, hi].forEach((grp, gi) => {
        const oc = grp.offs.reduce((s2, o) => s2 + o, 0) / grp.offs.length;
        const peel = (gi === 1) === peelHigh;
        const turnTo = gi === 1 ? 1 : -1;
        const H = peel ? wrap(d + turnTo * (rnd() < 0.5 ? 2 : 1)) : d;
        spawn({
          cls: wk.cls, pitch: wk.pitch, w: wk.w, glow: wk.glow, ids: grp.ids, offs: grp.offs.map((o) => o - oc), dirIn: d, d, H, T: wk.T,
          budget: wk.budget * range(0.7, 1), straight: 1, jog: false, depth: wk.depth, skip: bandOf(k, wk.pitch, wk.w) + bandOf(grp.ids.length, wk.pitch, wk.w) + 2,
          role: peel ? 'bus' : wk.role, x: x + nx(d) * oc, y: y + ny(d) * oc,
        });
        const child = walkers[walkers.length - 1];
        if (peel) { child.run = 0; child.peelTo = wrap(d + turnTo); }
      });
      walkers.splice(bi, 1);
      continue;
    }
    // where to go this run
    const peelTo = wk.peelTo;
    let want = wk.d;
    let len: number;
    const short = wk.role === 'tap' || wk.role === 'leaf';
    if (wk.straight > 0) { wk.straight -= 1; want = wk.d; len = minSeg(wk) + 6 + Math.floor(rnd() * 3) * 6; }
    else if (peelTo !== undefined) { want = peelTo; wk.peelTo = undefined; len = range(18, 60); wk.jog = wk.H === wk.dirIn; }
    else if (wk.jog) { want = toward(wk.d, wk.H); wk.jog = want !== wk.H; len = short ? range(20, 90) : range(30, 160); }
    else if (wk.d !== wk.H) { want = wrap(wk.d + (wrap(wk.H - wk.d) <= 4 ? 1 : -1)); len = range(20, 80); }
    else {
      // straight on, or a jog to one side, or a lasting turn toward where the board is still open
      const r = rnd();
      if (r < (short ? 0.3 : 0.2)) { want = wrap(wk.d + (rnd() < 0.5 ? 1 : -1)); wk.jog = true; len = range(12, 54); }
      else if (r < 0.3 && !short) {
        const out = outward(x, y);
        const turn = wrap(out - wk.H) === 0 ? (rnd() < 0.5 ? 1 : -1) : wrap(out - wk.H) <= 4 ? 1 : -1;
        const next = wrap(wk.H + turn);
        // never more than 90 degrees off straight out from the chip
        const off = Math.min(wrap(next - out), wrap(out - next));
        if (off <= 2) { wk.H = next; }
        want = wrap(wk.d + (wrap(wk.H - wk.d) <= 4 ? 1 : -1));
        if (wk.H === wk.d) want = wk.d;
        len = range(24, 70);
      } else { want = wk.d; len = short ? range(24, 110) : range(40, wk.cls === 'mid' || wk.cls === 'data' ? 260 : 170); }
    }
    len = Math.max(minSeg(wk), Math.round(len / 6) * 6);
    const res = tryRun(wk, want, len);
    if (res === 'ok') continue;
    if (res === 'edge') {
      // (a bus stopped mid-bend squares up first, so it can end in a part square to it)
      if (wk.d % 2 === 1 && wk.role !== 'leaf') for (const dd of [wrap(wk.d + 1), wrap(wk.d - 1)]) if (tryRun(wk, dd, minSeg(wk)) === 'ok') break;
      endTracks(wk); walkers.splice(bi, 1); continue;
    }
    // blocked: a jog either side, then a turn, then give up
    const tries = [wrap(wk.d + 1), wrap(wk.d - 1), wrap(wk.H)].filter((dd) => {
      const a2 = Math.min(wrap(dd - wk.d), wrap(wk.d - dd));
      return a2 <= 1 && dd !== want;
    });
    let moved = false;
    for (const dd of tries) {
      if (tryRun(wk, dd, Math.max(minSeg(wk), 30)) === 'ok') { if (dd !== wk.H) wk.jog = true; moved = true; break; }
    }
    if (!moved) { endTracks(wk); walkers.splice(bi, 1); }
  }
  };
  walkAll();

  // ---- 3. the open board near the chip fills from the traces already there: a single track tees off the outer track
  // of a bus, square to it, into open board, and ends in a small part that grows its own short buses. Every piece is
  // wired back to the chip, so nothing lights before a trace has reached it. ----
  for (let pass = 0; pass < 5; pass++) {
    const spots: Array<{ x: number; y: number; d: number; t: number; w: number }> = [];
    for (const wk of finished) {
      const k = wk.ids.length;
      for (let j = 0; j < wk.dirs.length; j++) {
        const d = wk.dirs[j];
        if (d % 2) continue;
        const ax = wk.pts[j * 2]; const ay = wk.pts[j * 2 + 1]; const bx = wk.pts[j * 2 + 2]; const by = wk.pts[j * 2 + 3];
        const L = Math.hypot(bx - ax, by - ay);
        for (let s2 = 18; s2 < L - 18; s2 += 24) {
          for (const side of [-1, 1]) {
            const o = side < 0 ? wk.offs[0] : wk.offs[k - 1];
            const x = ax + ((bx - ax) * s2) / L + nx(d) * o; const y = ay + ((by - ay) * s2) / L + ny(d) * o;
            // (the nearer the chip, the more of them: the board is densest round it)
            if (reach(x, y) > 0.8 || rnd() < reach(x, y) * 0.7) continue;
            spots.push({ x, y, d: wrap(d + side * 2), t: wk.ts[j] + s2, w: wk.w });
          }
        }
      }
    }
    spots.sort(() => rnd() - 0.5);
    let made = 0;
    for (const sp of spots) {
      if (made > 80) break;
      // room for the tee and a part beyond it
      const from = sp.w + 4;
      if (!occ.free(sp.x + ux(sp.d) * (sp.w + 12), sp.y + uy(sp.d) * (sp.w + 12), sp.x + ux(sp.d) * 56, sp.y + uy(sp.d) * 56, 7)) continue;
      if (!onFrame(sp.x + ux(sp.d) * 80, sp.y + uy(sp.d) * 80)) continue;
      const pickCls = rnd();
      const cls: Cls = pickCls < 0.28 ? 'mid' : pickCls < 0.5 ? 'data' : 'fine';
      const id = newTrack(cls, 0.9);
      // (a small pad where it tees off)
      smd(sp.x, sp.y, 4.2, 4.2, sp.t, 0.9);
      spawn({ cls, pitch: CLASSES[cls].pitch, w: CLASSES[cls].w, glow: 0.9, ids: [id], offs: [0], dirIn: sp.d, d: sp.d, H: sp.d, T: sp.t, budget: range(24, 110), straight: 1, jog: false, depth: 3, skip: from, role: 'tap', x: sp.x, y: sp.y });
      made += 1;
      walkAll();
    }
  }

  // ---- 5. the walkers' centre lines become their tracks (each offset, bends mitred) ----
  for (const wk of finished) {
    const n = wk.pts.length / 2;
    if (n < 2) continue;
    wk.ids.forEach((id, i) => {
      const o = wk.offs[i];
      const pts: number[] = []; const ts: number[] = [];
      for (let j = 0; j < n; j++) {
        const din = j === 0 ? wk.dirIn : wk.dirs[j - 1];
        const dout = j === n - 1 ? din : wk.dirs[j];
        let mx = nx(din) + nx(dout); let my = ny(din) + ny(dout);
        const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
        const scale = 1 / (mx * nx(din) + my * ny(din));
        pts.push(wk.pts[j * 2] + mx * scale * o, wk.pts[j * 2 + 1] + my * scale * o); ts.push(wk.ts[j]);
      }
      tracks[id].pieces.push(pts); tracks[id].tpieces.push(ts);
    });
  }

  // ---- 6. join each track's pieces, trim staggered ends, lay the data tracks' bits ----
  const out: Track[] = [];
  let maxT = 0;
  for (const tr of tracks) {
    const pts: number[] = []; const ts: number[] = [];
    tr.pieces.forEach((piece, pi) => {
      const tp = tr.tpieces[pi];
      for (let j = 0; j < piece.length / 2; j++) {
        const x = piece[j * 2]; const y = piece[j * 2 + 1];
        const m = pts.length;
        if (m && Math.hypot(pts[m - 2] - x, pts[m - 1] - y) < 0.01) continue;
        pts.push(x, y); ts.push(tp[j]);
      }
    });
    if (pts.length < 4) continue;
    if (tr.trim > 0) {
      const m = pts.length;
      const ax = pts[m - 4]; const ay = pts[m - 3]; const bx = pts[m - 2]; const by = pts[m - 1];
      const L = Math.hypot(bx - ax, by - ay);
      if (L > tr.trim + 2) { const k = (L - tr.trim) / L; pts[m - 2] = ax + (bx - ax) * k; pts[m - 1] = ay + (by - ay) * k; ts[ts.length - 1] -= tr.trim; }
    }
    // straight runs are joined into single segments (fewer points, same picture)
    const sp: number[] = [pts[0], pts[1]]; const st: number[] = [ts[0]];
    for (let j = 1; j < pts.length / 2 - 1; j++) {
      const ax = sp[sp.length - 2]; const ay = sp[sp.length - 1];
      const bx = pts[j * 2]; const by = pts[j * 2 + 1]; const cx = pts[j * 2 + 2]; const cy = pts[j * 2 + 3];
      const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
      if (Math.abs(cross) < 1e-3 * Math.hypot(bx - ax, by - ay) * Math.hypot(cx - bx, cy - by)) continue;
      sp.push(bx, by); st.push(ts[j]);
    }
    sp.push(pts[pts.length - 2], pts[pts.length - 1]); st.push(ts[ts.length - 1]);
    for (const t of st) maxT = Math.max(maxT, t);
    if (!tr.data) { out.push({ pts: sp, ts: st, w: tr.w, glow: tr.glow, data: false }); continue; }
    // a data track: along its straight runs it is a stream of ones and zeros over a faint thread; its 45-degree jogs
    // (and the chip's escape) are plain fine traces, since bits there would crowd the next lane's
    const nseg = sp.length / 2 - 1;
    const bitsOn = (j: number) => (Math.abs(sp[j * 2 + 2] - sp[j * 2]) < 0.5 || Math.abs(sp[j * 2 + 3] - sp[j * 2 + 1]) < 0.5) && st[j] >= tr.from - 1;
    let from = 0;
    for (let j = 1; j <= nseg; j++) {
      if (j < nseg && bitsOn(j) === bitsOn(from)) continue;
      const bits = bitsOn(from);
      out.push({ pts: sp.slice(from * 2, j * 2 + 2), ts: st.slice(from, j + 1), w: bits ? tr.w : CLASSES.fine.w * 0.85, glow: bits ? tr.glow : 0.8, data: bits });
      from = j;
    }
    for (let j = 0; j < nseg; j++) {
      if (!bitsOn(j)) continue;
      const ax = sp[j * 2]; const ay = sp[j * 2 + 1]; const bx = sp[j * 2 + 2]; const by = sp[j * 2 + 3];
      const L = Math.hypot(bx - ax, by - ay);
      const step = Math.abs(bx - ax) < 0.5 ? 10.5 : 8;
      for (let s2 = step * 0.5; s2 < L - 2; s2 += step) {
        const k = s2 / L;
        glyphs.push({ x: ax + (bx - ax) * k, y: ay + (by - ay) * k, size: 9, bit: rnd() < 0.5 ? 0 : 1, t: st[j] + (st[j + 1] - st[j]) * k, glow: 0.95 });
      }
    }
  }
  for (const p of pads) maxT = Math.max(maxT, p.t);
  for (const g of glyphs) maxT = Math.max(maxT, g.t);
  // the box the light map covers: what was drawn, and room for its glow
  const domain = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const grow = (x: number, y: number, r: number) => { domain.x0 = Math.min(domain.x0, x - r); domain.y0 = Math.min(domain.y0, y - r); domain.x1 = Math.max(domain.x1, x + r); domain.y1 = Math.max(domain.y1, y + r); };
  for (const tr of out) for (let j = 0; j < tr.pts.length; j += 2) grow(tr.pts[j], tr.pts[j + 1], 48);
  for (const p of pads) grow(p.x, p.y, Math.max(p.w, p.h) / 2 + 36);
  for (const b2 of bodies) { grow(b2.x - b2.w / 2, b2.y - b2.h / 2, 12); grow(b2.x + b2.w / 2, b2.y + b2.h / 2, 12); }
  return { tracks: out, pads, bodies, glyphs, maxT, domain };
}
