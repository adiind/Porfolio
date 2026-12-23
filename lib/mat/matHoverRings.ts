/**
 * White uppercase context text stenciled onto the home cutting mat around each 3D object while hovered.
 * Generalises the yellow record's circular ring (lib/mat/soundRecordRing.ts) to support both circular and
 * rounded-rectangle perimeter tracks so rectangular/boxy 3D objects (Self lockbox, Zomato bag, Snapdeal mailer,
 * Bot tablet, Presentations stack, Book stack, etc.) are hugged tightly without colliding with neighbours.
 *
 * Performance: textures and ribbon geometries are built lazily on each object's first hover (zero startup GPU
 * or CPU cost, zero impact on first-light time), and the crawl animates by shifting `texture.offset.x` with
 * zero per-frame canvas redraws.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  Mesh,
  MeshBasicMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import type { MatLayer, MatLayerContext } from '../flipbook/matLayer';
import { breath } from '../flipbook/quiet';

export interface MatHoverRingSpec {
  /** Prop id reported by engine `onHover` (e.g. 'zomato', 'book:surya', 'bot:tablet'). */
  id: string;
  /** Center on the mat in table units. */
  x: number;
  y: number;
  /** Footprint width and height on the mat in table units. */
  w: number;
  h: number;
  /** Counter-clockwise rotation on the mat in radians (Three.js `rotation.z`). Defaults to 0. */
  rotZ?: number;
  /** 'circle' for round objects (disc); 'roundRect' for rectangular/boxy objects. */
  shape: 'circle' | 'roundRect';
  /** Optional corner radius in table units for 'roundRect'. */
  radius?: number;
  /** Gap from object edge to text centerline in table units. Defaults to 0.115. */
  pad?: number;
  /** Uppercase context text (include trailing separator, e.g. '  ·  '). */
  text: string;
}

export interface MatHoverRings extends MatLayer {
  /** Show the halo for `id`, or fade all halos out when `null`. */
  hover(id: string | null): void;
  /** Every ring is made now, unseen: the pointer's first rest on a thing then makes nothing. */
  prepare(): Promise<void>;
  /** Hide all halos immediately (e.g. on click, camera dive, or leaving wide view). */
  hide(): void;
}

/** Band height of the text strip in table units (matches the original disc ring's bold ~0.09–0.10 letter size). */
const BAND_H = 0.135;
/** Linear crawl speed along every perimeter in table units/sec (matches disc's 0.15 rad/s * 0.434). */
const CRAWL_SPEED = 0.065;
/** Canvas strip height in pixels (crisp on Retina, ~1 MB per hovered object). */
const STRIP_H = 104;
const TARGET_FONT_PX = 76;
const MAX_FONT_PX = 86;
const MIN_FONT_PX = 64;
const DEFAULT_PAD = 0.125;

export interface PathPoint {
  x: number;
  y: number;
  nx: number;
  ny: number;
  s: number;
}

/**
 * Sample a closed clockwise rounded-rectangle (or circle when `sx === 0 && sy === 0`) centerline
 * with outward unit normals and cumulative arc length `s`.
 */
export function samplePerimeter(
  hx: number,
  hy: number,
  radius: number,
  cornerSegs = 20,
  edgeSegs = 12,
): { points: PathPoint[]; perimeter: number } {
  const r = Math.max(0.001, Math.min(hx, hy, radius));
  const sx = Math.max(0, hx - r);
  const sy = Math.max(0, hy - r);
  const pts: PathPoint[] = [];
  let s = 0;

  const push = (x: number, y: number, nx: number, ny: number) => {
    if (pts.length > 0) {
      const prev = pts[pts.length - 1];
      const d = Math.hypot(x - prev.x, y - prev.y);
      if (d < 1e-6) return;
      s += d;
    }
    pts.push({ x, y, nx, ny, s });
  };

  const addEdge = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number) => {
    if (Math.hypot(x1 - x0, y1 - y0) < 1e-6) return;
    for (let i = 0; i <= edgeSegs; i += 1) {
      const t = i / edgeSegs;
      push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, nx, ny);
    }
  };

  const addArc = (cx: number, cy: number, a0: number, a1: number) => {
    for (let i = 0; i <= cornerSegs; i += 1) {
      const a = a0 + ((a1 - a0) * i) / cornerSegs;
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      push(cx + nx * r, cy + ny * r, nx, ny);
    }
  };

  // Start at top-left end of top edge, walk clockwise so top edge reads left-to-right upright.
  addEdge(-sx, hy, sx, hy, 0, 1);
  addArc(sx, sy, Math.PI / 2, 0);
  addEdge(hx, sy, hx, -sy, 1, 0);
  addArc(sx, -sy, 0, -Math.PI / 2);
  addEdge(sx, -hy, -sx, -hy, 0, -1);
  addArc(-sx, -sy, -Math.PI / 2, -Math.PI);
  addEdge(-hx, -sy, -hx, sy, -1, 0);
  addArc(-sx, sy, Math.PI, Math.PI / 2);

  // Close the seam back to the first point only if the final arc did not already land on it.
  if (pts.length > 0) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    const closeDist = Math.hypot(first.x - last.x, first.y - last.y);
    if (closeDist > 1e-6) {
      s += closeDist;
      pts.push({ x: first.x, y: first.y, nx: first.nx, ny: first.ny, s });
    }
  }

  return { points: pts, perimeter: s };
}

