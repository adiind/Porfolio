/**
 * The mat as a live circuit: a MatLayer just above the mat, under every thing lying on it
 * and over every shadow (a shadow is the room light's, and that light is out). One value, `progress` 0..1, runs the
 * signal out from the Self block along every trace to the edges of the mat.
 *
 * It is drawn as a material, not as strokes:
 *  - each trace is a channel etched into the mat and filled with light: a lit core brighter at its middle, a thin dark lip
 *    where the channel's edge is in shadow, a tight halo; the signal's front is white-hot and settles to mint behind it;
 *  - the light the traces throw lands on the mat's own print (its blue, its grid lines, its crosses), drawn from a
 *    small picture of that light (a render target over the mat, made only when the front moves);
 *  - pads and vias are plated metal: a bright bevel on the edge, a brushed face, the drill hole dark with light coming
 *    up through it; parts are dark epoxy slabs whose edges catch their pins' light;
 *  - ones and zeros are distance fields cut from Geist's digits, lit like the traces.
 * Everything comes in premultiplied (rgb is light given off, alpha is darkening), so one pass both lights and shades.
 */
import {
  AddEquation, BufferGeometry, CustomBlending, DataTexture, Float32BufferAttribute, Group, HalfFloatType, InstancedBufferAttribute,
  InstancedBufferGeometry, LinearFilter, Mesh, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PlaneGeometry,
  RedFormat, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector4, WebGLRenderTarget, Color, AdditiveBlending, DoubleSide,
  type IUniform, type Material,
} from 'three';
import type { MatLayer, MatLayerContext } from '../../flipbook/matLayer';
import { buildCircuit, type Circuit } from './circuit';

const MINT = '0.0, 1.0, 0.714';
/** How long the front stays hot behind itself (page pixels of trace). */
const TAIL = 70;

const COMMON = /* glsl */ `
uniform float uFront;
uniform float uTail;
const vec3 MINT = vec3(${MINT});
// (a hair greener than the brand mint: where light piles up and green clips first, it settles back on #00FFB6, not cyan)
const vec3 CORE = vec3(0.24, 0.95, 0.6);
float hotAt(float t) { float age = uFront - t; return age < 0.0 ? 0.0 : exp(-age / uTail); }
float litAt(float t, float soft) { return clamp((uFront - t) / soft, 0.0, 1.0); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float roundBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
`;

// ---------------------------------------------------------------- traces
const TRACE_VERTEX = /* glsl */ `
attribute vec2 aMiter; attribute vec2 aTan; attribute float aSide; attribute float aCap; attribute float aT; attribute float aW; attribute float aGlow; attribute float aData;
uniform float uUnit; uniform float uMargin;
varying float vAcross; varying float vCap; varying float vT; varying float vW; varying float vGlow; varying float vData;
void main() {
  float H = aW + uMargin;
  vec2 p = position.xy + (aMiter * aSide + aTan * aCap) * H * uUnit;
  vAcross = aSide * H; vCap = aCap * H; vT = aT; vW = aW; vGlow = aGlow; vData = aData;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
}`;

