/**
 * Self on the home mat as a heavy lockbox, a MatLayer for the flip-book engine
 * (its camera, window light and opening light), built the way the Zomato bag is (lib/mat/zomatoBag.ts): sculpted solids
 * with drawn surfaces (./lockboxArt.ts), the bag's light direction, and its painted shadows (down and to the left, from
 * each thing's real height).
 *
 * Round 4 (Adi, 2026-12-01: "I want the big ass logo ... Just give it some rivet or ribbing so it looks rugged ... And make
 * the box bigger now"): round 2's lid as it was, only bigger, on round 3's block. A 26 cm block, 12 cm tall, in Self's mint
 * satin, sitting dead flat on the mat, firm chamfered edges, a flush 4 cm lid on thick walls, a heavy black hinge at the
 * back. Rugged by two things only: pressed vertical ribs on the body's walls and a row of domed steel rivets round the
 * lid's side. On the lid, Self's mark, big, pressed up and coated in Self's near-black, the word "Self" printed under it;
 * where Self's green dot is, the lock: a satin steel ring, and in it a tall graphite boss with a bold padlock raised in
 * Self's mint, which lights in the dark.
 * Inside: dark felt, the lock's case and bolt under the lid, the bolt's keeper on the front wall.
 * `pose()` opens the padlock (`dial`), throws the bolt (`locked`) and lifts the lid (`open`).
 *
 * Units: the engine's table units. The mat is the xy plane, z is up, -y is toward the viewer.
 */
import {
  BufferGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  NoColorSpace, PerspectiveCamera, PlaneGeometry, RepeatWrapping, RingGeometry, ShaderMaterial, Texture, Vector2, Vector3, Vector4,
} from 'three';
import type { MatLayer, MatLayerContext } from '../../flipbook/matLayer';
import { BLACK, LOCK_MINT, PAINT, STEEL, drawBezel, drawBossFace, drawFelt, lidTopSteps, loadPicture } from './lockboxArt';

const cm = (v: number) => v / 38;

/** Sizes in centimetres, measured as a real small personal safe would be. */
export const SIZE = {
  /** the block: its side, the radius of its upright corners, the chamfer at the seam (a smaller one at its foot), the
   * radius of the lid's top edge (Adi, 2026-12-01: "round it out a bit ... its corners a bit more rounded") */
  W: 26, Rc: 2.3, ch: 0.35, chFoot: 0.14, topR: 0.8,
  /** the body to the seam, the lid's thickness, the hairline between them; the walls and the floor */
  Hb: 8, Hl: 4, gapZ: 0.03, wall: 1.9, floor: 1.8,
  /** Self's mark on the lid, as big as the lid allows, its middle this far behind the lid's middle (the word goes in front) */
  mark: 18.6, markCy: 2.1,
  /** the word "Self" under it: its height and where its middle is (toward the front) */
  word: 3.3, wordCy: -9.8,
  /** the lock, filling the mark's middle: a thin steel collar, the dark recess inside it, the boss and its rolled top edge */
  bezelOut: 3.95, bezelIn: 3.7, bezelH: 0.3, recessZ: 0.12, bossR: 3.64, bossH: 1.6, bossTopR: 0.3,
  /** the ribs pressed out of the body's walls: how many on a side, their width, how far they stand out, their ends' gap */
  ribs: 6, ribW: 1.3, ribD: 0.45, ribGap: 1.1,
  /** the brim where the halves close (Adi: "a brim where it's like a box that connects to each other ... the black thing"):
   * each half's share of its height, how far it stands out from the walls */
  brimH: 0.65, brimOut: 0.3,
  /** the domed rivets round the lid's side: how many on a side, their radius and height */
  rivetR: 0.24, rivetH: 0.11,
  /** the hinge's barrel and its length */
  barrelR: 0.65, hingeL: 17.5,
};
const S = SIZE;
/** the box's half-size */
const HW = S.W / 2;
/** the hinge's axis (body frame, cm): just behind the back, at the seam, so the lid swings up and clear */
const AXIS = { y: HW + S.brimOut + S.barrelR - 0.15, z: S.Hb + S.gapZ / 2 }; // (the barrel sits into the brim: one black band)
/** how far the lid opens (it rests back against its hinge) */
const OPEN_ANGLE = (102 * Math.PI) / 180;

/* ---------- shaders ---------- */