/** Build a flat XY ribbon `BufferGeometry` along the sampled perimeter, facing +Z. */
export function buildPerimeterRibbon(
  hx: number,
  hy: number,
  radius: number,
  bandH = BAND_H,
): { geometry: BufferGeometry; perimeter: number } {
  const { points, perimeter } = samplePerimeter(hx, hy, radius);
  const half = bandH / 2;
  const n = points.length;
  const positions = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i < n; i += 1) {
    const p = points[i];
    const u = perimeter > 0 ? p.s / perimeter : 0;
    const i0 = i * 2;
    const i1 = i0 + 1;

    // Inner edge (v = 0, bottom of letters)
    positions[i0 * 3] = p.x - p.nx * half;
    positions[i0 * 3 + 1] = p.y - p.ny * half;
    positions[i0 * 3 + 2] = 0;
    uvs[i0 * 2] = u;
    uvs[i0 * 2 + 1] = 0;

    // Outer edge (v = 1, top of letters)
    positions[i1 * 3] = p.x + p.nx * half;
    positions[i1 * 3 + 1] = p.y + p.ny * half;
    positions[i1 * 3 + 2] = 0;
    uvs[i1 * 2] = u;
    uvs[i1 * 2 + 1] = 1;

    if (i + 1 < n) {
      const next0 = (i + 1) * 2;
      const next1 = next0 + 1;
      // Front-facing (+Z) winding for clockwise path
      indices.push(i0, next0, next1, i0, next1, i1);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return { geometry, perimeter };
}

/** Draw the 1D repeating text strip onto a canvas sized for 1:1 square pixels around `perimeter`. */
function drawStripCanvas(text: string, perimeter: number, bandH = BAND_H): HTMLCanvasElement {
  const idealW = Math.round(STRIP_H * (perimeter / bandH));
  const w = Math.min(4096, Math.max(1024, idealW));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = STRIP_H;
  const g = canvas.getContext('2d');
  if (!g) return canvas;

  const measure = (px: number) => {
    g.font = `800 ${px}px system-ui, sans-serif`;
    return g.measureText(text).width;
  };

  const baseW = Math.max(1, measure(TARGET_FONT_PX));
  let reps = Math.max(1, Math.round(w / baseW));
  let fontPx = TARGET_FONT_PX * (w / (reps * baseW));

  // Never shrink letters below MIN_FONT_PX just to fit an extra lap: drop a lap instead.
  if (fontPx < MIN_FONT_PX && reps > 1) {
    reps -= 1;
    fontPx = TARGET_FONT_PX * (w / (reps * baseW));
  }
  fontPx = Math.min(MAX_FONT_PX, Math.max(MIN_FONT_PX, fontPx));

  const fullText = text.repeat(reps);
  const chars = [...fullText];
  g.font = `800 ${fontPx}px system-ui, sans-serif`;
  const widths = chars.map((ch) => g.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0);
  // Distribute any tiny remainder evenly across character advances so the seam wraps seamlessly.
  const extraPerChar = chars.length > 0 ? (w - totalW) / chars.length : 0;

  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let x = 0;
  for (let i = 0; i < chars.length; i += 1) {
    const advance = widths[i] + extraPerChar;
    g.fillText(chars[i], x + advance / 2, STRIP_H / 2 + fontPx * 0.04);
    x += advance;
  }

  return canvas;
}

interface RingEntry {
  spec: MatHoverRingSpec;
  want: number;
  shown: number;
  offset: number;
  perimeter: number;
  mesh: Mesh<BufferGeometry, MeshBasicMaterial> | null;
  tex: CanvasTexture | null;
}

export function createMatHoverRings(opts: { specs: MatHoverRingSpec[]; reduced: boolean }): MatHoverRings {
  let ctx: MatLayerContext | null = null;
  let activeId: string | null = null;
  const entries = new Map<string, RingEntry>();

  for (const spec of opts.specs) {
    entries.set(spec.id, { spec, want: 0, shown: 0, offset: 0, perimeter: 0, mesh: null, tex: null });
  }

  const ensureMesh = (entry: RingEntry) => {
    if (entry.mesh || !ctx) return;
    const { spec } = entry;
    const pad = spec.pad ?? DEFAULT_PAD;
    let hx: number;
    let hy: number;
    let r: number;
    if (spec.shape === 'circle') {
      const rad = Math.max(spec.w, spec.h) / 2 + pad;
      hx = rad;
      hy = rad;
      r = rad;
    } else {
      hx = spec.w / 2 + pad;
      hy = spec.h / 2 + pad;
      r = spec.radius ?? Math.min(hx, hy) * 0.32;
    }

    const { geometry, perimeter } = buildPerimeterRibbon(hx, hy, r, BAND_H);
    const canvas = drawStripCanvas(spec.text, perimeter, BAND_H);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.wrapS = RepeatWrapping;
    tex.wrapT = ClampToEdgeWrapping;
    tex.anisotropy = ctx.maxAnisotropy;

    const mat = new MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0,
      toneMapped: false,
    });
    const mesh = new Mesh(geometry, mat);
    mesh.position.set(spec.x, spec.y, 0.0007);
    mesh.rotation.z = spec.rotZ ?? 0;
    mesh.renderOrder = 1.6;
    mesh.frustumCulled = false;
    mesh.visible = false;
    ctx.scene.add(mesh);

    entry.mesh = mesh;
    entry.tex = tex;
    entry.perimeter = perimeter;
  };

  return {
    attach(c) {
      ctx = c;
    },
    update(dt) {
      let active = false;
      for (const entry of entries.values()) {
        if (entry.want === 0 && entry.shown === 0) continue;
        if (!entry.mesh) ensureMesh(entry);
        if (!entry.mesh || !entry.tex) continue;

        entry.shown += (entry.want - entry.shown) * Math.min(1, dt * 7);
        if (Math.abs(entry.want - entry.shown) < 0.002) entry.shown = entry.want;

        if (!opts.reduced && entry.perimeter > 0) {
          entry.offset = (entry.offset - (CRAWL_SPEED / entry.perimeter) * dt) % 1;
          entry.tex.offset.x = entry.offset;
        }

        const visible = entry.shown > 0.003;
        entry.mesh.visible = visible;
        entry.mesh.material.opacity = entry.shown * 0.94;
        entry.mesh.scale.setScalar(0.93 + 0.07 * entry.shown);

        if (visible || entry.want > 0) active = true;
      }
      return active;
    },
    hover(id) {
      const next = id && entries.has(id) ? id : null;
      if (next === activeId) return;
      if (activeId) {
        const prev = entries.get(activeId);
        if (prev) prev.want = 0;
      }
      activeId = next;
      if (activeId) {
        const cur = entries.get(activeId);
        if (cur) {
          cur.want = 1;
          ensureMesh(cur);
        }
      }
      ctx?.invalidate();
    },
    async prepare() { for (const entry of entries.values()) { ensureMesh(entry); await breath(); } },
    hide() {
      activeId = null;
      let changed = false;
      for (const entry of entries.values()) {
        if (entry.want !== 0 || entry.shown !== 0) changed = true;
        entry.want = 0;
        entry.shown = 0;
        if (entry.mesh) {
          entry.mesh.visible = false;
          entry.mesh.material.opacity = 0;
        }
      }
      if (changed) ctx?.invalidate();
    },
    dispose() {
      for (const entry of entries.values()) {
        if (!entry.mesh) continue;
        entry.mesh.removeFromParent();
        entry.mesh.geometry.dispose();
        entry.tex?.dispose();
        entry.mesh.material.dispose();
        entry.mesh = null;
        entry.tex = null;
      }
      ctx = null;
    },
  };
}