const TRACE_FRAGMENT = /* glsl */ `
${COMMON}
varying float vAcross; varying float vCap; varying float vT; varying float vW; varying float vGlow; varying float vData;
void main() {
  // distance from the trace's middle line, rounded off at its ends and at the signal's front
  float along = max(vCap, max(vT - uFront, 0.0));
  float d = length(vec2(vAcross, along));
  float w = vW;
  float aa = max(fwidth(d) * 0.75, 0.2);
  float core = 1.0 - smoothstep(w - aa, w + aa, d);
  // light fills the channel nearly evenly (a filled groove, not a round tube), a little brighter down its middle
  float inner = 0.8 + 0.2 * (1.0 - clamp(d * d / (w * w), 0.0, 1.0));
  // the channel's lip, just outside it, is in shadow (a thin dark edge round the light); then the glow it throws
  float lip = smoothstep(w - aa, w + 0.3, d) * (1.0 - smoothstep(w + 0.7, w + 1.6, d));
  float halo = exp(-pow(max(d - w - 0.6, 0.0) / (1.4 + w * 1.3), 2.0)) * (1.0 - lip * 0.85);
  float hot = hotAt(vT);
  // the fill is never quite even along a channel (static, not a flicker)
  float grainAlong = hash(vec2(floor(vT * 0.25), floor(vGlow * 997.0))) - 0.5;
  float bright = vGlow * (1.0 + 2.4 * hot) * (1.0 + grainAlong * 0.12);
  vec3 coreCol = mix(CORE, vec3(1.0), clamp(hot * 1.1, 0.0, 0.92));
  vec3 em = coreCol * core * inner * bright + mix(MINT, vec3(1.0), hot * 0.6) * halo * (1.0 - core) * 0.3 * bright;
  // a data line is a faint thread under its ones and zeros
  em *= mix(1.0, 0.45, vData);
  float shade = lip * 0.55 * (1.0 - core) * (1.0 - vData);
  if (em.g + shade < 0.002) discard;
  gl_FragColor = vec4(em, shade);
}`;

// the same traces, wide and soft, into the picture of the light they throw on the mat
const SPILL_FRAGMENT = /* glsl */ `
${COMMON}
varying float vAcross; varying float vCap; varying float vT; varying float vW; varying float vGlow; varying float vData;
void main() {
  float along = max(vCap, max(vT - uFront, 0.0));
  float d = max(length(vec2(vAcross, along)) - vW, 0.0);
  float s = exp(-pow(d / 5.0, 2.0)) * 0.16 + exp(-pow(d / 18.0, 2.0)) * 0.055;
  float hot = hotAt(vT);
  vec3 col = mix(MINT, vec3(1.0), hot * 0.55) * s * vGlow * (0.55 + vW * 0.45) * (1.0 + 1.8 * hot) * mix(1.0, 0.5, vData);
  gl_FragColor = vec4(col, 1.0);
}`;