const DAWN = /* glsl */ `
float dawnLight() {
  vec2 d = (gl_FragCoord.xy / uScreen - vec2(0.5, 0.74)) * vec2(uScreen.x / uScreen.y, 1.0);
  float away = length(d);
  float k = clamp(uDawn * 2.1 - away, 0.0, 1.0);
  float pool = 0.2 * exp(-away * away * 7.0);
  return mix(0.06 + pool, 1.0, k * k * (3.0 - 2.0 * k));
}`;
const VERTEX = /* glsl */ `
varying vec3 vN; varying vec3 vLN; varying vec3 vLP; varying vec3 vW; varying vec2 vUv;
void main() {
  vLN = normal; vLP = position; vUv = uv;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
/**
 * One shader for every solid of the box. uKind: 0 powder-coat paint, 1 satin steel, 2 graphite, 3 felt, 4 frosted
 * diffuser (the lock's light). Light as the bag has it (soft sky over the mat's blue bounce, a warm key from the upper
 * right), a satin sheen, the window's light and leaf shade, then the opening's light. The lock's own light is added after
 * the room's, so in the dark it is what lights the box.
 */
const FRAGMENT = /* glsl */ `
uniform mat4 modelMatrix;
uniform float uKind; uniform vec3 uBase;
uniform float uMapMode; uniform sampler2D tMap; uniform vec4 uRect;
uniform sampler2D tHeight; uniform float uHeight; uniform float uTexel;
uniform vec4 uLed; uniform vec2 uLedC; uniform float uEmit; uniform float uLedOn;
uniform vec2 uSeam; uniform float uFoot; uniform vec4 uCav; uniform vec4 uDialShadow; uniform float uWear;
uniform vec3 uLight; uniform sampler2D tSun; uniform vec2 uScreen; uniform float uDawn; uniform float uDebug;
uniform vec3 uKeyLocal; uniform vec4 uLidShade;
varying vec3 vN; varying vec3 vLN; varying vec3 vLP; varying vec3 vW; varying vec2 vUv;
${DAWN}
float hash3(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
const vec3 BOUNCE = vec3(0.54, 0.65, 0.93);
const vec3 KEY = vec3(1.0, 0.957, 0.886);
const vec3 LEDC = vec3(0.0, 1.0, 0.714); // Self's #00FFB6
/** the window itself, low on the right: what the rolled edges catch */
const vec3 WIN = vec3(0.7466, 0.3484, 0.5475);
void main() {
  vec3 ln = normalize(vLN);
  vec3 base = uBase;
  bool top = uMapMode > 1.5 && uMapMode < 2.5 && ln.z > 0.6;
  bool front = uMapMode > 2.5 && uMapMode < 3.5 && ln.y < -0.6;
  vec2 tuv = vec2(0.0);
  if (uMapMode > 0.5 && uMapMode < 1.5) base = texture2D(tMap, vUv).rgb;
  else if (top) { tuv = (vLP.xy - uRect.xy) / uRect.zw; base = texture2D(tMap, tuv).rgb; }
  else if (front) { tuv = (vLP.xz - uRect.xy) / uRect.zw; base = texture2D(tMap, tuv).rgb; }
  else if (uMapMode > 3.5) {
    vec3 a = abs(ln); vec2 q = a.z > 0.6 ? vLP.xy : (a.x > a.y ? vLP.yz : vLP.xz);
    base = texture2D(tMap, q * uRect.z).rgb;
  }
  vec3 pn = ln;
  if (uKind < 0.5) {
    // the coat: a faint mottle, and its orange peel (tiny waves that break up the sheen)
    base *= 1.0 + (vnoise(vLP * 55.0) - 0.5) * 0.018;
    vec3 q = vLP * 520.0;
    vec3 wob = vec3(vnoise(q), vnoise(q + 19.7), vnoise(q + 41.3)) - 0.5;
    pn = normalize(ln + (wob - ln * dot(wob, ln)) * 0.045);
  } else if (uKind < 2.5) {
    vec3 q = vLP * 900.0;
    vec3 wob = vec3(vnoise(q), vnoise(q + 7.1), vnoise(q + 3.3)) - 0.5;
    pn = normalize(ln + (wob - ln * dot(wob, ln)) * 0.035);
  }
  // Self's mark, pressed up out of the lid: its slopes, from its height map
  if (top && uHeight > 0.0) {
    float hx = texture2D(tHeight, tuv + vec2(uTexel, 0.0)).r - texture2D(tHeight, tuv - vec2(uTexel, 0.0)).r;
    float hy = texture2D(tHeight, tuv + vec2(0.0, uTexel)).r - texture2D(tHeight, tuv - vec2(0.0, uTexel)).r;
    vec2 slope = vec2(hx / (2.0 * uTexel * uRect.z), hy / (2.0 * uTexel * uRect.w)) * uHeight;
    pn = normalize(pn + vec3(-slope, 0.0));
  }
  float occl = 1.0;
  if (uKind < 0.5) {
    // light wear on the rolled edges: a little burnished, a few chips down to the grey steel
    vec3 a = abs(ln); float edge = smoothstep(0.03, 0.2, 1.0 - max(a.x, max(a.y, a.z)));
    base = mix(base, base * 1.06 + 0.015, edge * 0.5 * uWear);
    float chip = smoothstep(0.92, 0.94, vnoise(vLP * 420.0)) * edge * uWear;
    base = mix(base, vec3(0.6, 0.64, 0.62), chip * 0.8);
    // the lid's skirt shades the body just under its edge (the seam's shadow line)
    if (uSeam.y > 0.5 && ln.z < 0.5) { float s = smoothstep(uSeam.x - 0.032, uSeam.x, vLP.z); occl *= 1.0 - 0.62 * s * s; }
    // and the box sits in its own shade where it stands on the mat
    if (uFoot > 0.5 && ln.z < 0.5) occl *= mix(0.7, 1.0, smoothstep(0.0, 0.018, vLP.z));
  }
  float keyVis = 1.0;
  if (uCav.w > 0.5) {
    // inside the box: darker toward the floor and into its corners
    float depth = smoothstep(uCav.z, uCav.y, vLP.z);
    float wallDist = min(uCav.x - abs(vLP.x), uCav.x - abs(vLP.y));
    occl *= ln.z > 0.5 ? mix(0.4, 0.82, smoothstep(0.0, 0.09, wallDist)) : mix(0.42, 1.0, depth);
    // the window's light comes in over the rim: where the way to it runs into a wall below the rim, the felt is in shade
    float t = max(uCav.y - vLP.z, 0.0) / max(uKeyLocal.z, 0.05);
    vec2 q = vLP.xy + uKeyLocal.xy * t;
    keyVis = 1.0 - smoothstep(-0.003, 0.003, max(abs(q.x), abs(q.y)) - uCav.x);
    // and the lid standing open behind it shades it too
    if (uLidShade.w > 0.5 && uKeyLocal.y > 0.01) {
      float tl = (uLidShade.x - vLP.y) / uKeyLocal.y; vec3 hit = vLP + uKeyLocal * tl;
      keyVis *= 1.0 - (1.0 - smoothstep(uLidShade.z - 0.01, uLidShade.z + 0.01, hit.z)) * (1.0 - smoothstep(uCav.x + 0.005, uCav.x + 0.02, abs(hit.x)));
    }
  }
  if (top && uDialShadow.w > 0.0) {
    // the lock's boss shades the lid (and its steel ring), down and to the left as every shadow on the mat falls
    vec2 a = uDialShadow.xy; vec2 b = a + vec2(-0.55, -0.7) * uDialShadow.w;
    vec2 pa = vW.xy - a; vec2 ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    float sd = length(pa - ba * h) - uDialShadow.z;
    occl *= 1.0 - 0.4 * (1.0 - smoothstep(-0.003, 0.007, sd));
  }
  vec3 n = normalize(mat3(modelMatrix) * pn);
  vec3 V = normalize(cameraPosition - vW);
  float ndl = max(dot(n, uLight), 0.0);
  vec3 amb = mix(BOUNCE, vec3(1.0), 0.5 + 0.5 * n.z);
  vec3 col = base * (amb * 0.62 * occl + KEY * ndl * 0.45 * keyVis * mix(1.0, occl, 0.5));
  vec3 H = normalize(uLight + V); float nh = max(dot(n, H), 0.0);
  float fres = pow(1.0 - max(dot(n, V), 0.0), 5.0);
  if (uKind < 0.5) {
    // satin: a soft sheen, and the window's light caught broadly in the coat
    col += KEY * (pow(nh, 26.0) * 0.08 + pow(nh, 6.0) * 0.03) * occl;
    col += KEY * pow(max(dot(reflect(-V, n), uLight), 0.0), 10.0) * 0.07 * occl;
    col += KEY * pow(max(dot(n, normalize(WIN + V)), 0.0), 46.0) * 0.26 * occl;
    col = mix(col, amb * 0.85 * occl, fres * 0.12);
  }
  else if (uKind < 1.5) { col += KEY * (pow(nh, 34.0) * 0.3 + pow(nh, 7.0) * 0.08 + pow(max(dot(n, normalize(WIN + V)), 0.0), 50.0) * 0.45) * occl; col = mix(col, vec3(0.78, 0.8, 0.84) * occl, fres * 0.15); }
  else if (uKind < 2.5) { col += KEY * (pow(nh, 40.0) * 0.2 + pow(nh, 8.0) * 0.05 + pow(max(dot(n, normalize(WIN + V)), 0.0), 56.0) * 0.32) * occl; col = mix(col, amb * 0.55 * occl, fres * 0.15); }
  else if (uKind < 3.5) { col += base * 0.35 * pow(1.0 - max(dot(n, V), 0.0), 2.0) * occl; }
  else { col += KEY * pow(nh, 20.0) * 0.06; }
  vec3 sun = texture2D(tSun, gl_FragCoord.xy / uScreen).rgb;
  vec3 lit = mix(2.0 * col * sun, 1.0 - 2.0 * (1.0 - col) * (1.0 - sun), step(0.5, sun));
  col = mix(col, lit, 0.2);
  float dl = dawnLight();
  col *= dl;
  // the lock's light: on as the room goes dark. The padlock glows, and lights what is near it (the boss's face, a little
  // of the steel ring and the lid round it), falling off within a centimetre or two.
  float E = smoothstep(0.15, 0.6, 1.0 - dl) * uLedOn;
  if (uLed.w > 0.5 && E > 0.0) {
    vec2 lp = vLP.xy - uLedC; float rl = length(lp);
    vec3 q = vec3(uLedC + (rl > 1e-6 ? lp / rl * uLed.x : vec2(uLed.x, 0.0)), uLed.y);
    vec3 d = q - vLP; float dist = length(d);
    float fall = exp(-dist / 0.024);
    float face = max(dot(pn, d / max(dist, 1e-6)), 0.0) * 0.75 + 0.25;
    col += (base * 1.5 + 0.06) * LEDC * fall * face * E * uLed.z;
  }
  if (uKind > 3.5) col += LEDC * uEmit * E;
  gl_FragColor = vec4(col, 1.0);
  if (uDebug > 0.5 && uDebug < 1.5) gl_FragColor = vec4(n * 0.5 + 0.5, 1.0);
  if (uDebug > 1.5 && uDebug < 2.5) gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, 1.0);
  if (uDebug > 2.5 && uDebug < 3.5) gl_FragColor = vec4(ln * 0.5 + 0.5, 1.0);
  if (uDebug > 3.5 && uDebug < 4.5) gl_FragColor = vec4(uSeam.y, uFoot, fract(vLP.z * 38.0), 1.0);
  if (uDebug > 4.5) gl_FragColor = vec4(occl, smoothstep(uSeam.x - 0.009, uSeam.x, vLP.z), vLP.z * 5.0, 1.0);
}`;

const SHADOW_VERTEX = /* glsl */ `
varying vec2 vL;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vL = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** The bag's shadow (lib/mat/zomatoBag.ts): a footprint swept from its foot to its top along the light, soft with height. */
const SHADOW_FRAGMENT = /* glsl */ `
uniform vec2 uC; uniform float uAng; uniform vec2 uHalf; uniform float uR; uniform float uB; uniform float uT; uniform vec2 uDir;
uniform float uStrength; uniform float uAlpha; uniform float uDawn; uniform vec2 uScreen;
varying vec2 vL;
${DAWN}
float roundBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, -s * p.x + c * p.y); }
float caster(vec2 p) { return roundBox(rot(p - uC, uAng), uHalf, uR); }
void main() {
  float sweep = 0.0;
  for (int i = 0; i < 10; i++) {
    float t = float(i) / 9.0;
    float h = mix(uB, uT, t);
    float blur = 0.003 + h * 0.3;
    sweep = max(sweep, (1.0 - smoothstep(-blur, blur, caster(vL - uDir * h))) * mix(1.0, 0.72, t));
  }
  float halo = 1.0 - smoothstep(-(0.02 + uT * 0.8), 0.02 + uT * 0.8, caster(vL - uDir * uT * 1.6) + 0.01);
  float d0 = caster(vL);
  float contact = (1.0 - smoothstep(0.0, 0.006 + uT * 0.06, d0)) * step(-0.002, d0) * clamp(1.0 - uB / 0.03, 0.0, 1.0) * clamp(uT / 0.02, 0.0, 1.0);
  float dark = 1.0 - (1.0 - sweep * 0.6) * (1.0 - halo * 0.3) * (1.0 - contact * 0.55);
  dark *= uStrength * clamp(1.0 - uB * 1.2, 0.25, 1.0);
  if (dark * uAlpha < 0.003) discard;
  gl_FragColor = vec4(vec3(0.008, 0.039, 0.173) * dawnLight(), dark * uAlpha);
}`;