// ---------------------------------------------------------------- the mat lit by the traces
const MAT_VERTEX = /* glsl */ `
varying vec2 vPos;
void main() { vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const MAT_FRAGMENT = /* glsl */ `
uniform sampler2D tSpill; uniform vec4 uBox; uniform float uCell; uniform vec2 uMatOrigin; uniform float uAmount;
varying vec2 vPos;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float nearestLine(float c) { return abs(fract(c + 0.5) - 0.5); }
float printed(float c, float wide) { float w = max(wide, fwidth(c) * 1.1); return 1.0 - smoothstep(w * 0.5 - fwidth(c) * 0.6, w * 0.5 + fwidth(c) * 0.6, nearestLine(c)); }
// the mat's own print, as lib/flipbook/shaders.ts cuttingMat draws it: what the traces' light falls on
vec3 matAlbedo(vec2 p) {
  vec2 g = vec2(p.x, -p.y) / uCell + uMatOrigin;
  float px = 1.0 / 24.0;
  vec3 col = vec3(0.106, 0.384, 0.831);
  col *= 1.0 + (hash(floor(g * 24.0)) - 0.5) * 0.06;
  float thin = max(printed(g.x - 0.5, px), printed(g.y - 0.5, px));
  vec2 big = (g - 2.5) / 5.0;
  float major = max(printed(big.x, px / 5.0), printed(big.y, px / 5.0));
  col = mix(col, vec3(1.0), thin * 0.16);
  col = mix(col, vec3(1.0), major * 0.34);
  vec2 c = (fract(big + 0.5) - 0.5) * 5.0;
  float aa = fwidth(g.x);
  float armX = (1.0 - smoothstep(0.65 * px, 0.65 * px + aa, abs(c.y))) * (1.0 - smoothstep(5.5 * px, 5.5 * px + aa, abs(c.x)));
  float armY = (1.0 - smoothstep(0.65 * px, 0.65 * px + aa, abs(c.x))) * (1.0 - smoothstep(5.5 * px, 5.5 * px + aa, abs(c.y)));
  col = mix(col, vec3(1.0), max(armX, armY) * 0.75);
  return col;
}
void main() {
  vec2 uv = (vPos - uBox.xy) / (uBox.zw - uBox.xy);
  vec3 light = texture2D(tSpill, uv).rgb * uAmount;
  // (most of the mat is dark between the buses: nothing to light there)
  if (light.g < 0.004) discard;
  // mint light on the blue mat and its white print: the print catches it most (its lines and crosses come up mint)
  vec3 alb = matAlbedo(vPos);
  float lum = dot(alb, vec3(0.2126, 0.7152, 0.0722));
  // (by the print's brightness only: tinting by the blue would turn the mint light cyan)
  vec3 em = light * lum * 1.2;
  gl_FragColor = vec4(em, 0.0);
}`;

// ---------------------------------------------------------------- pads and vias
const QUAD_VERTEX = /* glsl */ `
attribute vec2 iPos; attribute vec2 iSize; attribute vec4 iShape; attribute float iT; attribute float iGlow;
uniform float uUnit; uniform float uMargin;
varying vec2 vQ; varying vec2 vHalf; varying vec4 vShape; varying float vT; varying float vGlow;
void main() {
  vec2 ext = iSize * 0.5 + uMargin;
  vQ = position.xy * ext; vHalf = iSize * 0.5; vShape = iShape; vT = iT; vGlow = iGlow;
  vec2 p = iPos + vec2(vQ.x, -vQ.y) * uUnit;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
}`;
const PAD_FRAGMENT = /* glsl */ `
${COMMON}
varying vec2 vQ; varying vec2 vHalf; varying vec4 vShape; varying float vT; varying float vGlow;
void main() {
  float lit = litAt(vT, 10.0);
  if (lit <= 0.0) discard;
  float r = vShape.x * min(vHalf.x, vHalf.y);
  float sd = roundBox(vQ, vHalf, r);
  float aa = max(fwidth(sd) * 0.75, 0.15);
  float face = 1.0 - smoothstep(-aa, aa, sd);
  float hole = vShape.y;
  float rr = length(vQ);
  float drill = hole > 0.0 ? 1.0 - smoothstep(hole - aa, hole + aa, rr) : 0.0;
  // plated metal lit by its trace: a brushed face, a bright bevel round its edge and round its drill
  float brush = hash(vec2(floor(vQ.y * 2.5 + vShape.z * 17.0), vShape.z)) - 0.5;
  float bevel = smoothstep(-1.5, -0.15, sd) + (hole > 0.0 ? (1.0 - smoothstep(hole + 0.1, hole + 1.3, rr)) * (1.0 - drill) : 0.0);
  vec3 metal = vec3(0.26, 0.86, 0.56) * (0.5 + 0.12 * brush + 0.18 * (1.0 - clamp(rr / max(vHalf.x, vHalf.y), 0.0, 1.0)));
  metal += vec3(0.62, 1.0, 0.8) * clamp(bevel, 0.0, 1.0) * 0.5;
  // down the drill: dark, with the light coming up through it from the inner layers
  vec3 barrel = MINT * 0.75 * pow(max(0.0, 1.0 - rr / max(hole, 0.01)), 2.0);
  float hot = hotAt(vT);
  float bright = vGlow * (1.0 + 2.0 * hot);
  vec3 em = mix(metal, barrel, drill) * face * bright;
  em = mix(em, vec3(1.0) * face * bright, hot * 0.5);
  float halo = exp(-pow(max(sd, 0.0) / 2.2, 2.0)) * (1.0 - face) * 0.28;
  em += MINT * halo * bright;
  float shade = drill * 0.75 * face + smoothstep(0.0, 0.5, sd) * (1.0 - smoothstep(0.5, 1.6, sd)) * 0.45;
  gl_FragColor = vec4(em, shade) * lit;
}`;
const PAD_SPILL_FRAGMENT = /* glsl */ `
${COMMON}
varying vec2 vQ; varying vec2 vHalf; varying vec4 vShape; varying float vT; varying float vGlow;
void main() {
  float lit = litAt(vT, 10.0);
  float sd = max(roundBox(vQ, vHalf, vShape.x * min(vHalf.x, vHalf.y)), 0.0);
  float s = exp(-pow(sd / 7.0, 2.0)) * 0.45 + exp(-pow(sd / 20.0, 2.0)) * 0.12;
  gl_FragColor = vec4(MINT * s * lit * vGlow * (1.0 + 1.5 * hotAt(vT)), 1.0);
}`;

// ---------------------------------------------------------------- parts: dark epoxy slabs
const BODY_FRAGMENT = /* glsl */ `
${COMMON}
varying vec2 vQ; varying vec2 vHalf; varying vec4 vShape; varying float vT; varying float vGlow;
void main() {
  float sd = roundBox(vQ, vHalf, 2.2);
  float aa = max(fwidth(sd) * 0.75, 0.15);
  float face = 1.0 - smoothstep(-aa, aa, sd);
  if (face <= 0.0) discard;
  float lit = litAt(vT, 30.0);
  // its edge catches its pins' light; the top is matte, a hair of texture
  float edge = smoothstep(-2.6, -0.2, sd);
  float grain = hash(floor(vQ * 1.5)) - 0.5;
  // a matte epoxy top that catches a little of the light around it, brighter toward its edges
  vec3 col = vec3(0.022, 0.03, 0.04) * (1.0 + grain * 0.3) + MINT * (0.035 + 0.16 * edge);
  // pin 1: a small dimple, a little lighter
  vec2 c = vQ - (-vHalf + vec2(5.0));
  float dimple = 1.0 - smoothstep(1.4, 2.2, length(c));
  col += MINT * 0.06 * dimple * vShape.x;
  // (unseen until the light reaches it: dark on the dark mat)
  gl_FragColor = vec4(col * face, face) * lit;
}`;

// ---------------------------------------------------------------- ones and zeros
const GLYPH_FRAGMENT = /* glsl */ `
${COMMON}
uniform sampler2D tGlyphs; uniform vec2 uCellPx;
varying vec2 vQ; varying vec2 vHalf; varying vec4 vShape; varying float vT; varying float vGlow;
void main() {
  float lit = litAt(vT, 6.0);
  if (lit <= 0.0) discard;
  // the glyph's own box, 0..1, in its cell of the atlas (cell 0: the zero, cell 1: the one)
  vec2 uv = vQ / (vHalf * 2.0) + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
  vec2 at = vec2((uv.x + vShape.x) * 0.5, 1.0 - uv.y);
  float sdTex = (texture2D(tGlyphs, at).r * 255.0 - 128.0) / 8.0;   // atlas pixels, negative inside
  float sd = sdTex * (vHalf.y * 2.0) / uCellPx.y;                       // page pixels
  float aa = max(fwidth(sd) * 0.75, 0.12);
  float core = 1.0 - smoothstep(-aa, aa, sd);
  float halo = exp(-pow(max(sd, 0.0) / 1.6, 2.0)) * (1.0 - core) * 0.35;
  float hot = hotAt(vT);
  float bright = vGlow * (1.0 + 2.0 * hot);
  vec3 em = mix(CORE, vec3(1.0), hot * 0.9) * core * bright * 0.95 + MINT * halo * bright;
  gl_FragColor = vec4(em * lit, 0.0);
}`;

/** A distance-field atlas of "0" and "1" in Geist (two cells side by side), as a single-channel texture. */
async function glyphAtlas(): Promise<{ texture: DataTexture; cell: { w: number; h: number }; aspect: number; inkH: number }> {
  try { await document.fonts.load('600 60px "FB Geist"'); } catch { /* the fallback face will do */ }
  const cw = 48; const ch = 64;
  const canvas = document.createElement('canvas');
  canvas.width = cw * 2; canvas.height = ch;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#000'; g.fillRect(0, 0, cw * 2, ch);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = '600 60px "FB Geist", Geist, "Helvetica Neue", Arial, sans-serif';
  const m = g.measureText('0');
  const inkH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const base = ch / 2 + inkH / 2 - m.actualBoundingBoxDescent;
  g.fillText('0', cw / 2, base); g.fillText('1', cw * 1.5, base);
  const src = g.getImageData(0, 0, cw * 2, ch).data;
  const W = cw * 2; const H = ch;
  const ink = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) ink[i] = src[i * 4] > 127 ? 1 : 0;
  const R = 8;
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const me = ink[y * W + x];
    let best = R * R;
    for (let dy = -R; dy <= R; dy++) {
      const yy = y + dy; if (yy < 0 || yy >= H) continue;
      for (let dx = -R; dx <= R; dx++) {
        const xx = x + dx; if (xx < 0 || xx >= W) continue;
        if (ink[yy * W + xx] !== me) { const q = dx * dx + dy * dy; if (q < best) best = q; }
      }
    }
    const dist = Math.sqrt(best) - 0.5;
    const signed = me ? -dist : dist;
    out[y * W + x] = Math.max(0, Math.min(255, Math.round(128 + signed * 8)));
  }
  // (rows flipped: texture row 0 is the canvas's bottom)
  const flipped = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) flipped.set(out.subarray(y * W, y * W + W), (H - 1 - y) * W);
  const texture = new DataTexture(flipped, W, H, RedFormat, UnsignedByteType);
  texture.colorSpace = NoColorSpace; texture.minFilter = LinearFilter; texture.magFilter = LinearFilter; texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return { texture, cell: { w: cw, h: ch }, aspect: cw / ch, inkH };
}

export interface ChipLayer extends MatLayer {
  setProgress(progress: number): void;
  readonly progress: number;
  /** every mesh built (the ones and zeros wait for their font) */
  readonly ready: Promise<void>;
  /**
   * Before the first run: compile the two shaders of the light picture against the picture itself (a program built for
   * the screen is a different program), without holding the page (parallel compile where the browser has it). The
   * meshes on the mat are compiled with the rest of the scene (selfPlay.ts warmUp).
   */
  prepare(): Promise<void>;
  readonly stats: { tracks: number; segments: number; pads: number; parts: number; bits: number; maxT: number; buildMs: number };
  readonly circuit: Circuit;
}

export function createChipLayer(opts: { /** the Self block's middle, table units */ x: number; y: number; block: number; /** page pixels to one table unit */ px: number; /** the page point at the table's origin */ here: { x: number; y: number }; seed: number }): ChipLayer {
  const unit = 1 / opts.px;
  const cx = opts.here.x + opts.x * opts.px;
  const cy = opts.here.y - opts.y * opts.px;
  const t0 = performance.now();
  const circuit = buildCircuit({ cx, cy, half: (opts.block * opts.px) / 2, seed: opts.seed });
  const buildMs = performance.now() - t0;
  const tx = (x: number) => (x - opts.here.x) * unit;
  const ty = (y: number) => -(y - opts.here.y) * unit;

  let ctx: MatLayerContext | null = null;
  const root = new Group();
  root.visible = false;
  const spillScene = new Scene();
  const disposables: Array<{ dispose(): void }> = [];
  const shared = { uFront: { value: 0 }, uTail: { value: TAIL }, uUnit: { value: unit } };
  let progress = 0;
  let spillDirty = true;
  /** (the renderer's clear colour, kept across a draw of the light picture; one object, not one a frame) */
  const clearWas = new Color();
  let spillOff = false;
  const box = new Vector4(tx(circuit.domain.x0), ty(circuit.domain.y1), tx(circuit.domain.x1), ty(circuit.domain.y0));
  // (one texel to about two page pixels: the light is soft, and the box is only as big as the circuit)
  const spillW = Math.min(1024, Math.round((circuit.domain.x1 - circuit.domain.x0) / 2));
  const spillTarget = new WebGLRenderTarget(spillW, Math.round((spillW * (circuit.domain.y1 - circuit.domain.y0)) / (circuit.domain.x1 - circuit.domain.x0)), { type: HalfFloatType, depthBuffer: false });
  spillTarget.texture.colorSpace = NoColorSpace;
  spillTarget.texture.minFilter = LinearFilter; spillTarget.texture.magFilter = LinearFilter;
  const spillCamera = new OrthographicCamera(box.x, box.z, box.w, box.y, -1, 1);
  const premult = { transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor } as const;
  /** (for the picture of the light only: every fragment there is written with alpha 1) */
  const additive = { transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, blending: AdditiveBlending } as const;
  const material = (vertexShader: string, fragmentShader: string, uniforms: Record<string, IUniform>, blend: object) => {
    const m = new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...shared, ...uniforms }, ...blend });
    disposables.push(m);
    return m as Material;
  };

  // ---- the traces: one ribbon per track, mitred at its bends, capped at its ends ----
  const traceGeo = (() => {
    const pos: number[] = []; const miter: number[] = []; const tan: number[] = []; const side: number[] = []; const cap: number[] = [];
    const tt: number[] = []; const ww: number[] = []; const glow: number[] = []; const data: number[] = []; const index: number[] = [];
    let base = 0;
    for (const tr of circuit.tracks) {
      const n = tr.pts.length / 2;
      // directions in table space (page y is down, the table's is up)
      const dir = (j: number) => { const dx = tr.pts[j * 2 + 2] - tr.pts[j * 2]; const dy = -(tr.pts[j * 2 + 3] - tr.pts[j * 2 + 1]); const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
      const push = (x: number, y: number, mx: number, my: number, tnx: number, tny: number, c: number, t: number) => {
        for (const s of [-1, 1]) { pos.push(tx(x), ty(y), 0); miter.push(mx, my); tan.push(tnx, tny); side.push(s); cap.push(c); tt.push(t); ww.push(tr.w); glow.push(tr.glow); data.push(tr.data ? 1 : 0); }
      };
      const [sx, sy] = dir(0);
      push(tr.pts[0], tr.pts[1], -sy, sx, -sx, -sy, 1, tr.ts[0]);
      for (let j = 0; j < n; j++) {
        const [ix, iy] = dir(Math.max(0, j - 1)); const [ox, oy] = dir(Math.min(n - 2, j));
        let mx = -iy - oy; let my = ix + ox;
        const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
        const k = 1 / Math.max(0.3, mx * -iy + my * ix);
        push(tr.pts[j * 2], tr.pts[j * 2 + 1], mx * k, my * k, 0, 0, 0, tr.ts[j]);
      }
      const [ex, ey] = dir(n - 2);
      push(tr.pts[n * 2 - 2], tr.pts[n * 2 - 1], -ey, ex, ex, ey, 1, tr.ts[n - 1]);
      const pairs = n + 2;
      for (let j = 0; j < pairs - 1; j++) { const a = base + j * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      base += pairs * 2;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('aMiter', new Float32BufferAttribute(miter, 2));
    g.setAttribute('aTan', new Float32BufferAttribute(tan, 2));
    g.setAttribute('aSide', new Float32BufferAttribute(side, 1));
    g.setAttribute('aCap', new Float32BufferAttribute(cap, 1));
    g.setAttribute('aT', new Float32BufferAttribute(tt, 1));
    g.setAttribute('aW', new Float32BufferAttribute(ww, 1));
    g.setAttribute('aGlow', new Float32BufferAttribute(glow, 1));
    g.setAttribute('aData', new Float32BufferAttribute(data, 1));
    g.setIndex(index);
    disposables.push(g);
    return g;
  })();
  const segments = circuit.tracks.reduce((s, t) => s + t.pts.length / 2 - 1, 0);
  /**
   * progress to the front: by how much of the circuit is lit, not by distance, so the run adds light at an even rate
   * (a few long winding buses would otherwise leave the last third of it nearly still). The last 8% only lets the hot
   * fronts cool, so at 1 everything has settled.
   */
  const quantile = (() => {
    const lengthAt: Array<[number, number]> = [];
    for (const tr of circuit.tracks) for (let j = 0; j < tr.pts.length / 2 - 1; j++) {
      lengthAt.push([(tr.ts[j] + tr.ts[j + 1]) / 2, Math.hypot(tr.pts[j * 2 + 2] - tr.pts[j * 2], tr.pts[j * 2 + 3] - tr.pts[j * 2 + 1])]);
    }
    lengthAt.sort((a, b) => a[0] - b[0]);
    const total = lengthAt.reduce((s, [, l]) => s + l, 0);
    const marks = new Float32Array(101);
    let acc = 0; let k = 0;
    for (let i = 0; i <= 100; i++) {
      const want = (total * i) / 100;
      while (k < lengthAt.length && acc + lengthAt[k][1] < want) { acc += lengthAt[k][1]; k++; }
      marks[i] = k < lengthAt.length ? lengthAt[k][0] : circuit.maxT;
    }
    marks[0] = 0; marks[100] = circuit.maxT;
    return (p: number) => { const x = Math.min(100, Math.max(0, p * 100)); const i = Math.min(99, Math.floor(x)); return marks[i] + (marks[i + 1] - marks[i]) * (x - i); };
  })();
  const frontAt = (p: number) => (p <= 0.92 ? quantile(p / 0.92) : circuit.maxT + ((p - 0.92) / 0.08) * TAIL * 6);

  // ---- pads, parts and bits: instanced quads ----
  const quads = (items: Array<{ x: number; y: number; w: number; h: number; shape: [number, number, number, number]; t: number; glow: number }>) => {
    const g = new InstancedBufferGeometry();
    const plane = new PlaneGeometry(2, 2);
    g.index = plane.index; g.setAttribute('position', plane.getAttribute('position'));
    g.setAttribute('iPos', new InstancedBufferAttribute(new Float32Array(items.flatMap((p) => [tx(p.x), ty(p.y)])), 2));
    g.setAttribute('iSize', new InstancedBufferAttribute(new Float32Array(items.flatMap((p) => [p.w, p.h])), 2));
    g.setAttribute('iShape', new InstancedBufferAttribute(new Float32Array(items.flatMap((p) => p.shape)), 4));
    g.setAttribute('iT', new InstancedBufferAttribute(new Float32Array(items.map((p) => p.t)), 1));
    g.setAttribute('iGlow', new InstancedBufferAttribute(new Float32Array(items.map((p) => p.glow)), 1));
    g.instanceCount = items.length;
    disposables.push(g, plane);
    return g;
  };
  const padGeo = quads(circuit.pads.map((p, i) => ({ x: p.x, y: p.y, w: p.w, h: p.h, shape: [p.round, p.hole, (i * 0.618) % 1, 0] as [number, number, number, number], t: p.t, glow: p.glow })));
  const bodyGeo = quads(circuit.bodies.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h, shape: [b.kind === 'ic' ? 1 : 0, 0, 0, 0] as [number, number, number, number], t: b.t, glow: 1 })));

  const ready = glyphAtlas().then((atlas) => {
    const items = circuit.glyphs.map((g) => {
      const h = (g.size * atlas.cell.h) / atlas.inkH;
      return { x: g.x, y: g.y, w: h * atlas.aspect, h, shape: [g.bit, 0, 0, 0] as [number, number, number, number], t: g.t, glow: g.glow };
    });
    const geo = quads(items);
    disposables.push(atlas.texture);
    const mesh = new Mesh(geo, material(QUAD_VERTEX, GLYPH_FRAGMENT, { uMargin: { value: 0 }, tGlyphs: { value: atlas.texture }, uCellPx: { value: new Vector2(atlas.cell.w, atlas.cell.h) } }, premult));
    mesh.frustumCulled = false; mesh.renderOrder = 1.94;
    root.add(mesh);
    ctx?.invalidate();
  });

  const mesh = (geo: BufferGeometry, mat: Material, order: number) => { const m = new Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; return m; };

  return {
    circuit,
    get progress() { return progress; },
    stats: { tracks: circuit.tracks.length, segments, pads: circuit.pads.length, parts: circuit.bodies.length, bits: circuit.glyphs.length, maxT: Math.round(circuit.maxT), buildMs: Math.round(buildMs) },
    attach(c) {
      ctx = c;
      // the mat's print, as the engine's table draws it (its scale and where its grid starts)
      let cell: IUniform = { value: 24 * unit };
      let origin: IUniform = { value: new Vector2(2.5, 2.5) };
      c.scene.traverse((o) => {
        const u = ((o as Mesh).material as ShaderMaterial | undefined)?.uniforms;
        if (u?.uMatOrigin && u.uCell) { cell = u.uCell; origin = u.uMatOrigin; }
      });
      const plane = new PlaneGeometry(box.z - box.x, box.w - box.y);
      plane.translate((box.x + box.z) / 2, (box.y + box.w) / 2, 0);
      disposables.push(plane);
      root.add(
        mesh(plane, material(MAT_VERTEX, MAT_FRAGMENT, { tSpill: { value: spillTarget.texture }, uBox: { value: box }, uCell: cell, uMatOrigin: origin, uAmount: { value: 1 } }, premult), 1.9),
        mesh(traceGeo, material(TRACE_VERTEX, TRACE_FRAGMENT, { uMargin: { value: 7 } }, premult), 1.91),
        mesh(padGeo, material(QUAD_VERTEX, PAD_FRAGMENT, { uMargin: { value: 4 } }, premult), 1.92),
        mesh(bodyGeo, material(QUAD_VERTEX, BODY_FRAGMENT, { uMargin: { value: 1 } }, premult), 1.93),
      );
      spillScene.add(
        mesh(traceGeo, material(TRACE_VERTEX, SPILL_FRAGMENT, { uMargin: { value: 34 } }, additive), 0),
        mesh(padGeo, material(QUAD_VERTEX, PAD_SPILL_FRAGMENT, { uMargin: { value: 22 } }, additive), 1),
      );
      c.scene.add(root);
    },
    /** (for measuring: hide parts of the layer by draw order, e.g. [1.9] the lit mat; 'spill' stops the light picture) */
    debugHide(orders: Array<number | 'spill'>) {
      root.children.forEach((m) => { m.visible = !orders.includes(m.renderOrder); });
      spillOff = orders.includes('spill');
      ctx?.invalidate();
    },
    setProgress(p: number) {
      const next = Math.min(1, Math.max(0, p));
      if (next === progress) return;
      progress = next;
      shared.uFront.value = frontAt(next);
      root.visible = next > 0;
      spillDirty = true;
      ctx?.invalidate();
    },
    prepare() {
      if (!ctx) return Promise.resolve();
      const r = ctx.renderer;
      const was = r.getRenderTarget();
      // (compile() reads the bound target to pick the program: bound for the call, then put back)
      r.setRenderTarget(spillTarget);
      const compiled = r.compileAsync(spillScene, spillCamera);
      r.setRenderTarget(was);
      return compiled.then(() => undefined);
    },
    update() {
      if (!ctx || !root.visible || !spillDirty || spillOff) return false;
      spillDirty = false;
      // the light the traces throw on the mat, drawn small, only when the front has moved
      const r = ctx.renderer;
      const was = r.getRenderTarget();
      const clear = clearWas; r.getClearColor(clear); const alpha = r.getClearAlpha();
      r.setRenderTarget(spillTarget);
      r.setClearColor(0x000000, 0);
      r.clear(true, false, false);
      r.render(spillScene, spillCamera);
      r.setRenderTarget(was);
      r.setClearColor(clear, alpha);
      return false;
    },
    dispose() {
      ctx?.scene.remove(root);
      disposables.forEach((d) => d.dispose());
      spillTarget.dispose();
      ctx = null;
    },
    get ready() { return ready; },
  } as ChipLayer;
}