const LIGHT = new Vector3(0.35, 0.45, 0.9).normalize();
/** the light in the box's own frame (for the shade inside it), and the plane of the lid standing open (body frame: y, its foot, its top, on) */
const KEY_LOCAL = new Vector3();
const LID_SHADE = new Vector4();
const SHADOW_DIR = new Vector2(-0.55, -0.7);
const hex = (s: string) => { const n = parseInt(s.slice(1), 16); return new Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

/* ---------- shapes ---------- */

type P2 = [number, number];
/** A closed outline as a function of how far in from it you are (d): its points and outward normals, the same count at every d. */
type Ring = (d: number) => { p: P2[]; n: P2[] };
const rrectRing = (hx: number, hy: number, r: number, seg = 10): Ring => (d) => {
  const ax = hx - d; const ay = hy - d; const rr = Math.max(r - d, 1e-6);
  const corners: Array<[number, number, number]> = [[ax - rr, ay - rr, 0], [-ax + rr, ay - rr, Math.PI / 2], [-ax + rr, -ay + rr, Math.PI], [ax - rr, -ay + rr, Math.PI * 1.5]];
  const p: P2[] = []; const n: P2[] = [];
  for (const [cx, cy, a0] of corners) for (let i = 0; i <= seg; i++) { const a = a0 + (i / seg) * (Math.PI / 2); p.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); n.push([Math.cos(a), Math.sin(a)]); }
  return { p, n };
};
const circleRing = (R: number, seg = 96): Ring => (d) => {
  const r = Math.max(R - d, 0); const p: P2[] = []; const n: P2[] = [];
  for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); n.push([Math.cos(a), Math.sin(a)]); }
  return { p, n };
};
/** Points of an arc in the profile's (s, z) plane (s: outward from the outline). */
const arc = (cs: number, cz: number, r: number, a0: number, a1: number, n = 6): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cs + Math.cos(a) * r, cz + Math.sin(a) * r] as P2; });
const deg = Math.PI / 180;
/** Join runs of (s, z) points, dropping a point that repeats the one before it. */
const join = (...runs: P2[][]): P2[] => { const out: P2[] = []; for (const run of runs) for (const p of run) { const last = out[out.length - 1]; if (!last || Math.hypot(last[0] - p[0], last[1] - p[1]) > 1e-9) out.push(p); } return out; };

/** Make sure a geometry's triangles face the way its normals point (front faces only are drawn). */
function orient(pos: number[], nor: number[], idx: number[]) {
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
    const e1 = [pos[b * 3] - pos[a * 3], pos[b * 3 + 1] - pos[a * 3 + 1], pos[b * 3 + 2] - pos[a * 3 + 2]];
    const e2 = [pos[c * 3] - pos[a * 3], pos[c * 3 + 1] - pos[a * 3 + 1], pos[c * 3 + 2] - pos[a * 3 + 2]];
    const cx = e1[1] * e2[2] - e1[2] * e2[1]; const cy = e1[2] * e2[0] - e1[0] * e2[2]; const cz = e1[0] * e2[1] - e1[1] * e2[0];
    const area = Math.hypot(cx, cy, cz);
    if (area < 1e-14) continue;
    const dot = cx * (nor[a * 3] + nor[b * 3] + nor[c * 3]) + cy * (nor[a * 3 + 1] + nor[b * 3 + 1] + nor[c * 3 + 1]) + cz * (nor[a * 3 + 2] + nor[b * 3 + 2] + nor[c * 3 + 2]);
    if (dot < 0) { idx[t + 1] = c; idx[t + 2] = b; }
  }
}
function geometry(pos: number[], nor: number[], idx: number[], uv?: number[]): BufferGeometry {
  orient(pos, nor, idx);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv ?? new Array((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(idx);
  return g;
}
/**
 * Sweep a profile round an outline: each (s, z) point (s outward from the outline, so s = -inset) becomes a ring at that
 * inset and height. Normals come from the profile's own slope (crisp where two runs meet, smooth along a run).
 */
function sweep(ring: Ring, prof: P2[], scale = 1): BufferGeometry {
  const m = prof.length;
  const pn = prof.map((_, i) => {
    const a = prof[Math.max(0, i - 1)]; const b = prof[Math.min(m - 1, i + 1)];
    const ds = b[0] - a[0]; const dz = b[1] - a[1]; const L = Math.hypot(ds, dz) || 1;
    return [dz / L, -ds / L] as P2;
  });
  const rings = prof.map(([s]) => ring(-s));
  const k = rings[0].p.length;
  const pos: number[] = []; const nor: number[] = []; const idx: number[] = [];
  for (let i = 0; i < m; i++) for (let j = 0; j < k; j++) {
    const [x, y] = rings[i].p[j]; const [nx, ny] = rings[i].n[j];
    pos.push(x * scale, y * scale, prof[i][1] * scale);
    nor.push(nx * pn[i][0], ny * pn[i][0], pn[i][1]);
  }
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < k; j++) {
    const j2 = (j + 1) % k; const a = i * k + j; const b = i * k + j2; const c = (i + 1) * k + j; const d = (i + 1) * k + j2;
    idx.push(a, b, c, b, d, c);
  }
  return geometry(pos, nor, idx);
}
/** A flat cap filling an outline at an inset, facing up or down; uv spans `uvSize` across its middle. */
function cap(ring: Ring, inset: number, z: number, up: boolean, scale = 1, uvSize = 1): BufferGeometry {
  const { p } = ring(inset);
  const pos = [0, 0, z * scale]; const nor = [0, 0, up ? 1 : -1]; const uv = [0.5, 0.5]; const idx: number[] = [];
  p.forEach(([x, y]) => { pos.push(x * scale, y * scale, z * scale); nor.push(0, 0, up ? 1 : -1); uv.push(x / uvSize + 0.5, y / uvSize + 0.5); });
  for (let j = 0; j < p.length; j++) idx.push(0, j + 1, ((j + 1) % p.length) + 1);
  return geometry(pos, nor, idx, uv);
}
/** A small rounded block (hardware: the bolt, the keeper's parts): half sizes in plan, from z0 to z1, edges rounded by e. */
function slab(hx: number, hy: number, r: number, z0: number, z1: number, e: number, scale = 1): BufferGeometry[] {
  const ring = rrectRing(hx, hy, r, 5);
  return [
    sweep(ring, join(arc(-e, z0 + e, e, -90 * deg, 0, 3), arc(-e, z1 - e, e, 0, 90 * deg, 3)), scale),
    cap(ring, e, z1, true, scale), cap(ring, e, z0, false, scale),
  ];
}
/** A rounded rectangle as a flat shape (cm), centred on (cx, cy). */
function roundRect(cx: number, cy: number, w: number, h: number, r: number): Shape {
  const sh = new Shape(); const x0 = cx - w / 2; const x1 = cx + w / 2; const y0 = cy - h / 2; const y1 = cy + h / 2;
  sh.moveTo(x0 + r, y0); sh.lineTo(x1 - r, y0); sh.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false); sh.lineTo(x1, y1 - r); sh.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  sh.lineTo(x0 + r, y1); sh.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false); sh.lineTo(x0, y0 + r); sh.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return sh;
}
/**
 * The padlock on the lock's face (cm, the face's middle at 0): a rounded body with a keyhole cut through it, and a
 * shackle (a round-topped U) whose legs run down under the body. `pivot` is the foot of its left leg, at the body's top:
 * it lifts from there and swings open on that leg.
 */
// (Adi, asked three times: "make it more chunkier, that lock silhouette": a fat app-icon padlock, its shackle bar a quarter of
// the body's width, a short stout arch, a wide squat body with big rounded corners, a big keyhole)
const PADLOCK = { body: { cx: 0, cy: -1.0, w: 4.0, h: 2.9, r: 0.75 }, shackle: { ro: 1.55, ri: 0.55, rise: 0.45, below: 0.65 } };
const PADLOCK_TOP = PADLOCK.body.cy + PADLOCK.body.h / 2;
const PIVOT = { x: -(PADLOCK.shackle.ro + PADLOCK.shackle.ri) / 2, y: PADLOCK_TOP };
function padlockBody(): Shape {
  const b = PADLOCK.body; const sh = roundRect(b.cx, b.cy, b.w, b.h, b.r);
  // the keyhole: a round head and a slot below it, a little above the body's middle
  const kx = b.cx; const ky = b.cy + 0.2; const kr = 0.42; const kw = 0.17; const kb = ky - 0.95;
  const hole = new Path(); const ya = -Math.sqrt(kr * kr - kw * kw);
  hole.moveTo(kx - kw, kb); hole.lineTo(kx - kw, ky + ya);
  hole.absarc(kx, ky, kr, Math.atan2(ya, -kw), Math.atan2(ya, kw) - Math.PI * 2, true);
  hole.lineTo(kx + kw, kb); hole.closePath();
  sh.holes.push(hole);
  return sh;
}
function padlockShackle(): Shape {
  const { ro, ri, rise, below } = PADLOCK.shackle; const cy = PADLOCK_TOP + rise; const foot = PADLOCK_TOP - below;
  const sh = new Shape();
  sh.moveTo(-ro, foot); sh.lineTo(-ro, cy); sh.absarc(0, cy, ro, Math.PI, 0, true); sh.lineTo(ro, foot); sh.lineTo(ri, foot);
  sh.lineTo(ri, cy); sh.absarc(0, cy, ri, 0, Math.PI, false); sh.lineTo(-ri, foot); sh.closePath();
  return sh;
}

/** Sweep a profile as flat facets (each pair of points its own strip): crisp chamfers, as machined edges are. */
function facets(ring: Ring, pts: P2[], scale: number): BufferGeometry[] {
  return pts.slice(1).map((p, i) => sweep(ring, [pts[i], p], scale));
}

/* ---------- the layer ---------- */

/**
 * open: the lid, 0 shut to 1 against its hinge. dial: the lock's turn in radians, 0 shut; it lifts the padlock's shackle
 * and, past half way, swings it open on its left leg (fully open from pi on). locked: the bolt under the lid is thrown.
 */
export interface LockboxPose { open: number; dial: number; locked: boolean }
export interface LockboxLayer extends MatLayer {
  readonly ready: Promise<void>;
  /** the lid (0 shut, 1 open against its hinge), the lock (radians: 0 shut, pi and past fully open), the bolt */
  pose(p: Partial<LockboxPose>): void;
  /**
   * Whether the box is on the mat at all (its body and its shadows). The home asks for it only while the mat's wide view or
   * Self's vault is the view: in any other close-up (Zomato's bag, a book, the record) the box is not drawn, so it never
   * lies over another piece. A box not yet built stays unseen either way.
   */
  present(on: boolean): void;
  /** the box is in the scene and drawn now (built, and asked for): for checks */
  readonly shown: boolean;
  /** for stills: hold the camera on the box ('close', a slanted close-up as the Zomato bag's) or give it back ('home') */
  view(mode: 'home' | 'close'): void;
  /** for stills: set the room's light (the engine's own opening light, 0 dark to 1 lit) */
  setDawn(v: number): void;
  /** for checking: 1 world normals as lit, 2 world normals as passed, 3 local normals (0: off) */
  debug(v: number): void;
}

export function createLockboxLayer(opts: { x: number; y: number; /** radians, counter-clockwise */ turn: number; /** build only once this has happened (the home: the room's light has begun to come up) */ after?: Promise<unknown> }): LockboxLayer {
  let ctx: MatLayerContext | null = null;
  const root = new Group();
  const parts: Array<{ dispose(): void }> = [];
  const mats: ShaderMaterial[] = [];
  const state: LockboxPose = { open: 0, dial: 0, locked: true };
  let viewMode: 'home' | 'close' = 'home';
  /** built and shown at the end of its build; asked for by the view (present) */
  let built = false; let wanted = true;
  /** the room's light has begun: built before it, the box waits unseen (it would stand alone in the dark while the rest is made ready) */
  let dawned = false;
  const showing = () => { const on = built && wanted && dawned; root.visible = on; shadows.forEach((s) => { s.mesh.visible = on; }); };
  const pivot = new Group(); const lid = new Group(); const lockG = new Group(); const shackle = new Group(); const bolt = new Group();
  const shadows: Array<{ mat: ShaderMaterial; mesh: Mesh }> = [];
  /** what the lock's boss shades: the lid's paint and the steel ring round the boss */
  const shadeMats: ShaderMaterial[] = [];
  let resolve: () => void = () => undefined;
  const ready = new Promise<void>((r) => { resolve = r; });

  const add = <T extends { dispose(): void }>(t: T): T => { parts.push(t); return t; };
  const tex = (canvas: HTMLCanvasElement, repeat = false): Texture => {
    const t = new CanvasTexture(canvas);
    t.colorSpace = NoColorSpace; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = ctx?.maxAnisotropy ?? 4;
    if (repeat) { t.wrapS = RepeatWrapping; t.wrapT = RepeatWrapping; }
    return add(t);
  };
  const mat = (o: { kind: number; base: string; map?: Texture; mode?: number; rect?: [number, number, number, number]; height?: Texture; heightAmt?: number; texel?: number; led?: [number, number, number]; ledC?: [number, number]; emit?: number; seam?: [number, number]; foot?: boolean; cav?: [number, number, number]; wear?: number }) => {
    const m = new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: true, depthWrite: true,
      uniforms: {
        uKind: { value: o.kind }, uBase: { value: hex(o.base) },
        uMapMode: { value: o.map ? o.mode ?? 1 : 0 }, tMap: { value: o.map ?? null }, uRect: { value: new Vector4(...(o.rect ?? [0, 0, 1, 1])) },
        tHeight: { value: o.height ?? null }, uHeight: { value: o.height ? o.heightAmt ?? 0 : 0 }, uTexel: { value: o.texel ?? 0.001 },
        uLed: { value: new Vector4(cm(1.7), cm(S.Hl + S.recessZ - 0.02 + S.bossH + 0.12), o.led?.[2] ?? 1, o.led ? 1 : 0) }, uLedC: { value: new Vector2(...(o.ledC ?? [0, 0])) }, uEmit: { value: o.emit ?? 0 }, uLedOn: { value: 1 },
        uSeam: { value: new Vector2(...(o.seam ?? [0, 0])) }, uFoot: { value: o.foot ? 1 : 0 },
        uCav: { value: new Vector4(...(o.cav ?? [0, 0, 0]), o.cav ? 1 : 0) }, uDialShadow: { value: new Vector4(0, 0, 0, 0) }, uWear: { value: o.wear ?? 1 },
        uLight: { value: LIGHT }, tSun: { value: ctx!.sunTexture }, uScreen: { value: ctx!.screenSize }, uDawn: ctx!.dawn, uDebug: { value: 0 },
        uKeyLocal: { value: KEY_LOCAL }, uLidShade: { value: LID_SHADE },
      },
    });
    mats.push(m); return add(m);
  };
  const mesh = (geo: BufferGeometry, m: ShaderMaterial, parent: Group) => {
    add(geo); const me = new Mesh(geo, m); me.frustumCulled = false; me.renderOrder = 40; parent.add(me); return me;
  };
  const shadow = (strength = 1) => {
    const geo = add(new PlaneGeometry(6, 6));
    const m = add(new ShaderMaterial({
      vertexShader: SHADOW_VERTEX, fragmentShader: SHADOW_FRAGMENT, transparent: true, depthTest: false, depthWrite: false,
      uniforms: {
        uC: { value: new Vector2() }, uAng: { value: 0 }, uHalf: { value: new Vector2() }, uR: { value: 0.01 }, uB: { value: 0 }, uT: { value: 0 }, uDir: { value: SHADOW_DIR },
        uStrength: { value: strength }, uAlpha: { value: 1 }, uDawn: ctx!.dawn, uScreen: { value: ctx!.screenSize },
      },
    }));
    const me = new Mesh(geo, m); me.frustumCulled = false; me.renderOrder = 1.7; me.position.z = 0.0008;
    ctx!.scene.add(me); shadows.push({ mat: m, mesh: me });
    return m;
  };

  /** the box's drawn surfaces, made a frame ahead of its meshes (attach) */
  type Art = { lid: { color: HTMLCanvasElement; height: HTMLCanvasElement }; felt: HTMLCanvasElement; boss: HTMLCanvasElement; bezel: HTMLCanvasElement };
  const FACE_R = S.bossR - S.bossTopR;
  // (44 px a centimetre, a 1144 px lid: at 90 the build took 0.18 s of solid work just before the room lights, and the
  // light came up a third of a second later; the box is at most about 770 px wide on screen, in the dark of its play)
  const lidSteps = (mark: HTMLImageElement, logo: HTMLImageElement) => lidTopSteps({ px: 44, side: S.W, markCm: S.mark, markCy: S.markCy, lockCm: S.bezelOut, wordCm: S.word, wordCy: S.wordCy, mark, logo });
  const drawSmall = () => ({ felt: drawFelt(256), boss: drawBossFace(256, FACE_R), bezel: drawBezel(256, S.bezelOut) });
  /** every picture the box wears, to send to the graphics card one a frame before it is shown */
  const pictures: Texture[] = [];

  function build(c: MatLayerContext, art: Art) {
    const k = cm(1); // centimetres to table units: every shape is drawn in cm and scaled by k
    /** a low dome of radius R and height h, rising along +z from z 0 (rivets, screw heads) */
    const dome = (R: number, h: number) => sweep(circleRing(R, 20), Array.from({ length: 6 }, (_, i) => { const a = (i / 5) * (Math.PI / 2); return [R * Math.cos(a) - R, h * Math.sin(a)] as P2; }), k);
    const lidTopArt = art.lid;
    const lidColor = tex(lidTopArt.color); const lidHeight = tex(lidTopArt.height);
    const felt = tex(art.felt, true);
    const faceR = FACE_R;
    const bossFace = tex(art.boss);
    const bezelArt = tex(art.bezel);
    pictures.push(lidColor, lidHeight, felt, bossFace, bezelArt);
    const ring = rrectRing(HW, HW, S.Rc, 6);
    const black = mat({ kind: 2, base: BLACK });
    const graphite = mat({ kind: 2, base: '#2b3431' });
    const steel = mat({ kind: 1, base: '#8f9592' });
    const rivetSteel = mat({ kind: 1, base: '#9ba19e' });

    /* the body: thick walls, dead flat on the mat, its edges chamfered */
    const bodyPaint = mat({ kind: 0, base: PAINT, foot: true });
    // (straight up to the seam: the brim covers where the halves meet, so lid and body are one flush outline)
    facets(ring, [[-S.chFoot, 0], [0, S.chFoot], [0, S.Hb], [-(S.wall - 0.12), S.Hb], [-S.wall, S.Hb - 0.12], [-S.wall, S.floor]], k).forEach((g) => mesh(g, bodyPaint, root));
    mesh(cap(ring, S.chFoot, 0, false, k), bodyPaint, root);
    mesh(cap(ring, S.wall, S.floor, true, k), mat({ kind: 0, base: PAINT, wear: 0 }), root);
    // the ribs, pressed out of each wall up to just under the brim (the back's stop short of the hinge's leaf); the lid's
    // band carries short ribs on the same lines, so the pattern runs on across the brim
    const ribStep = 3.5; const ribX = (i: number) => (i - (S.ribs - 1) / 2) * ribStep;
    {
      const ribPaint = mat({ kind: 0, base: PAINT, foot: true });
      const step = ribStep; const hy = S.ribD / 2 + 0.05;
      for (let side = 0; side < 4; side++) {
        const z1 = side === 2 ? S.Hb - 2.9 : S.Hb - S.brimH - 0.3;
        for (let i = 0; i < S.ribs; i++) {
          const x = (i - (S.ribs - 1) / 2) * step;
          slab(S.ribW / 2, hy, 0.25, S.ribGap, z1, 0.2, k).forEach((g) => { g.translate(cm(x), cm(-(HW + S.ribD / 2 - 0.05)), 0); g.rotateZ((side * Math.PI) / 2); mesh(g, ribPaint, root); });
        }
      }
    }
    /* the brim: a satin black band round the box where it closes, standing out from the walls, its lower half on the
       body and its upper half on the lid (each half keeps its black rim when the lid is up); domed steel rivets on each
       half, on the ribs' lines */
    const brimMat = mat({ kind: 2, base: BLACK });
    const brim = (z0: number, z1: number) => { const o = S.brimOut; const r = 0.1; return sweep(ring, join([[-0.25, z0]], arc(o - r, z0 + r, r, -90 * deg, 0, 4), arc(o - r, z1 - r, r, 0, 90 * deg, 4), [[-0.25, z1]]), k); };
    const brimRivets = (parent: Group, z: number) => {
      for (const side of [0, 1, 3]) for (let i = 0; i < S.ribs; i++) {
        const g = dome(S.rivetR, S.rivetH); g.rotateX(Math.PI / 2);
        g.translate(cm(ribX(i)), cm(-(HW + S.brimOut) + 0.01), cm(z)); g.rotateZ((side * Math.PI) / 2);
        mesh(g, rivetSteel, parent);
      }
    };
    mesh(brim(S.Hb - S.brimH, S.Hb + 0.012), brimMat, root);
    brimRivets(root, S.Hb - S.brimH / 2);
    // the felt lining: its top edge a little below the rim, then down the walls and over the floor
    const fi = S.wall + 0.1; const feltTop = S.Hb - 0.4;
    const cav: [number, number, number] = [cm(HW - fi), cm(feltTop), cm(S.floor + 0.1)];
    const feltMat = mat({ kind: 3, base: '#ffffff', map: felt, mode: 4, rect: [0, 0, 1 / cm(8), 0], cav });
    mesh(sweep(ring, [[-S.wall, feltTop], [-fi, feltTop]], k), mat({ kind: 3, base: '#ffffff', map: felt, mode: 4, rect: [0, 0, 1 / cm(8), 0] }), root);
    mesh(sweep(ring, [[-fi, feltTop], [-fi, S.floor + 0.1]], k), feltMat, root);
    mesh(cap(ring, fi, S.floor + 0.1, true, k), feltMat, root);
    // the bolt's keeper, on the front wall's inside, just under the rim: a bridge whose slot the bolt shoots into
    const kd = 1.0; const ky = -(HW - fi) + kd / 2;
    {
      const block = (x0: number, x1: number, z0: number, z1: number) => {
        slab((x1 - x0) / 2, kd / 2, 0.12, z0, z1, 0.06, k).forEach((g) => { g.translate(cm((x0 + x1) / 2), cm(ky), 0); mesh(g, graphite, root); });
      };
      const H = S.Hb; // (the bolt rides 0.75 to 1.2 cm under the rim: the slot is round it)
      block(-1.65, -0.95, H - 1.55, H - 0.4); block(0.95, 1.65, H - 1.55, H - 0.4); block(-0.95, 0.95, H - 0.68, H - 0.4); block(-0.95, 0.95, H - 1.55, H - 1.28);
    }

    /* the hinge: a heavy black barrel in five knuckles along the back, its leaves on the body's back and the lid's */
    const lidZ = S.Hb + S.gapZ; // the lid's frame: its middle, at its underside
    {
      const n = 5; const kg = 0.08; const kl = (S.hingeL - kg * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const g = new CylinderGeometry(cm(S.barrelR), cm(S.barrelR), cm(kl), 28); g.rotateZ(Math.PI / 2);
        const x = -S.hingeL / 2 + kl / 2 + i * (kl + kg);
        if (i % 2 === 0) { g.translate(cm(x), cm(AXIS.y), cm(AXIS.z)); mesh(g, black, root); }
        else { g.translate(cm(x), cm(AXIS.y), cm(AXIS.z - lidZ)); mesh(g, black, lid); }
      }
      slab(S.hingeL / 2, 0.1, 0.1, S.Hb - 2.6, S.Hb - 0.1, 0.04, k).forEach((g) => { g.translate(0, cm(HW + 0.1), 0); mesh(g, black, root); });
      slab(S.hingeL / 2, 0.1, 0.1, 0.1, 2.6, 0.04, k).forEach((g) => { g.translate(0, cm(HW + 0.1), 0); mesh(g, black, lid); });
    }

    /* the lid: as thick as a door, flush with the body, the same chamfers */
    const lidPaint = mat({ kind: 0, base: PAINT, map: lidColor, mode: 2, rect: [cm(-HW), cm(-HW), cm(S.W), cm(S.W)], height: lidHeight, heightAmt: cm(0.2), texel: 1 / lidTopArt.color.width, led: [0, 0, 0.45], ledC: [0, cm(S.markCy)] });
    shadeMats.push(lidPaint);
    // (flush with the body below the brim; its top edge rounded)
    mesh(sweep(ring, join([[0, 0]], arc(-S.topR, S.Hl - S.topR, S.topR, 0, 90 * deg, 8)), k), lidPaint, lid);
    mesh(cap(ring, S.topR, S.Hl, true, k), lidPaint, lid);
    mesh(cap(ring, 0, 0, false, k), mat({ kind: 0, base: PAINT, wear: 0.3 }), lid);
    // the lid's half of the brim, its rivets, and the short ribs on its band (not on the back, where the hinge's leaf is)
    mesh(brim(-0.012, S.brimH), brimMat, lid);
    brimRivets(lid, S.brimH / 2);
    {
      const hy = S.ribD / 2 + 0.05; const ribPaint = mat({ kind: 0, base: PAINT });
      for (const side of [0, 1, 3]) for (let i = 0; i < S.ribs; i++) {
        slab(S.ribW / 2, hy, 0.25, S.brimH + 0.3, S.Hl - S.topR - 0.2, 0.2, k).forEach((g) => { g.translate(cm(ribX(i)), cm(-(HW + S.ribD / 2 - 0.05)), 0); g.rotateZ((side * Math.PI) / 2); mesh(g, ribPaint, lid); });
      }
    }
    // under the lid: a felt panel, and on it the lock's case (under the lock) and its bolt
    {
      const pr = rrectRing(HW - 2.2, HW - 2.2, 1.0, 8); const zb = -0.12;
      const fm = mat({ kind: 3, base: '#ffffff', map: felt, mode: 4, rect: [0, 0, 1 / cm(8), 0] });
      mesh(sweep(pr, join([[-0.04, zb]], arc(-0.04, zb + 0.04, 0.04, -90 * deg, 0, 3), [[0, 0]]), k), fm, lid);
      mesh(cap(pr, 0.04, zb, false, k), fm, lid);
      const caseRing = rrectRing(3.5, 2.6, 0.5, 6); const cb = zb - 1.25; const cy = S.markCy;
      [sweep(caseRing, join([[-0.18, cb]], arc(-0.18, cb + 0.18, 0.18, -90 * deg, 0, 4), [[0, zb]]), k), cap(caseRing, 0.18, cb, false, k)].forEach((g) => { g.translate(0, cm(cy), 0); mesh(g, graphite, lid); });
      for (const [x, y] of [[2.85, 1.95], [-2.85, 1.95], [2.85, -1.95], [-2.85, -1.95]]) { const g = dome(0.24, 0.1); g.rotateX(Math.PI); g.translate(cm(x), cm(cy + y), cm(cb)); mesh(g, steel, lid); }
      // the bolt: a steel bar out of the case's front, its tip in the keeper's slot when thrown
      const y0 = cy - 2.0; const y1 = ky - 0.1; const bl = y0 - y1; const bw = 1.8; const bt = 0.45;
      slab(bw / 2, bl / 2, 0.35, cb + 0.15, cb + 0.15 + bt, 0.08, k).forEach((g) => { g.translate(0, cm((y0 + y1) / 2), 0); mesh(g, steel, bolt); });
      lid.add(bolt);
    }

    /* the lock, where Self's dot is: a satin steel ring set in the lid, a dark recess inside it, and in that a tall graphite
       boss with a bold padlock raised in its face (Self's mint enamel over glass: it lights in the dark) */
    const zt = S.Hl + S.bezelH; const inW = S.bezelOut - S.bezelIn; const zr = S.Hl + S.recessZ;
    const bezelMat = mat({ kind: 1, base: STEEL, map: bezelArt, mode: 2, rect: [cm(-S.bezelOut), cm(-S.bezelOut), cm(S.bezelOut * 2), cm(S.bezelOut * 2)], led: [0, 0, 0.6] });
    shadeMats.push(bezelMat);
    mesh(sweep(circleRing(S.bezelOut, 128), join(
      [[0, S.Hl - 0.03]],
      [[0, zt - 0.1]], arc(-0.1, zt - 0.1, 0.1, 0, 90 * deg, 4),
      arc(-inW + 0.05, zt - 0.05, 0.05, 90 * deg, 180 * deg, 3),
      [[-inW, zr - 0.02]],
    ), k), bezelMat, lockG);
    {
      const g = new RingGeometry(cm(S.bossR - 0.01), cm(S.bezelIn + 0.01), 128, 1); g.translate(0, 0, cm(zr));
      mesh(g, mat({ kind: 2, base: '#0b100f' }), lockG);
    }
    const zb0 = zr - 0.02; const zb1 = zb0 + S.bossH; const rT = S.bossTopR;
    mesh(sweep(circleRing(S.bossR, 128), join([[0, zb0]], [[0, zb1 - rT]], arc(-rT, zb1 - rT, rT, 0, 90 * deg, 7)), k), mat({ kind: 2, base: '#1d2926', led: [0, 0, 1] }), lockG);
    mesh(cap(circleRing(faceR, 128), 0, zb1, true, k, faceR * 2), mat({ kind: 2, base: '#1d2926', map: bossFace, mode: 1, led: [0, 0, 1.2] }), lockG);
    {
      const enamel = mat({ kind: 4, base: LOCK_MINT, emit: 0.82 }); // (with its own coat in the last of the room's light, it lands on #00FFB6 without clipping)
      const body = new ExtrudeGeometry(padlockBody(), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3, curveSegments: 24 });
      body.scale(k, k, k); body.translate(0, 0, cm(zb1)); mesh(body, enamel, lockG);
      const sh = new ExtrudeGeometry(padlockShackle(), { depth: 0.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 32 });
      sh.translate(-PIVOT.x, -PIVOT.y, 0); sh.scale(k, k, k); mesh(sh, enamel, shackle);
      shackle.position.set(cm(PIVOT.x), cm(PIVOT.y), cm(zb1));
      lockG.add(shackle);
    }
    lockG.position.set(0, cm(S.markCy), 0);
    lid.add(lockG);

    // the hinge: the lid hangs from its axis
    pivot.position.set(0, cm(AXIS.y), cm(AXIS.z));
    lid.position.set(0, cm(-AXIS.y), cm(lidZ - AXIS.z));
    pivot.add(lid); root.add(pivot);
    root.position.set(opts.x, opts.y, 0); root.rotation.z = opts.turn;
    KEY_LOCAL.copy(LIGHT).applyAxisAngle(new Vector3(0, 0, 1), -opts.turn);
    c.scene.add(root);
    shadow(1); shadow(0.85);
    apply();
  }

  /** the lid, the padlock's shackle and the bolt as `state` has them, and the shadows that follow from them */
  const lidBox = [new Vector3(), new Vector3()];
  function apply() {
    pivot.rotation.x = -OPEN_ANGLE * state.open;
    // the padlock opening: the shackle lifts out of the body, then swings open on its left leg
    const u = Math.max(0, Math.min(1, state.dial / Math.PI)); const ease = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
    shackle.position.y = cm(PIVOT.y + 0.5 * ease(u / 0.55));
    shackle.rotation.z = 0.26 * ease((u - 0.4) / 0.6);
    bolt.position.y = state.locked ? 0 : cm(1.5);
    const closed = state.open < 0.002;
    root.updateMatrixWorld(true);
    {
      const centre = new Vector3(0, 0, 0); lockG.localToWorld(centre);
      // (from the lid, the boss stands its height; from the ring's top, less)
      const bossTop = S.recessZ - 0.02 + S.bossH;
      shadeMats.forEach((m, i) => m.uniforms.uDialShadow.value.set(centre.x, centre.y, cm(S.bossR), closed ? cm(bossTop - (i ? S.bezelH : 0)) : 0));
    }
    if (shadows.length < 2) return;
    const [body, lidS] = shadows;
    const set = (m: ShaderMaterial, cx: number, cy: number, hx: number, hy: number, r: number, b: number, t: number, on: boolean) => {
      const u = m.uniforms; const p = new Vector3(cx, cy, 0).applyMatrix4(root.matrixWorld);
      u.uC.value.set(p.x, p.y); u.uAng.value = root.rotation.z; u.uHalf.value.set(hx, hy); u.uR.value = r; u.uB.value = b; u.uT.value = Math.max(b + 0.002, t); u.uAlpha.value = on ? 1 : 0;
    };
    set(body.mat, 0, 0, cm(HW), cm(HW), cm(S.Rc), 0, cm(closed ? S.Hb + S.gapZ + S.Hl : S.Hb), true);
    // the lid standing open: its box in the body's frame, from its corners
    lidBox[0].set(Infinity, Infinity, Infinity); lidBox[1].set(-Infinity, -Infinity, -Infinity);
    const m = new Matrix4().copy(pivot.matrix).multiply(lid.matrix);
    for (const x of [-HW, HW]) for (const y of [-HW, HW]) for (const z of [0, S.Hl + S.bossH]) {
      const v = new Vector3(cm(x), cm(y), cm(z)).applyMatrix4(m); lidBox[0].min(v); lidBox[1].max(v);
    }
    LID_SHADE.set((lidBox[0].y + lidBox[1].y) / 2, lidBox[0].z, lidBox[1].z, state.open > 0.3 ? 1 : 0);
    set(lidS.mat, (lidBox[0].x + lidBox[1].x) / 2, (lidBox[0].y + lidBox[1].y) / 2, (lidBox[1].x - lidBox[0].x) / 2, (lidBox[1].y - lidBox[0].y) / 2, cm(0.6), Math.max(0, lidBox[0].z), lidBox[1].z, !closed);
  }

  /* the camera, for stills: framed as the Zomato bag frames its close-ups (lib/mat/zomatoBag.ts frame) */
  /** `tall`: how much of the view's height (table units, across the line of sight) the window holds */
  const frame = (camera: PerspectiveCamera, cx: number, cy: number, tall: number, pitch: number, tz: number) => {
    const tanH = Math.tan(((camera.fov / 2) * Math.PI) / 180);
    const dist = tall / (2 * tanH);
    camera.position.set(cx, cy - dist * Math.sin(pitch), tz + dist * Math.cos(pitch));
    camera.up.set(0, 1, 0); camera.lookAt(cx, cy, tz);
    camera.updateMatrixWorld(true);
  };

  return {
    ready,
    attach(c) {
      ctx = c;
      // (its 0.1 s of solid work is done in the first dark instant of the room's light coming up, never just before it:
      // there it held the light back, measured)
      // And it is spread over frames, each a short piece (the engine counts at most 50 ms of a frame toward the light, so
      // one long frame holds the light back by what it runs over): the lid's two pictures, the small pictures, the meshes
      // (unseen), their shaders compiled off the page, each picture sent to the graphics card, and only then shown.
      const next = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
      (async () => {
        const [mark, logo] = await Promise.all([loadPicture('/images/self-mark.svg'), loadPicture('/images/self-logo.svg'), opts.after]);
        if (ctx !== c) return;
        const t0 = performance.now();
        const steps = lidSteps(mark, logo);
        const lid = { height: steps.height(), color: null as unknown as HTMLCanvasElement };
        await next();
        lid.color = steps.color();
        await next();
        const small = drawSmall();
        await next();
        if (ctx !== c) return;
        root.visible = false;
        build(c, { lid, ...small });
        shadows.forEach((s) => { s.mesh.visible = false; });
        await next();
        await c.renderer.compileAsync(root, new PerspectiveCamera(), c.scene).catch(() => undefined);
        for (const picture of pictures) { if (ctx !== c) return; c.renderer.initTexture(picture); await next(); }
        if (ctx !== c) return;
        built = true; showing();
        performance.measure('self-box-build', { start: t0 });
        c.invalidate();
      })().catch((error: unknown) => { console.error('The Self lockbox could not be built', error); }).then(resolve);
    },
    update(_dt, camera) {
      if (!dawned && ctx && ctx.dawn.value > 0) { dawned = true; showing(); }
      if (viewMode === 'close') {
        // slanted 0.5 rad as the bag's close-ups are; the box low in the window, room above it for the lid standing open
        const p = new Vector3(0, 0.3, 0).applyMatrix4(root.matrixWorld);
        frame(camera, p.x, p.y, 1.55, 0.5, 0.15);
        return true;
      }
      return false;
    },
    pose(p) { Object.assign(state, p); if (ctx) { apply(); ctx.invalidate(); } },
    get shown() { return built && wanted && root.visible; },
    present(on) { if (wanted === on) return; wanted = on; showing(); ctx?.invalidate(); },
    view(mode) { viewMode = mode; ctx?.invalidate(); },
    setDawn(v) { if (!ctx) return; ctx.dawn.value = v; ctx.invalidate(); },
    debug(v: number) { mats.forEach((m) => { m.uniforms.uDebug.value = v; }); ctx?.invalidate(); },
    dispose() {
      root.removeFromParent(); shadows.forEach((s) => s.mesh.removeFromParent());
      parts.forEach((p) => p.dispose()); parts.length = 0; ctx = null;
    },
  };
}
