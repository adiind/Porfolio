/**
 * His public GitHub repositories as a stack of 3.5" floppy disks on the home mat, a MatLayer for the flip-book engine (its
 * camera, window light, opening light and one loop). One disk a repository (./repos.ts).
 *
 * Built the way the Self lockbox and the Zomato bag are (lib/mat/self/lockboxLayer.ts, lib/mat/zomatoBag.ts): solids with
 * drawn surfaces (./floppyArt.ts), a little over real size (SCALE) so the stack reads beside the GitHub card.
 *
 * The plastic (Adi, 2026-12-05: "what if this was like Apple's plastic translucent material in the '90s, Apple bluish
 * type thing"): the see-through polycarbonate of the 1998 iMac, in one family of its blues (./repos.ts). It is really
 * seen through: the shell is drawn over whatever lies under it (the mat's grid, the disk below, its own shadow), more of
 * it where the plastic is thin (the clear border past the disk) and less where something inside stops the eye. Inside,
 * a millimetre or two under the face and shifting against it as the eye moves: the fine pinstripes molded into the inner
 * wall, the magnetic disk (dark oxide, its tracks catching the window), the cloth liner it turns against, the steel hub
 * with its two holes (it turns as a disk travels, and spins up when its shutter opens), the shutter's wire spring in the
 * top left corner, the black write-protect tab, the molded ring, bosses and ribs (deeper in colour: more plastic in the
 * light's way). The light carried through the plastic comes out along its edges as a fine bright line; the bevels take a
 * crisp catch of the window. Satin, not gloss: no broad sheen anywhere.
 *
 * The shutter is brushed satin steel folded over the top edge, and it slides (if it looks like it opens, it opens):
 * closed, its window lies over plastic; held up, it slides a centimetre to the left along its track and its window
 * comes over the head window cut through the shell, onto the dark disk itself. The label is archival cotton paper in the
 * well. Light as the bag has it: soft sky over the mat's blue bounce, a warm key from the upper right, the window's light
 * and leaf shade. A disk's shadow is light and in its own hue (the window's light comes through it), darker where the
 * disk inside stops it, and once it is off the mat the light the plastic gathers falls inside that shadow as a soft
 * glow in its far corners and a few soft threads, never an outline (./SHADOW_FRAGMENT).
 *
 * At rest the ten disks lie in one squared stack, each a little crooked on the one below, held by a charcoal card GitHub
 * band round its middle. Opened (a click, the camera comes down at a slant): the band slides off along the disks and is
 * set down behind them, out of the close-up; the disks are dealt off the top, each lifted and carried
 * in an arc, into a fan on the mat (a hand of cards laid down: each lies on the edge of the one to its left, so all ten
 * are in sight at once), and the one chosen is held up in front of the fan, tipped toward the eye, its shutter open.
 * A step: the whole fan travels one place round its arc; the next disk is lifted off the fan's top end as the held one
 * is carried down to its other end and drawn in under the edge of its neighbour (and the other way about: drawn out
 * low, lifted as it clears). All of them (Adi: "some way where I'm seeing all of them together at once"): the fan
 * closes into a ring on the mat, each disk lying on its neighbour all the way round like the leaves of a camera's iris,
 * labels outward (the 1999 "Yum" picture of five iMacs in a ring); the ring turns with the wheel, and a disk under the
 * pointer is lifted out of it, turned upright and opened. Closed: they go back onto the stack, bottom first. Nothing
 * fades, bounces or slides flat, and nothing moves by itself: every motion follows a click, the wheel or the pointer, so
 * the loop sleeps once things have settled.
 *
 * Units: the engine's table units (one is 38 cm). The mat is the xy plane, z is up. The disks are drawn in centimetres
 * and scaled.
 */
import {
  BufferGeometry, CanvasTexture, ClampToEdgeWrapping, Euler, ExtrudeGeometry, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  NoColorSpace, PerspectiveCamera, PlaneGeometry, Raycaster, ShaderMaterial, Shape, Texture, Vector2, Vector3, Vector4,
} from 'three';
import type { MatLayer, MatLayerContext } from '../../flipbook/matLayer';
import { createLens } from '../../flipbook/lens';
import { whenStill } from '../../flipbook/quiet';
import { loadFlipbookFonts } from '../../flipbook/pageArt';
import { BAND, BAND_CARD, DISK, LABEL_PX, drawBand, drawFaceMap, drawInsideMap, drawInsideMore, drawLabel, loadPicture, outline, PLATTER } from './floppyArt';
import { GITHUB_PATH } from '../githubRiseLayer';
import { drawSlip, drawStageInk, STAGE } from './githubStageArt';
import { GITHUB_PROFILE, PUBLIC_MERGED_PRS } from './githubStats';
import type { FloppyRepo } from './repos';

/** a little over real size, so the stack holds its own beside the GitHub card (every part grows together) */
const SCALE = 1.55;
const CM = SCALE / 38;
const N_MAX = 12;
/** how far the held disk leans toward the pointer at the window's edge (radians, about 4°) */
const LEAN = 0.07;
const ZERO2 = new Vector2();

/* ---------- easing (as the presentations stack has it) ---------- */
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const between = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
/** starts gently, ends gently */
const flow = (k: number) => { k = clamp01(k); return k * k * (3 - 2 * k); };
/** starts already moving, settles on a long soft tail */
const glide = (k: number) => 1 - (1 - clamp01(k)) ** 3;

/** the open: from the click to every disk in its place, seconds */
export const FLOPPY_END = 1.28;
/** closing plays the same clock backwards, this much faster */
const CLOSE_SPEED = 2.6;
/** Opening plays it this much faster than it was drawn (1.28 s on paper, 1 s on the mat), as the camera comes down. */
const OPEN_SPEED = 1.28;
/** the deal starts the moment the band has slid clear of the disks (BAND_GO, about 0.15 s) */
const DEAL = { start: 0.17, every: 0.045, take: 0.7, air: 4.2 } as const;
/**
 * First the whole banded stack lifts off the mat (RAISE cm by `up` s, its shadow leaving the mat), so the band slides off
 * in the air, over the GitHub card's end, never along the mat into it. The band: slid off along the disks from `from` s
 * (`slide` cm in `take` s; it is clear of them after 9.5), then carried in one arc (`air` cm high, from `carry` s after
 * it began, for `over` s) to where it lies while the disks are out, turned a little.
 */
const RAISE = { by: 2.4, up: 0.14 } as const;
const BAND_GO = { from: 0.06, take: 0.34, slide: 11.5, carry: 0.2, over: 0.7, air: 3.2 } as const;

/* ---------- shaders ---------- */

const DAWN = /* glsl */ `
float dawnLight() {
  vec2 d = (gl_FragCoord.xy / uScreen - vec2(0.5, 0.74)) * vec2(uScreen.x / uScreen.y, 1.0);
  float away = length(d);
  float k = clamp(uDawn * 2.1 - away, 0.0, 1.0);
  float pool = 0.2 * exp(-away * away * 7.0);
  return mix(0.06 + pool, 1.0, k * k * (3.0 - 2.0 * k));
}`;
const NOISE = /* glsl */ `
float hash3(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}`;
const LIGHTS = /* glsl */ `
const vec3 BOUNCE = vec3(0.54, 0.65, 0.93);
const vec3 KEY = vec3(1.0, 0.957, 0.886);
/** the window itself, low on the right: what rolled edges catch */
const vec3 WIN = vec3(0.7466, 0.3484, 0.5475);
vec3 windowLight(vec3 col) {
  vec3 sun = texture2D(tSun, gl_FragCoord.xy / uScreen).rgb;
  vec3 lit = mix(2.0 * col * sun, 1.0 - 2.0 * (1.0 - col) * (1.0 - sun), step(0.5, sun));
  return mix(col, lit, 0.2) * dawnLight();
}`;
/**
 * The shade of the disks lifted above a point of another thing (the held one over the fan, one in the air over the rest):
 * each footprint carried along the light from its own height down to this point's, soft with the drop, and light and
 * in the disk's own hue (the window's light comes through it), darker where the magnetic disk inside stops it. A thing
 * never shades itself (uOverOn). Two at most, the two highest (the layer picks them every frame).
 */
const OVER = /* glsl */ `
uniform vec4 uOverA[2]; uniform vec4 uOverB[2]; uniform vec3 uOverTint[2]; uniform vec2 uOverOn;
vec3 overShade(vec3 col, vec3 w) {
  for (int i = 0; i < 2; i++) {
    float on = (i == 0 ? uOverOn.x : uOverOn.y) * uOverA[i].w;
    float dh = uOverB[i].z - w.z;
    if (on < 0.002 || dh < 0.004) continue;
    vec2 p = w.xy - vec2(${(-0.55).toFixed(2)}, ${(-0.7).toFixed(2)}) * dh - uOverA[i].xy;
    float c = cos(uOverA[i].z), s = sin(uOverA[i].z); vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);
    vec2 b = uOverB[i].xy; vec2 e = abs(q) - b + 0.006;
    float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.006;
    float blur = 0.004 + dh * 0.115;
    float k = (1.0 - smoothstep(-blur, blur, d)) * on * smoothstep(0.004, 0.028, dh);
    float squash = b.y / ${(DISK.H / 2 * CM).toFixed(5)};
    float core = 1.0 - smoothstep(-blur, blur, length(vec2(q.x, (q.y + ${(-PLATTER.y * CM).toFixed(5)} * squash) / max(squash, 0.2))) - ${(PLATTER.r * CM).toFixed(5)});
    vec3 through = mix(vec3(0.44, 0.52, 0.7), uOverTint[i] * 0.5 + 0.3, 0.5);
    col *= mix(vec3(1.0), through * mix(1.0, 0.74, core), k * 0.9);
  }
  return col;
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
 * The molded shell: see-through polycarbonate in its colour, satin on the outside. Its face from the shared face map
 * (height, light, holes). It is drawn over what lies under it, by how much the plastic and what is inside it let
 * through (its alpha): most through the clear border past the disk, a good deal through the body, nearly nothing
 * through the magnetic disk, nothing through steel; the open corner window is a real hole. The light in it comes from
 * three places: off its skin (soft, low in contrast), scattered inside it (the shell's own hue, deeper where there is
 * more plastic: the wall, the ribs), and carried through the plastic to its edges, where it comes out as a fine bright
 * line just inside the outline and a crisp catch of the window on the rolled bevels. What is inside is drawn from the
 * two inside maps (./floppyArt.ts), a millimetre or two under the face so it shifts against it as the eye moves; the
 * hub is turned by uSpin. The shutter's own shade on the track follows it as it slides (uShut, 0 closed to 1 open).
 */
const SHELL_FRAGMENT = /* glsl */ `
uniform mat4 modelMatrix;
uniform vec3 uBase; uniform sampler2D tFace; uniform sampler2D tInside; uniform sampler2D tMore; uniform vec2 uSize; uniform float uTexel; uniform float uRelief; uniform float uSeed;
uniform float uLift; uniform vec4 uLabel; uniform float uCut; uniform float uR;
uniform float uShut; uniform float uSpin; uniform vec4 uShutter;
uniform vec3 uLight; uniform sampler2D tSun; uniform vec2 uScreen; uniform float uDawn; uniform float uAlpha;
varying vec3 vN; varying vec3 vLN; varying vec3 vLP; varying vec3 vW; varying vec2 vUv;
${DAWN}
${NOISE}
${LIGHTS}
${OVER}
const vec2 PLATTER = vec2(${PLATTER.x.toFixed(3)}, ${PLATTER.y.toFixed(3)});
/** a hue made brighter by the light carried through it, still saturated (never toward white) */
vec3 lit0(vec3 t) { return min(t * 1.4 + t * t * 0.2, vec3(1.0)); }
/** distance to the shell's outline (cm, negative inside): its rounded box with the top right corner cut off */
float outlineSd(vec2 p) {
  vec2 b = uSize * 0.5; vec2 q = abs(p) - b + uR;
  float box = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uR;
  return max(box, dot(p, vec2(0.7071)) - (b.x + b.y - uCut) * 0.7071);
}
/** a highlight stretched across circular grooves (Kajiya-Kay along the groove) */
float aniso(vec3 T, vec3 H, float k) { float th = dot(T, H); return pow(sqrt(max(1.0 - th * th, 0.0)), k); }
vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
void main() {
  vec3 ln = normalize(vLN);
  vec3 tint = uBase;
  // the skin: a soft fine grain (no pebble: it scatters, it doesn't sparkle), and a slow cloudiness in the plastic
  vec3 q = vLP * 30.0;
  vec3 wob = vec3(vnoise(q), vnoise(q + 19.7), vnoise(q + 41.3)) - 0.5;
  vec3 pn = normalize(ln + (wob - ln * dot(wob, ln)) * 0.035);
  float occl = 1.0; float hole = 0.0; float slot = 0.0; float lip = 0.0; float pipe = 0.0; float wall = 0.0;
  float cookie = 0.0; float hub = 0.0; float mold = 0.0; float spring = 0.0; float tab = 0.0; float fleece = 0.0; float stripe = 0.0;
  float cloud = vnoise(vLP * 0.9 + uSeed) * 0.6 + vnoise(vLP * 2.3 + uSeed * 1.7) * 0.4;
  bool face = ln.z > 0.6;
  bool back = ln.z < -0.6;
  vec3 V = normalize(cameraPosition - vW);
  vec3 Vl = normalize(transpose(mat3(modelMatrix)) * V);
  vec2 par = Vl.xy / max(Vl.z, 0.35);
  vec2 deep = vLP.xy + par * 0.17;
  vec2 cc = deep - PLATTER;
  // the pinstripes molded into the inner wall (the 1998 iMac's), one every 2 mm; gone where they would be finer than a pixel
  float sx = (vLP.x + par.x * 0.13) / 0.2;
  float fine = fwidth(sx);
  if (face) {
    vec2 uv = vLP.xy / uSize + 0.5;
    vec3 m = texture2D(tFace, uv).rgb;
    float hx = texture2D(tFace, uv + vec2(uTexel, 0.0)).r - texture2D(tFace, uv - vec2(uTexel, 0.0)).r;
    float hy = texture2D(tFace, uv + vec2(0.0, uTexel * uSize.x / uSize.y)).r - texture2D(tFace, uv - vec2(0.0, uTexel * uSize.x / uSize.y)).r;
    pn = normalize(pn + vec3(-hx, -hy, 0.0) * uRelief * 0.8);
    // (light scatters into a see-through shell's recesses: their corners only half as dark as a solid's)
    occl = mix(0.72, 1.0, m.g);
    hole = smoothstep(0.75, 0.95, m.b);
    slot = smoothstep(0.3, 0.45, m.b) * (1.0 - hole);
    // what is inside: the disk and hub 1.7 mm under the face, the molded walls and the wire nearer it
    cookie = texture2D(tInside, deep / uSize + 0.5).r;
    hub = texture2D(tInside, (turned(cc, uSpin) + PLATTER) / uSize + 0.5).g;
    mold = texture2D(tInside, (vLP.xy + par * 0.08) / uSize + 0.5).b;
    vec3 more = texture2D(tMore, (vLP.xy + par * 0.11) / uSize + 0.5).rgb;
    spring = more.r; tab = more.g;
    fleece = texture2D(tMore, (vLP.xy + par * 0.15) / uSize + 0.5).b;
    float sd = outlineSd(vLP.xy);
    // (where the liner's ring runs close to the outline it would pile onto the edge's own light: let it go there)
    mold *= smoothstep(0.12, 0.45, -sd);
    // the light carried through the plastic comes out along a fine line just inside the outline
    pipe = smoothstep(-0.17, -0.09, sd) * (1.0 - smoothstep(-0.07, -0.02, sd));
    // the shell's wall, seen down through the face: a band of thicker plastic inside that line
    wall = smoothstep(-0.46, -0.34, sd) * (1.0 - smoothstep(-0.24, -0.17, sd));
    // the clear border past the disk: thinnest plastic
    lip = (1.0 - smoothstep(-0.6, -0.12, sd)) * (1.0 - cookie);
    stripe = smoothstep(0.3, 0.92, 0.5 + 0.5 * cos(6.2832 * sx)) * (1.0 - smoothstep(0.2, 0.46, fine)) * (1.0 - hub) * smoothstep(0.2, 0.5, -sd);
    // the label stands a hair proud of its well: its shadow on the plastic, down and to the left of it
    vec2 lq = abs(vLP.xy - uLabel.xy + vec2(0.05, 0.065)) - uLabel.zw + 0.2;
    float lsd = length(max(lq, 0.0)) + min(max(lq.x, lq.y), 0.0) - 0.2;
    occl *= 1.0 - 0.38 * (1.0 - smoothstep(-0.03, 0.1, lsd));
    // the shutter's shade on its track, where it is now: all round it, longer down and to the left
    vec2 sm = vec2(0.5 * (uShutter.x + uShutter.z) - uShut * uShutter.w - 0.05, 0.5 * (uShutter.y + uSize.y * 0.5 + 1.0) - 0.06);
    vec2 sq = abs(vLP.xy - sm) - vec2(0.5 * (uShutter.z - uShutter.x), 0.5 * (uSize.y * 0.5 + 1.0 - uShutter.y));
    float ssd = length(max(sq, 0.0)) + min(max(sq.x, sq.y), 0.0);
    occl *= 1.0 - 0.36 * (1.0 - smoothstep(-0.02, 0.2, ssd));
  } else if (!back) {
    // the rim: in its own shade where it meets the mat or the disk below
    occl = mix(0.8, 1.0, smoothstep(0.0, 0.16, vLP.z));
  }
  tint *= 1.0 + (cloud - 0.5) * 0.1;
  float lum = dot(tint, vec3(0.3, 0.55, 0.15));
  tint = mix(tint, vec3(lum), 0.04) * 0.96 + vec3(0.01, 0.028, 0.036);
  // more plastic in the light's way: deeper and more saturated, never greyer
  vec3 deeper = tint * tint * 1.3 + tint * 0.1;
  vec3 a = abs(ln); float edge = smoothstep(0.04, 0.3, 1.0 - max(a.x, max(a.y, a.z)));
  vec3 n = normalize(mat3(modelMatrix) * pn);
  vec3 H = normalize(uLight + V); float nh = max(dot(n, H), 0.0);
  vec3 HW = normalize(WIN + V);
  float ndl = max(dot(n, uLight), 0.0);
  vec3 amb = mix(BOUNCE, vec3(1.0), 0.5 + 0.5 * n.z);
  vec3 lit = lit0(tint);
  // 1. the skin and the milk just under it
  vec3 milk = mix(tint, vec3(0.84, 0.95, 1.0), 0.36) * 0.45 + 0.16;
  vec3 col = tint * (amb * 0.34 * occl + KEY * ndl * 0.22) + milk * amb * 0.13;
  // 2. the light scattered inside the plastic: more of it held up to the room than lying on the mat
  float block = cookie * (1.0 - hub);
  vec3 glow = tint * KEY * (0.36 + 0.1 * ndl + 0.16 * uLift);
  col += glow * (1.0 - block * 0.5) * mix(0.82, 1.0, occl);
  float alpha = 0.93;
  if (face) {
    col *= 1.0 + 0.17 * stripe * (1.0 - block * 0.5) - 0.035;
    // the cloth liner: a pale fibrous cloud between the shell and the disk
    col = mix(col, milk * (amb * 0.85 + KEY * 0.3), fleece * 0.26 * (1.0 - hub));
    // the magnetic disk: dark oxide seen through the colour, its tracks catching the window in a soft streak
    vec3 oxide = (vec3(0.075, 0.056, 0.048) + tint * 0.075) * (amb * 0.9 + KEY * 0.35);
    col = mix(col, oxide + col * 0.16, block * 0.7);
    vec3 T = normalize(mat3(modelMatrix) * vec3(-cc.y, cc.x, 0.0));
    col += KEY * mix(vec3(1.0), lit, 0.5) * (aniso(T, H, 55.0) * 0.1 + aniso(T, HW, 95.0) * 0.09) * block;
    // the steel hub, turned: its catch runs across the turning marks
    vec3 steel = vec3(0.76, 0.82, 0.88) * (amb * 0.5 + KEY * (0.26 + 0.2 * ndl));
    steel += KEY * (aniso(T, H, 30.0) * 0.16 + aniso(T, HW, 60.0) * 0.14);
    col = mix(col, mix(steel, lit, 0.22), hub * 0.84);
    // the shutter's wire spring, and the black write-protect tab in its corner window
    col = mix(col, mix(steel, lit, 0.3), spring * 0.72);
    col = mix(col, vec3(0.035, 0.04, 0.055) + tint * 0.03, tab * 0.92);
    // the molded ribs, ring and bosses, and the wall: deeper colour, a fine light side
    col = mix(col, deeper * (amb * 0.5 + KEY * 0.5), max(mold * 0.42, wall * 0.4));
    col += mix(lit, vec3(0.88, 0.97, 1.0), 0.45) * KEY * mold * 0.12;
    // the clear border past the disk
    col = mix(col, lit * KEY * 0.92, lip * 0.22);
    alpha = 0.8;
    alpha = mix(alpha, 0.58, lip * 0.9);
    alpha += mold * 0.12 + wall * 0.13 + stripe * 0.08 + pipe * 0.22 + fleece * 0.06;
    alpha = mix(alpha, 0.975, block * 0.95);
    alpha = mix(alpha, 1.0, max(hub * 0.96, max(spring * 0.85, tab)));
  }
  // 3. the edges: light carried to them, and the rim seen at a glance
  float fres = pow(1.0 - abs(dot(n, V)), 2.8);
  float side = 1.0 - smoothstep(0.2, 0.75, abs(ln.z));
  col += mix(lit, vec3(0.75, 0.96, 1.0), 0.32) * KEY * (fres * 0.34 + side * 0.18 + edge * 0.1);
  float toward = 0.55 + 0.45 * dot(normalize(vLP.xy + 1e-4), vec2(0.62, 0.78));
  col += mix(lit, vec3(0.92, 0.99, 1.0), 0.62) * KEY * pipe * 0.34 * toward;
  // 4. the window on the satin skin: a soft low sweep, and a tight glint on the rolled bevels only
  vec3 R = reflect(-V, n);
  float sw = dot(vLP.xy * 0.22 + R.xy * 2.4, vec2(0.78, -0.62));
  float pane = face ? exp(-pow((sw - 0.15) / 0.2, 2.0)) * 0.6 + exp(-pow((sw + 0.62) / 0.08, 2.0)) * 0.4 : 0.0;
  float winSweep = pow(max(dot(n, HW), 0.0), 34.0) * 0.1 + pow(nh, 18.0) * 0.06 + pane * 0.085;
  col += vec3(0.94, 0.98, 1.0) * KEY * winSweep * occl;
  float glint = (pow(max(dot(n, HW), 0.0), 120.0) * 0.4 + pow(nh, 95.0) * 0.26) * edge;
  col += mix(lit, vec3(0.96, 0.99, 1.0), 0.88) * KEY * glint;
  alpha = mix(alpha, 1.0, clamp(fres * 0.7 + glint + winSweep, 0.0, 1.0));
  // the open corner window is a hole (the other is closed by its tab)
  float open = hole * (1.0 - tab);
  if (open > 0.55) discard;
  col = mix(col, vec3(0.04, 0.07, 0.19) + tint * 0.05, open);
  // through the head window: the disk itself, dark oxide with its fine tracks catching the light
  vec2 mc = vLP.xy - PLATTER; float mr = length(mc);
  vec3 media = vec3(0.11, 0.085, 0.072) * (0.74 + 0.4 * vnoise(vec3(mr * 70.0, 0.0, uSeed)) + 0.08 * sin(mr * 170.0));
  vec3 Tm = normalize(mat3(modelMatrix) * vec3(-mc.y, mc.x, 0.0));
  media += vec3(0.7, 0.64, 0.58) * (aniso(Tm, H, 26.0) * 0.5 + aniso(Tm, HW, 60.0) * 0.5);
  media += vec3(0.16, 0.22, 0.36) * (smoothstep(-0.2, 0.9, R.z) * 0.22 + pane * 0.5);
  col = mix(col, media * occl, slot);
  alpha = mix(alpha, 1.0, slot);
  gl_FragColor = vec4(windowLight(overShade(col, vW)), clamp(alpha, 0.0, 1.0) * uAlpha);
}`;

/**
 * The shutter: brushed satin steel, its grain along its length, its window stamped through. Its highlights stretch
 * across the grain (Kajiya-Kay along the brushing), a broad sheen sweeps diagonally across the plate as the eye moves, the
 * mat's blue comes up in it from below, and the stamped lip round the window catches a crisp hairline of light.
 */
const STEEL_FRAGMENT = /* glsl */ `
uniform mat4 modelMatrix;
uniform vec4 uSlot; uniform float uFront; uniform float uBack;
uniform vec3 uLight; uniform sampler2D tSun; uniform vec2 uScreen; uniform float uDawn; uniform float uAlpha;
varying vec3 vN; varying vec3 vLN; varying vec3 vLP; varying vec3 vW; varying vec2 vUv;
${DAWN}
${NOISE}
${LIGHTS}
${OVER}
void main() {
  vec3 ln = normalize(vLN);
  // the window, through both sides of the fold
  bool onFace = abs(ln.z) > 0.6;
  float gap = max(max(uSlot.x - vLP.x, vLP.x - uSlot.z), max(uSlot.y - vLP.y, vLP.y - uSlot.w));
  if (onFace && gap < 0.0) discard;
  // brushed: fine streaks along the shutter (x), a little uneven
  float streak = vnoise(vec3(vLP.x * 1.6, vLP.y * 70.0, vLP.z * 70.0)) * 0.65 + vnoise(vec3(vLP.x * 0.5, vLP.y * 210.0, 3.0)) * 0.35;
  vec3 base = vec3(0.64, 0.66, 0.69) * (0.94 + 0.1 * streak);
  vec3 pn = normalize(ln + vec3(0.0, (streak - 0.5) * 0.1, 0.0) * (onFace ? 1.0 : 0.0));
  float occl = 1.0; float lipLine = 0.0;
  if (onFace) {
    // the stamped lip: dark right at the cut, then a fine bright bevel, then the plate
    occl *= mix(0.45, 1.0, smoothstep(0.0, 0.028, gap));
    lipLine = smoothstep(0.016, 0.026, gap) * (1.0 - smoothstep(0.03, 0.048, gap));
    // where the shutter's lower edge meets the plastic
    occl *= mix(0.78, 1.0, smoothstep(uFront, uFront + 0.16, vLP.y));
  }
  vec3 n = normalize(mat3(modelMatrix) * pn);
  vec3 V = normalize(cameraPosition - vW);
  float ndl = max(dot(n, uLight), 0.0);
  vec3 amb = mix(BOUNCE, vec3(1.0), 0.5 + 0.5 * n.z);
  vec3 col = base * (amb * 0.26 + KEY * ndl * 0.2) * occl;
  // satin steel reflects the room, blurred: the white sky above, the mat's blue below
  vec3 R = reflect(-V, n);
  float sky = smoothstep(-0.4, 0.95, R.z);
  vec3 env = mix(vec3(0.17, 0.33, 0.74), vec3(0.93, 0.95, 0.99), sky);
  col += env * base * 0.44 * (0.9 + 0.2 * streak) * occl;
  // the window's light smeared by the grain into a broad sheen that sweeps diagonally across the plate with the eye
  float sweep = dot(vLP.xy * 0.3 + R.xy * 2.2, vec2(0.78, -0.62));
  float sheen = exp(-pow((sweep - 0.2) / 0.26, 2.0)) + 0.35 * exp(-pow((sweep + 0.75) / 0.18, 2.0));
  col += KEY * base * sheen * 0.34 * (0.8 + 0.4 * streak) * occl;
  col *= 0.92 + 0.08 * smoothstep(-1.0, 1.0, sweep);
  // highlights stretched across the brushing (Kajiya-Kay along the grain)
  vec3 T = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
  vec3 H = normalize(uLight + V); vec3 HW = normalize(WIN + V);
  float th = dot(T, H); float tw = dot(T, HW);
  float a1 = pow(sqrt(max(1.0 - th * th, 0.0)), 70.0); float a2 = pow(sqrt(max(1.0 - tw * tw, 0.0)), 160.0);
  col += KEY * (a1 * 0.14 + a2 * 0.2) * (0.6 + 0.8 * streak) * occl;
  // the lip's hairline, brightest where it faces the window
  col += KEY * lipLine * (0.06 + 0.22 * pow(max(dot(n, HW), 0.0), 3.0));
  gl_FragColor = vec4(windowLight(overShade(col, vW)), uAlpha);
}`;

/** The label: uncoated paper, matte, its corners rounded; its cut edge catching the window along its top and right. */
const LABEL_FRAGMENT = /* glsl */ `
uniform mat4 modelMatrix;
uniform sampler2D tMap; uniform vec2 uSize; uniform float uR;
uniform vec3 uLight; uniform sampler2D tSun; uniform vec2 uScreen; uniform float uDawn; uniform float uAlpha;
varying vec3 vN; varying vec3 vLN; varying vec3 vLP; varying vec3 vW; varying vec2 vUv;
${DAWN}
${NOISE}
${LIGHTS}
${OVER}
void main() {
  vec2 p = (vUv - 0.5) * uSize; vec2 q = abs(p) - uSize * 0.5 + uR;
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uR;
  if (sd > 0.0) discard;
  vec3 base = texture2D(tMap, vUv).rgb;
  vec3 n = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  // (a label tipped up to the eye faces away from the window; paper held up to be read catches light from the reader's
  // side too, so it never goes duller than the ones lying flat)
  float ndl = max(max(dot(n, uLight), 0.0), 0.85 * max(dot(n, V), 0.0));
  vec3 amb = mix(BOUNCE, vec3(1.0), 0.5 + 0.5 * n.z);
  vec3 col = base * (amb * 0.55 + KEY * ndl * 0.5);
  // paper's own tooth: the faintest sheen, broken up
  vec3 H = normalize(uLight + V);
  col += KEY * pow(max(dot(n, H), 0.0), 8.0) * 0.03 * (0.6 + 0.4 * vnoise(vec3(vLP.xy * 80.0, 1.0)));
  // the window's warmth falls across it from the upper right
  vec2 toLight = vec2(0.62, 0.78);
  col *= 1.0 + vec3(0.035, 0.02, 0.0) * smoothstep(-0.8, 1.0, dot(p / (uSize * 0.5), toLight));
  // its cut edge: a bright hairline along the top and right where it catches the window, a darker one bottom and left
  float rimE = 1.0 - smoothstep(0.0, 0.03, -sd);
  float facing = dot(normalize(p + 1e-4), toLight);
  col = mix(col, col * mix(0.8, 1.1, smoothstep(-0.3, 0.3, facing)), rimE);
  gl_FragColor = vec4(windowLight(overShade(col, vW)), uAlpha);
}`;

/**
 * The band: matte obsidian charcoal card, its top printed (tPrint) in satin white, its sides and underside plain. The
 * card takes a low satin sheen and its bent corners a fine catch of the light; the white ink is a touch shinier than the
 * card it is printed on.
 */
const BAND_FRAGMENT = /* glsl */ `
uniform mat4 modelMatrix;
uniform sampler2D tPrint; uniform vec3 uBox; uniform vec3 uCard;
uniform vec3 uLight; uniform sampler2D tSun; uniform vec2 uScreen; uniform float uDawn; uniform float uAlpha;
varying vec3 vN; varying vec3 vLN; varying vec3 vLP; varying vec3 vW; varying vec2 vUv;
${DAWN}
${NOISE}
${LIGHTS}
${OVER}
void main() {
  vec3 ln = normalize(vLN);
  vec3 base = uCard * (1.0 + (vnoise(vec3(vLP.xy * 18.0, 2.0)) - 0.5) * 0.08);
  // (uBox: the outside's half width, its height, the card's width across the disks)
  if (ln.z > 0.6 && vLP.z > uBox.y - 0.03) base = texture2D(tPrint, vec2(vLP.x / (2.0 * uBox.x) + 0.5, vLP.y / uBox.z + 0.5)).rgb;
  float ink = smoothstep(0.3, 0.7, dot(base, vec3(0.33)));
  // the inside of the card and its cut edges a touch darker (no light gets in there)
  float inside = step(abs(vLP.x), uBox.x - 0.04) * step(0.04, vLP.z) * step(vLP.z, uBox.y - 0.04);
  float cutEdge = 1.0 - smoothstep(0.6, 0.95, abs(ln.y));
  vec3 n = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float ndl = max(max(dot(n, uLight), 0.0), 0.5 * max(dot(n, V), 0.0));
  vec3 amb = mix(BOUNCE, vec3(1.0), 0.5 + 0.5 * n.z);
  vec3 col = base * (amb * 0.58 + KEY * ndl * 0.5);
  vec3 H = normalize(uLight + V); float nh = max(dot(n, H), 0.0);
  // satin: a low broad sheen on the card, a little sharper on the ink
  col += KEY * pow(nh, 10.0) * mix(0.05, 0.12, ink) * (0.7 + 0.3 * vnoise(vec3(vLP.xy * 70.0, 1.0)));
  col += KEY * pow(max(dot(n, normalize(WIN + V)), 0.0), 24.0) * mix(0.05, 0.14, ink);
  // the bent corners and cut edges catch the light along a fine line
  vec3 a = abs(ln); float bend = smoothstep(0.08, 0.35, 1.0 - max(a.x, max(a.y, a.z)));
  col += vec3(0.75, 0.78, 0.85) * pow(1.0 - abs(dot(n, V)), 3.0) * 0.16 * (0.4 + bend);
  col *= mix(1.0, 0.85, (1.0 - cutEdge) * 0.5) * mix(1.0, 0.65, inside);
  gl_FragColor = vec4(windowLight(overShade(col, vW)), uAlpha);
}`;

const SHADOW_VERTEX = /* glsl */ `
varying vec2 vL;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vL = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }`;
/**
 * Every disk's shadow in one (and the band's): each footprint swept from its lowest point to its highest along the light,
 * soft with height (the bag's, lib/mat/zomatoBag.ts), and where two fall on one another, the darker of the two (never
 * both: light blocked once is blocked). A see-through disk lets most of the light through, coloured: its shadow is
 * light and in its own hue, with a darker round core where the magnetic disk inside stops the light (uClear 1); the band
 * is card (uClear 0). And the light a lifted disk gathers lands inside its shadow: a soft glow in the clear corners
 * farthest from the window and a few soft threads across the clear part (no bright edge: that drew an outlined box on
 * the mat). They are fixed to the disk, so they move only when it does.
 */
const SHADOW_FRAGMENT = /* glsl */ `
uniform vec4 uA[${N_MAX}]; uniform vec4 uB[${N_MAX}]; uniform float uReach[${N_MAX}];
uniform vec3 uTint[${N_MAX}]; uniform float uCut[${N_MAX}]; uniform float uClear[${N_MAX}];
uniform vec2 uDir; uniform float uDawn; uniform vec2 uScreen; uniform float uAlpha;
varying vec2 vL;
${DAWN}
float roundBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, -s * p.x + c * p.y); }
/** a footprint: its rounded box with the top right corner cut off (a disk's), or not (cut 0: the band's) */
float disk(vec2 p, float a, vec2 b, float cut) {
  vec2 q = rot(p, a);
  float box = roundBox(q, b, 0.006);
  return cut > 0.0 ? max(box, dot(q, vec2(0.7071)) - (b.x + b.y - cut) * 0.7071) : box;
}
void main() {
  const vec3 NAVY = vec3(0.008, 0.039, 0.173);
  float dark = 0.0; vec3 shade = NAVY;
  float bright = 0.0; vec3 brightCol = vec3(0.0);
  for (int i = 0; i < ${N_MAX}; i++) {
    vec4 A = uA[i]; vec4 B = uB[i];
    if (A.w < 0.002) continue;
    vec2 mid = A.xy + uDir * (B.z + B.w) * 0.5;
    vec2 off = vL - mid;
    if (dot(off, off) > uReach[i]) continue;
    float clear = uClear[i];
    float sweep = 0.0;
    for (int j = 0; j < 11; j++) {
      float t = float(j) / 10.0;
      float h = mix(B.z, B.w, t);
      float blur = 0.012 + h * 0.22;
      sweep = max(sweep, (1.0 - smoothstep(-blur, blur, disk(vL - uDir * h - A.xy, A.z, B.xy, uCut[i]))) * mix(1.0, 0.78, t));
    }
    float lift = clamp(B.z / 0.03, 0.0, 1.0);
    float halo = 1.0 - smoothstep(-0.008, 0.042 + B.w * 0.55, disk(vL - uDir * (0.012 + B.w * 1.15) - A.xy, A.z, B.xy, uCut[i]));
    float d0 = disk(vL - A.xy, A.z, B.xy, uCut[i]);
    float contact = (1.0 - smoothstep(0.0, 0.012 + B.w * 0.1, d0)) * smoothstep(-0.008, 0.002, d0) * (1.0 - lift);
    float d = 1.0 - (1.0 - sweep * 0.72) * (1.0 - halo * mix(0.42, 0.2, lift) * mix(1.0, 0.8, clear)) * (1.0 - contact * 0.55);
    d *= A.w * clamp(1.0 - B.z * 0.95, 0.5, 1.0);
    if (clear > 0.0) {
      // the magnetic disk inside stops the light: a darker round core (the platter's circle, foreshortened as the
      // footprint is); the plastic round it lets the light through
      float hm = mix(B.z, B.w, 0.5);
      vec2 pc = rot(vL - uDir * hm - A.xy, A.z);
      float squash = B.y / ${(DISK.H / 2 * CM).toFixed(5)};
      vec2 e = vec2(pc.x, (pc.y + ${(-PLATTER.y * CM).toFixed(5)} * squash) / max(squash, 0.2));
      float blurC = 0.008 + hm * 0.24;
      float core = 1.0 - smoothstep(-blurC, blurC, length(e) - ${(PLATTER.r * CM).toFixed(5)});
      d *= mix(0.82, 1.0, core * lift);
      // the light it gathers, inside its shadow
      if (lift > 0.0) {
        float dm = disk(vL - uDir * hm - A.xy, A.z, B.xy, uCut[i]);
        vec2 awayFrom = normalize(rot(uDir, A.z));
        // only along the edges farthest from the window, strongest at the corner between them, never an outline
        float farSide = smoothstep(0.25, 0.98, dot(normalize(pc + 1e-5), awayFrom));
        float soft = 1.0 - smoothstep(-0.024 - hm * 0.26, 0.008 + hm * 0.14, dm);
        float c = soft * (1.0 - core) * farSide * 0.14 * lift * A.w * (1.0 - 0.4 * smoothstep(0.12, 0.4, hm));
        if (c > bright) { bright = c; brightCol = mix(uTint[i] * 1.5 + 0.12, vec3(0.86, 1.0, 1.0), 0.42); }
      }
    }
    vec3 thisShade = mix(NAVY, uTint[i] * 0.4 + NAVY * 0.5, mix(0.55, 0.62, lift) * clear);
    float wMix = smoothstep(dark - 0.04, dark + 0.04, d);
    shade = mix(shade, thisShade, wMix);
    dark = max(dark, d);
  }
  float a = dark * (1.0 - bright) + bright;
  if (a * uAlpha < 0.003) discard;
  vec3 rgb = (shade * dark * (1.0 - bright) + brightCol * bright) / max(a, 1e-4);
  gl_FragColor = vec4(rgb * dawnLight(), a * uAlpha);
}`;

/**
 * The print on the mat behind the disks (./githubStageArt.ts): white drafting ink, as the mat's own grid is printed, in
 * the window's light and leaf shade like the mat under it. Three inks in one picture: red the ink itself, green the fine
 * construction lines, blue the rule under the address that comes up under the pointer. It is drawn in from the left as
 * the disks are dealt (uReveal, a bright wet edge leading), and a step of the disks sends one soft catch of the light
 * across it (uSheen: where, how strong). Nothing at rest: at uReveal 0 there is no pixel of it.
 */
const INK_FRAGMENT = /* glsl */ `
uniform sampler2D tMap; uniform float uReveal; uniform vec2 uSheen; uniform float uHot;
uniform sampler2D tSun; uniform vec2 uScreen; uniform float uDawn; uniform float uAlpha;
varying vec2 vUv;
${DAWN}
${LIGHTS}
void main() {
  vec3 t = texture2D(tMap, vUv).rgb;
  float edge = uReveal * 1.2 - 0.08;
  float shown = 1.0 - smoothstep(edge - 0.05, edge, vUv.x);
  float ink = clamp(t.r + t.g * 0.62 + t.b * uHot, 0.0, 1.0) * shown;
  float a = ink * 0.95 * uAlpha;
  if (a < 0.004) discard;
  float wet = smoothstep(edge - 0.16, edge - 0.03, vUv.x) * (1.0 - smoothstep(0.96, 1.0, uReveal));
  float band = exp(-pow((vUv.x - uSheen.x) / 0.085, 2.0)) * uSheen.y;
  vec3 col = vec3(0.9, 0.935, 0.985) * (0.94 + 0.2 * band + 0.16 * wet) + vec3(0.05, 0.06, 0.04) * uHot * t.r;
  gl_FragColor = vec4(min(windowLight(col), vec3(1.0)), a);
}`;
/**
 * A slip's shadow on what lies under it: its own footprint a little down and to the left, soft with its height (uH, cm), navy. Lying in the pile it is only a fine dark edge under the slip's lower left; in the air it leaves it.
 */
const SLIP_SHADOW_FRAGMENT = /* glsl */ `
uniform vec2 uHalf; uniform float uH; uniform float uDawn; uniform vec2 uScreen; uniform float uAlpha; uniform float uShow;
varying vec2 vUv; varying vec3 vLP;
${DAWN}
void main() {
  vec2 q = abs(vLP.xy) - uHalf + 0.1;
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.1;
  float blur = 0.07 + uH * 0.2;
  float a = (1.0 - smoothstep(-blur, blur, sd)) * mix(0.5, 0.3, clamp(uH / 3.0, 0.0, 1.0)) * uAlpha * uShow;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vec3(0.008, 0.039, 0.173) * dawnLight(), a);
}`;

const LIGHT = new Vector3(0.35, 0.45, 0.9).normalize();
const SHADOW_DIR = new Vector2(-0.55, -0.7);
const hex = (s: string) => { const n = parseInt(s.slice(1), 16); return new Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/* ---------- shapes (centimetres) ---------- */

/** The shell: its outline pushed up 3.3 mm, every edge rolled. */
function shellGeometry(): BufferGeometry {
  const pts = outline(); const sh = new Shape();
  pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  sh.closePath();
  const bev = 0.045;
  const g = new ExtrudeGeometry(sh, { depth: DISK.T - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.9, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, bev);
  g.computeVertexNormals();
  return g;
}

/**
 * The shutter, seen end on (y along the disk, z up through it): a thin plate on the face, folded round the top edge and
 * down the back, pushed out along x across its width.
 */
function shutterGeometry(): BufferGeometry {
  const { H, T } = DISK; const { w, drop } = DISK.shutter;
  const s = 0.022; const y0 = H / 2 - drop; const yc = H / 2 - T / 2 - 0.005; const R = T / 2;
  const sh = new Shape();
  sh.moveTo(y0, T); sh.lineTo(y0, T + s); sh.lineTo(yc, T + s);
  sh.absarc(yc, T / 2, R + s, Math.PI / 2, -Math.PI / 2, true);
  sh.lineTo(H / 2 - 1.6, -s); sh.lineTo(H / 2 - 1.6, 0); sh.lineTo(yc, 0);
  sh.absarc(yc, T / 2, R, -Math.PI / 2, Math.PI / 2, false);
  sh.closePath();
  const g = new ExtrudeGeometry(sh, { depth: w, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 10 });
  // (the shape's x is the disk's y, its y the disk's z, and it was pushed out along z: that is the disk's x)
  g.applyMatrix4(new Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  g.translate(DISK.shutter.x0, 0, 0);
  g.computeVertexNormals();
  return g;
}

/** how tall the stack stands inside the band (cm): ten disks, each lying on the one below */
const STACK_GAP = 0.012;
const stackHeight = (n: number) => n * (DISK.T + STACK_GAP);

/**
 * The band, seen end on (x across the disks, z up): a loop of card round the stack, its four corners bent, pushed out
 * along y across its width. Its middle is at x = 0, y = 0; it stands on the mat at z = 0.
 */
function bandGeometry(inH: number): BufferGeometry {
  const { inX, w, t, r } = BAND;
  const ox = inX + t; const oz = inH + 2 * t; const ri = Math.max(0.04, r - t);
  const box = (x0: number, z0: number, x1: number, z1: number, rr: number, ccw: boolean) => {
    const p = new Shape();
    const pts: Array<[number, number, number, number]> = [[x1 - rr, z0 + rr, -Math.PI / 2, 0], [x1 - rr, z1 - rr, 0, Math.PI / 2], [x0 + rr, z1 - rr, Math.PI / 2, Math.PI], [x0 + rr, z0 + rr, Math.PI, Math.PI * 1.5]];
    const seq = ccw ? pts : [...pts].reverse();
    seq.forEach(([cx, cz, a0, a1], i) => {
      const s0 = ccw ? a0 : a1; const s1 = ccw ? a1 : a0;
      if (i === 0) p.moveTo(cx + Math.cos(s0) * rr, cz + Math.sin(s0) * rr);
      p.absarc(cx, cz, rr, s0, s1, !ccw);
    });
    p.closePath();
    return p;
  };
  const outer = box(-ox, 0, ox, oz, r, true);
  outer.holes.push(box(-inX, t, inX, t + inH, ri, false));
  const bev = 0.012;
  const g = new ExtrudeGeometry(outer, { depth: w - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 2, curveSegments: 8 });
  // (the shape's y is up, z; it was pushed out along its z, which turns to -y; then centred)
  g.rotateX(Math.PI / 2);
  g.translate(0, (w - bev * 2) / 2, 0);
  g.computeVertexNormals();
  return g;
}

/* ---------- poses ---------- */

/**
 * Where a disk is: its middle (cm, from the place it is measured from), its height, its turn on the mat, its tip toward
 * the eye and its roll about its own long axis; `o` is how late it is drawn among the disks (the plastic is seen through,
 * so what lies on top is drawn after what it lies on).
 */
interface Pose { x: number; y: number; z: number; turn: number; tilt: number; bank: number; o: number }
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpPose = (a: Pose, b: Pose, k: number): Pose => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), turn: mix(a.turn, b.turn, k), tilt: mix(a.tilt, b.tilt, k), bank: mix(a.bank, b.bank, k), o: mix(a.o, b.o, k) });
const TAU = Math.PI * 2;
/** an angle brought to within half a turn of another (so a blend between the two turns the short way) */
const nearest = (a: number, to: number) => a - TAU * Math.round((a - to) / TAU);
/** an angle brought to within half a turn of upright */
const upright = (a: number) => a - TAU * Math.round(a / TAU);

/** The held disk (cm, from the row's middle): lifted in front of the fan and tipped toward the eye. */
export const HELD = { x: 0, y: -0.6, z: 6.4, tilt: 0.5, turn: -0.03 } as const;
/**
 * The fan (cm, from the row's middle): the other disks laid down like a hand of cards round a point (x, y), `r` from it
 * to their middles, from `half` radians right of straight up to `half` left of it. Each is rolled a little (`bank`) so
 * its left edge lies on the right of the one to its left, and stands `z` off the mat at its middle; the one at the left
 * end lies flat. `tuck`: how far the held disk is drawn in under its neighbour at that end.
 */
export const FAN = { x: 0, y: -3.2, r: 13.6, half: 1.02, bank: 0.105, z: 0.5, tuck: 6.2 } as const;
/** A place in the fan: `u` from 1 (its right end, the top of the hand) to n - 1 (its left end, the bottom). */
function fanPose(u: number, n: number): Pose {
  const last = n - 1;
  const a = FAN.half * (1 - (2 * (u - 1)) / Math.max(1, last - 1));
  const on = clamp01(last - u);
  return { x: FAN.x + FAN.r * Math.sin(a), y: FAN.y + FAN.r * Math.cos(a), z: FAN.z * on, turn: -a, tilt: 0, bank: FAN.bank * on, o: last - u };
}
/**
 * A disk's place with one held up: `u` is 0 held, 1 to n - 1 along the fan, and between those on its way. From the
 * fan's right end (the top of the hand) it is lifted straight off; at the left end (the bottom) it is drawn out low
 * from under its neighbour and lifted as it clears, and set down the same way backwards.
 */
function focusPose(u: number, n: number, jitter: number): Pose {
  const last = n - 1;
  if (u >= 1 && u <= last) { const p = fanPose(u, n); p.turn += jitter * 0.35; return p; }
  const top = n + 2;
  if (u < 1) {
    const w = 1 - u;
    const from = fanPose(1, n); from.turn += jitter * 0.35;
    const up = Math.sin((Math.PI / 2) * w); const over = flow(w);
    return {
      x: mix(from.x, HELD.x, over), y: mix(from.y, HELD.y, over), z: mix(from.z, HELD.z, up),
      turn: mix(from.turn, HELD.turn, over), tilt: HELD.tilt * up ** 1.4, bank: from.bank * (1 - over), o: mix(from.o + 0.5, top, clamp01(w * 5)),
    };
  }
  const w = u - last;
  const from = fanPose(last, n); from.turn += jitter * 0.35;
  // out along the fan's own arc, past its end
  const out = { x: -Math.cos(FAN.half), y: -Math.sin(FAN.half) };
  const drawn = FAN.tuck * glide(between(w, 0, 0.42));
  const lift = between(w, 0.2, 1);
  const up = Math.sin((Math.PI / 2) * lift); const over = flow(between(w, 0.12, 1));
  const px = from.x + out.x * drawn; const py = from.y + out.y * drawn;
  return {
    x: mix(px, HELD.x, over), y: mix(py, HELD.y, over), z: HELD.z * up,
    turn: mix(from.turn, HELD.turn, over), tilt: HELD.tilt * up ** 1.4, bank: 0, o: mix(-1, top, clamp01((w - 0.3) * 5)),
  };
}

/**
 * All of them: a ring on the mat (cm, from the row's middle), each disk `r` from its middle, its label outward, turned
 * `twist` like a pinwheel and rolled `bank` so it lies on its neighbour all the way round, the leaves of an iris.
 * `k` is the disk's place round the ring from the nearest point (the ring turns as the row's place does). Under the
 * pointer (`lifted`, 0 to 1) it is drawn outward, lifted, turned upright and tipped toward the eye. The ring lies a
 * little nearer the eye than the fan does and a little to the left, so its far side stays clear of the GitHub print
 * behind the disks and a disk lifted out of its right side never covers the numbers.
 */
export const ROSE = { x: -2.4, y: -1.1, r: 10.4, twist: 0.26, bank: 0.115, z: 0.52 } as const;
function rosePose(k: number, n: number, lifted: number): Pose {
  const g = Math.PI + (k * TAU) / n;
  const turn = -(k * TAU) / n + ROSE.twist;
  const r = ROSE.r + 2.2 * lifted;
  return {
    x: ROSE.x + r * Math.sin(g), y: ROSE.y + r * Math.cos(g), z: ROSE.z + 4.2 * lifted,
    turn: turn - upright(turn) * lifted, tilt: 0.36 * lifted, bank: ROSE.bank * (1 - lifted),
    o: (((Math.round(k) % n) + n) % n) + lifted * (n + 2),
  };
}
/* ---------- the pile of merged pull requests ---------- */

/** how many slips lie in the pile (one a merged pull request) */
const SLIPS = Math.min(8, PUBLIC_MERGED_PRS.length);
/** where a slip is: its middle (cm, from the row's middle), its height off the mat, its turn, and how late it is drawn */
interface SlipPose { x: number; y: number; z: number; turn: number; tip: number; o: number }
/**
 * A place in the pile, 0 its top to SLIPS - 1 its bottom: each slip a little crooked on the one above (turned one way,
 * then the other) and a few millimetres nearer the eye, so the edge of every one of them shows past the top one.
 */
function pileSlot(k: number): SlipPose {
  const { pile } = STAGE;
  const side = k % 2 ? 1 : -1;
  const turn = k === 0 ? pile.turn : pile.turn + side * (0.008 + 0.005 * ((k * 5) % 3));
  return { x: pile.x + (k === 0 ? 0 : side * 0.1 + 0.07 * k), y: pile.y - 0.15 * k, z: 0.04 * (SLIPS - 1 - k), turn, tip: 0, o: SLIPS - 1 - k };
}
/**
 * A slip's place for `v`, 0 the top of the pile to SLIPS - 1 its bottom, and between SLIPS - 1 and SLIPS on its way
 * from one to the other: lifted off the top, carried a little way toward the eye and down, then slid in under the
 * pile (and the other way about: drawn out low from under it, lifted and laid on top).
 */
function pilePose(v: number): SlipPose {
  const last = SLIPS - 1;
  if (v <= last) {
    const k = Math.floor(v); const part = v - k;
    const a = pileSlot(k); if (part < 1e-4) return a;
    const b = pileSlot(Math.min(last, k + 1));
    return { x: mix(a.x, b.x, part), y: mix(a.y, b.y, part), z: mix(a.z, b.z, part), turn: mix(a.turn, b.turn, part), tip: 0, o: mix(a.o, b.o, part) };
  }
  // (w: 0 at the bottom of the pile, 1 on top of it)
  const w = v - last;
  const under = pileSlot(last); const top = pileSlot(0);
  const out = glide(between(w, 0, 0.42));
  const back = flow(between(w, 0.36, 1));
  const px = under.x + 0.5 * out; const py = under.y - 3.9 * out;
  const lift = Math.sin(Math.PI * between(w, 0.24, 1));
  return {
    x: mix(px, top.x, back), y: mix(py, top.y, back), z: mix(under.z, top.z, between(w, 0.3, 1)) + 1.5 * lift,
    turn: mix(under.turn, top.turn, back) + 0.05 * lift, tip: 0.1 * lift, o: w < 0.3 ? -1 : SLIPS + 1,
  };
}

/**
 * where the band lies while one disk is held up: set down well behind the fan, out of the close-up in any window (at
 * 24.5 cm its edge showed along the top of a 4:3 one), cm from the row's middle, and its turn
 */
const BAND_OUT = { x: 7.5, y: 46, turn: 0.22 } as const;

/* ---------- the layer ---------- */

export interface FloppyLayer extends MatLayer {
  readonly ready: Promise<void>;
  /** The camera is coming down to the stack: deal the disks out into the fan, `index` held (random if not given). */
  arrive(index?: number): void;
  /** The camera is leaving: the disks go back onto the stack. */
  leave(): void;
  /** Step round (+1 next, -1 back): the fan travels one place, or the ring turns one. */
  step(by: number): void;
  /** Hold this disk up (from the ring: back to the fan with it held). */
  select(index: number): void;
  /** One held up in front of the fan (false), or all of them in the ring (true). */
  spread(on: boolean): void;
  /** Whether the ring is the view. */
  readonly spreadMode: boolean;
  /** The pointer is over this disk (null: none): in the fan it is drawn a little way out, in the ring lifted and opened. */
  hoverDisk(index: number | null): void;
  /** the disk held up now */
  readonly current: number;
  /** every disk down and still: what can be clicked */
  readonly open: boolean;
  /** Which disk is under a screen point, once the disks are down (null: none). */
  pickAt(clientX: number, clientY: number): number | null;
  /**
   * Where the pointer is over the window (-1 to 1 across, -1 to 1 up; 0, 0 when it leaves): the held disk leans toward it
   * a few degrees and the eye moves a little to that side, both damped, once the disks are down.
   */
  lean(x: number, y: number): void;
  /** The pointer is over the stack (the top disk slides out a little) or not. */
  hover(on: boolean): void;
  /** Whether the stack is drawn at all: the home asks for it only while the wide view or its own close-up is the view. */
  present(on: boolean): void;
  /**
   * Whether a screen point is on the GitHub print's link behind the disks (the mark, or his address), once the disks
   * are down. It opens `profileUrl`.
   */
  linkAt(clientX: number, clientY: number): boolean;
  /** The pointer is on that link (its rule comes up under the address) or not. */
  hoverLink(on: boolean): void;
  /** where the print's link goes: his profile on GitHub */
  readonly profileUrl: string;
  /** how far the GitHub print behind the disks is drawn in, 0 (nothing of it: at rest) to 1 */
  readonly stageShown: number;
  /**
   * For captures: hold the open at a moment (seconds, 0 to FLOPPY_END), the row's place (a fraction: in the middle of a
   * step) and the ring (0 the fan, 1 the ring). It stays held until the next act.
   */
  pose(t: number, place?: number, ring?: number): void;
  /** Every label drawn and on the graphics card (the open waits for nothing). */
  warm(): Promise<void>;
}

export function createFloppyLayer(opts: {
  x: number; y: number; /** radians, counter-clockwise */ turn: number;
  repos: FloppyRepo[]; canvas: HTMLCanvasElement; reduced: boolean;
  /** the stack's click target's picture: the stack sinks away with the mat's other things when another close-up comes down */
  target?: HTMLCanvasElement;
  /** build once this has happened (the home: the room's light has begun to come up) */
  after?: Promise<unknown>;
  /** told whenever the disk held up changes */
  onHeld?: (index: number) => void;
}): FloppyLayer {
  // (one caster slot is the band's)
  const N = Math.min(N_MAX - 1, opts.repos.length);
  const repos = opts.repos.slice(0, N);
  let ctx: MatLayerContext | null = null;
  let lastCamera: PerspectiveCamera | null = null;
  const disposables: Array<{ dispose(): void }> = [];
  const own = <T extends { dispose(): void }>(t: T): T => { disposables.push(t); return t; };
  const root = new Group();
  const alpha = { value: 1 };
  let built = false; let wanted = true;
  let shadowMesh: Mesh | null = null;
  const ray = new Raycaster();
  let resolve: () => void = () => undefined;
  const ready = new Promise<void>((r) => { resolve = r; });

  // the engine's own fade for the click target (another close-up sinks the stack with everything else on the mat)
  let targetMesh: Mesh | null = null;
  const findTarget = () => {
    if (!ctx || !opts.target) return;
    targetMesh = null;
    ctx.scene.traverse((o) => {
      const m = (o as Mesh).material as ShaderMaterial | undefined;
      if (m?.uniforms?.tMap?.value?.image === opts.target && m.uniforms.uAlpha && m.uniforms.uSize) targetMesh = o as Mesh;
    });
  };
  const showing = () => {
    const on = built && wanted && alpha.value > 0.003;
    root.visible = on;
    if (shadowMesh) shadowMesh.visible = on;
  };

  /* where things go */
  const cosT = Math.cos(opts.turn); const sinT = Math.sin(opts.turn);
  /** the row's middle, from the stack's (cm): a little left of it and toward the eye, so it opens across the clear mat */
  const ROW_AT = { x: -6, y: -3 };
  const rnd = seeded(7331);
  const restPoses: Pose[] = []; const jitters: number[] = [];
  for (let i = 0; i < N; i++) {
    // i = 0 is the top. A squared stack held by the band: each disk a little crooked on the one below (turned a few
    // degrees one way, then the other) and nudged along the band's open way, so the colours show at its top and foot
    const k = N - 1 - i;
    const turnLocal = (k % 2 ? 1 : -1) * (0.022 + rnd() * 0.03);
    const nx = (rnd() - 0.5) * 0.14; const ny = Math.sin(k * 1.9 + 0.4) * 0.5 + (rnd() - 0.5) * 0.18;
    // (from the stack's own frame to the row's: the stack's turn, then the row's place)
    restPoses.push({ x: nx * cosT - ny * sinT - ROW_AT.x, y: nx * sinT + ny * cosT - ROW_AT.y, z: BAND.t + k * (DISK.T + STACK_GAP), turn: opts.turn + turnLocal, tilt: 0, bank: 0, o: 0 });
    jitters.push((rnd() - 0.5) * 0.07);
  }
  const rowOrigin = new Vector2(opts.x + ROW_AT.x * CM, opts.y + ROW_AT.y * CM);

  /* the clocks: the open (0 at rest, FLOPPY_END dealt), the row's place, the ring (0 the fan, 1 the ring), the hover */
  let clock = 0; let goal = 0;
  let place = 0; let placeFrom = 0; let placeTo = 0; let placeT = 1; let placeDur = 0.6;
  let spreadOn = false; let spreadK = 0;
  let hoverOn = false; let hoverK = 0;
  let hoveredIdx: number | null = null;
  const hoverLift: number[] = new Array(N).fill(0);
  let camSway = 0;
  /** held by pose(), for a capture: the clocks stand still until the next act */
  let frozen = false;
  /** each shutter, 0 closed to 1 slid open, and each hub's own turn on top of the row's (radians; toward its goal) */
  const shut: number[] = new Array(N).fill(0);
  const spinNow: number[] = new Array(N).fill(0); const spinGoal: number[] = new Array(N).fill(0);
  const shutWas: number[] = new Array(N).fill(0);
  /** the held disk's lean toward the pointer: where the pointer is, and how far the disk has followed (damped) */
  const leanGoal = new Vector2(); const leanNow = new Vector2(); const leanTo = new Vector2();
  /** the eye's own small move toward the pointer (slower than the lean) */
  const eyeNow = new Vector2();
  const current = () => ((Math.round(placeTo) % N) + N) % N;
  const isOpen = () => clock === FLOPPY_END && goal === FLOPPY_END;

  type Disk = { g: Group; body: Group; shell: Mesh; shutter: Mesh; paper: Mesh; label: ShaderMaterial; shellMat: ShaderMaterial; steel: ShaderMaterial; pose: Pose };
  /** the band: its group (at the stack's middle, turned with it) and where it is along its way off (cm, stack frame) */
  const band = new Group();
  const BAND_IN = stackHeight(N) + 0.01;
  const casterTint: Vector3[] = Array.from({ length: N_MAX }, () => new Vector3());
  const casterCut: number[] = new Array(N_MAX).fill(0);
  const casterClear: number[] = new Array(N_MAX).fill(0);
  const disks: Disk[] = [];
  const casterA: Vector4[] = Array.from({ length: N_MAX }, () => new Vector4());
  const casterB: Vector4[] = Array.from({ length: N_MAX }, () => new Vector4());
  const reach: number[] = new Array(N_MAX).fill(0);
  /** the two highest lifted disks, for their shade on what lies under them (OVER), and who they are */
  const overA = [new Vector4(), new Vector4()]; const overB = [new Vector4(), new Vector4()]; const overTint = [new Vector3(), new Vector3()];
  const overWho = [-1, -1];
  const drawKey: number[] = new Array(N).fill(0);
  const drawOrder: number[] = Array.from({ length: N }, (_, i) => i);

  /* GitHub behind the disks: the print on the mat and the pile of merged pull requests (./githubStageArt.ts) */
  type Slip = { g: Group; paper: Mesh; shade: Mesh; show: { value: number }; alpha: { value: number }; h: { value: number }; made: boolean };
  const stage = new Group();
  const slips: Slip[] = [];
  let inkMesh: Mesh | null = null;
  const inkReveal = { value: 0 }; const inkSheen = { value: new Vector2(0, 0) }; const inkHot = { value: 0 };
  let inkMade = false;
  let stageLinks: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
  let hotGoal = 0;
  const slipKey: number[] = new Array(SLIPS).fill(0);
  const slipOrder: number[] = Array.from({ length: SLIPS }, (_, i) => i);

  /* the labels, drawn one at a time while the page is still, each sent to the graphics card as it is made */
  const labelTex: Array<Texture | null> = new Array(N).fill(null);
  const pictures = new Map<string, Promise<HTMLImageElement | null>>();
  const pictureFor = (repo: FloppyRepo) => {
    if (!repo.picture) return Promise.resolve(null);
    let p = pictures.get(repo.picture);
    if (!p) { p = loadPicture(repo.picture).catch(() => null); pictures.set(repo.picture, p); }
    return p;
  };
  const texture = (canvas: HTMLCanvasElement) => {
    const t = own(new CanvasTexture(canvas));
    t.colorSpace = NoColorSpace; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = ctx?.maxAnisotropy ?? 4; t.generateMipmaps = true;
    return t;
  };
  const makeLabel = async (i: number) => {
    if (labelTex[i] || !ctx) return;
    const c = ctx;
    const picture = await pictureFor(repos[i]);
    if (ctx !== c || labelTex[i] || !disks[i]) return;
    const t = texture(drawLabel(repos[i], picture, 101 + i * 37, GITHUB_PATH));
    labelTex[i] = t;
    disks[i].label.uniforms.tMap.value = t;
    c.renderer.initTexture(t);
    c.invalidate();
  };
  /** The print and the slips, drawn and sent to the graphics card (once), and their shaders made ready unseen. */
  const makeStage = async () => {
    if (!ctx || !inkMesh) return;
    const c = ctx;
    if (!inkMade) {
      inkMade = true;
      const ink = drawStageInk();
      stageLinks = ink.links;
      const t = texture(ink.canvas);
      (inkMesh.material as ShaderMaterial).uniforms.tMap.value = t;
      c.renderer.initTexture(t);
    }
    for (let j = 0; j < slips.length; j++) {
      if (slips[j].made) continue;
      slips[j].made = true;
      const t = texture(drawSlip(PUBLIC_MERGED_PRS[j], 733 + j * 61));
      (slips[j].paper.material as ShaderMaterial).uniforms.tMap.value = t;
      c.renderer.initTexture(t);
      // (one slip a turn of the page's own loop, so the mat never waits on them)
      await new Promise<void>((done) => setTimeout(done, 0));
      if (ctx !== c) return;
    }
    // (their two shaders, compiled while nothing of them shows: every part is asked for, then hidden again as it was)
    const was = stage.visible; const shown = slips.map((slip) => slip.g.visible);
    stage.visible = true; slips.forEach((slip) => { slip.g.visible = true; });
    const compiled = c.renderer.compileAsync(stage, lastCamera ?? new PerspectiveCamera(), c.scene).catch(() => undefined);
    stage.visible = was; slips.forEach((slip, j) => { slip.g.visible = shown[j]; });
    await compiled;
    c.invalidate();
  };
  let staging: Promise<void> | null = null;
  const warmStage = () => (staging ??= makeStage());
  let warming: Promise<void> | null = null;
  // (every label's picture is asked for at once, not each as its label's turn comes)
  const warm = () => (warming ??= (async () => { for (let i = 0; i < N; i++) void pictureFor(repos[i]); await ready; await warmStage(); for (let i = 0; i < N; i++) await makeLabel(i); })());
  const pump = (i: number) => {
    if (i >= N || !ctx) return;
    const c = ctx;
    whenStill(() => { if (ctx !== c) return; void (i === 1 ? warmStage() : Promise.resolve()).then(() => makeLabel(i)).then(() => pump(i + 1)); }, 900);
  };

  function build(c: MatLayerContext) {
    const shellGeo = own(shellGeometry());
    const shutterGeo = own(shutterGeometry());
    const labelGeo = own(new PlaneGeometry(DISK.label.w, DISK.label.h));
    const face = texture(drawFaceMap());
    const inside = texture(drawInsideMap());
    const more = texture(drawInsideMore());
    const blank = (() => { const p = document.createElement('canvas'); p.width = p.height = 4; const g = p.getContext('2d')!; g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 4, 4); return texture(p); })();
    const shared = { uLight: { value: LIGHT }, tSun: { value: c.sunTexture }, uScreen: { value: c.screenSize }, uDawn: c.dawn, uAlpha: alpha, uOverA: { value: overA }, uOverB: { value: overB }, uOverTint: { value: overTint } };
    const material = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) => own(new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader, transparent: true, depthTest: true, depthWrite: true, uniforms: { ...shared, uOverOn: { value: new Vector2(1, 1) }, ...uniforms },
    }));
    const { slot, x0, drop, w } = DISK.shutter; const top = DISK.H / 2;
    // (one steel for each disk: the same program, its own word on which lifted disk is itself)
    const steelFor = () => material(STEEL_FRAGMENT, {
      uSlot: { value: new Vector4(x0 + slot.x, top - slot.y - slot.h, x0 + slot.x + slot.w, top - slot.y) },
      uFront: { value: top - drop }, uBack: { value: top - 1.6 },
    });
    const wellMid = { x: (DISK.well.x0 + DISK.well.x1) / 2, y: (DISK.well.y0 + DISK.well.y1) / 2 };
    repos.forEach((repo, i) => {
      const g = new Group(); const body = new Group();
      body.scale.setScalar(CM); body.position.z = 0;
      const shellMat = material(SHELL_FRAGMENT, {
        uBase: { value: hex(repo.shell) }, tFace: { value: face }, uSize: { value: new Vector2(DISK.W, DISK.H) },
        uTexel: { value: 1.5 / face.image.width }, uRelief: { value: 3.2 }, uSeed: { value: i * 7.13 }, uLift: { value: 0 },
        tInside: { value: inside }, tMore: { value: more }, uLabel: { value: new Vector4(wellMid.x, wellMid.y, DISK.label.w / 2, DISK.label.h / 2) }, uCut: { value: DISK.cut }, uR: { value: DISK.r },
        uShut: { value: 0 }, uSpin: { value: 0 }, uShutter: { value: new Vector4(x0, top - drop, x0 + w, DISK.shutter.travel) },
      });
      const shell = new Mesh(shellGeo, shellMat);
      const steel = steelFor();
      const shutter = new Mesh(shutterGeo, steel);
      const labelMat = material(LABEL_FRAGMENT, { tMap: { value: blank }, uSize: { value: new Vector2(DISK.label.w, DISK.label.h) }, uR: { value: DISK.label.r } });
      const paper = new Mesh(labelGeo, labelMat);
      paper.position.set(wellMid.x, wellMid.y, DISK.T + 0.004);
      for (const m of [shell, shutter, paper]) { m.frustumCulled = false; m.renderOrder = 40; body.add(m); }
      // (the disk turns and tips about its own middle)
      body.position.set(0, 0, 0);
      g.add(body); root.add(g);
      disks.push({ g, body, shell, shutter, paper, label: labelMat, shellMat, steel, pose: { ...restPoses[i] } });
      casterTint[i].copy(hex(repo.shell)); casterCut[i] = DISK.cut * CM; casterClear[i] = 1;
    });
    // the band round the stack, its top printed
    const print = texture(drawBand(N, GITHUB_PATH));
    const bandMat = material(BAND_FRAGMENT, { tPrint: { value: print }, uBox: { value: new Vector3(BAND.inX + BAND.t, BAND_IN + 2 * BAND.t, BAND.w) }, uCard: { value: hex(BAND_CARD) } });
    const bandMesh = new Mesh(own(bandGeometry(BAND_IN)), bandMat);
    bandMesh.frustumCulled = false; bandMesh.renderOrder = 41; bandMesh.scale.setScalar(CM);
    band.add(bandMesh); root.add(band);
    casterTint[N].set(0, 0, 0); casterCut[N] = 0; casterClear[N] = 0;

    // GitHub behind the disks: the print lies on the mat under every shadow; the slips are paper, each with its own shade
    {
      const { ink, pile } = STAGE;
      const inkMat = own(new ShaderMaterial({
        vertexShader: VERTEX, fragmentShader: INK_FRAGMENT, transparent: true, depthTest: false, depthWrite: false,
        uniforms: { tMap: { value: blank }, uReveal: inkReveal, uSheen: inkSheen, uHot: inkHot, tSun: { value: c.sunTexture }, uScreen: { value: c.screenSize }, uDawn: c.dawn, uAlpha: alpha },
      }));
      inkMesh = new Mesh(own(new PlaneGeometry(1, 1)), inkMat);
      inkMesh.frustumCulled = false; inkMesh.renderOrder = 1.5;
      inkMesh.scale.set((ink.x1 - ink.x0) * CM, (ink.y1 - ink.y0) * CM, 1);
      inkMesh.position.set(rowOrigin.x + ((ink.x0 + ink.x1) / 2) * CM, rowOrigin.y + ((ink.y0 + ink.y1) / 2) * CM, 0.0004);
      stage.add(inkMesh);
      const slipGeo = own(new PlaneGeometry(pile.w, pile.h));
      const pad = 1.6;
      const shadeGeo = own(new PlaneGeometry(pile.w + pad * 2, pile.h + pad * 2));
      for (let j = 0; j < SLIPS; j++) {
        const slipAlpha = { value: 0 }; const show = { value: 0 }; const h = { value: 0 };
        const paperMat = own(new ShaderMaterial({
          vertexShader: VERTEX, fragmentShader: LABEL_FRAGMENT, transparent: true, depthTest: true, depthWrite: true,
          uniforms: { ...shared, uAlpha: slipAlpha, uOverOn: { value: new Vector2(1, 1) }, tMap: { value: blank }, uSize: { value: new Vector2(pile.w, pile.h) }, uR: { value: 0.09 } },
        }));
        const shadeMat = own(new ShaderMaterial({
          vertexShader: VERTEX, fragmentShader: SLIP_SHADOW_FRAGMENT, transparent: true, depthTest: false, depthWrite: false,
          uniforms: { uHalf: { value: new Vector2(pile.w / 2, pile.h / 2) }, uH: h, uDawn: c.dawn, uScreen: { value: c.screenSize }, uAlpha: alpha, uShow: show },
        }));
        const g = new Group(); g.scale.setScalar(CM);
        const paper = new Mesh(slipGeo, paperMat); paper.frustumCulled = false;
        const shade = new Mesh(shadeGeo, shadeMat); shade.frustumCulled = false; shade.scale.setScalar(CM);
        g.add(paper); g.visible = false; shade.visible = false;
        stage.add(shade); stage.add(g);
        slips.push({ g, paper, shade, show, alpha: slipAlpha, h, made: false });
      }
      stage.visible = false;
      root.add(stage);
    }
    c.scene.add(root);

    // one shadow for every disk
    const shadowMat = own(new ShaderMaterial({
      vertexShader: SHADOW_VERTEX, fragmentShader: SHADOW_FRAGMENT, transparent: true, depthTest: false, depthWrite: false,
      uniforms: {
        uA: { value: casterA }, uB: { value: casterB }, uReach: { value: reach }, uTint: { value: casterTint }, uCut: { value: casterCut }, uClear: { value: casterClear },
        uDir: { value: SHADOW_DIR }, uDawn: c.dawn, uScreen: { value: c.screenSize }, uAlpha: alpha,
      },
    }));
    shadowMesh = new Mesh(own(new PlaneGeometry(1, 1)), shadowMat);
    shadowMesh.frustumCulled = false; shadowMesh.renderOrder = 1.7;
    c.scene.add(shadowMesh);
    apply();
  }

  /** All 10 disks laid out together on the cutting mat in a clean, non-overlapping 2×5 gallery (cm, row frame). */
  const GALLERY = { cols: 5, dx: 10.2, yTop: 4.3, yBot: -6.3, lift: 3.4, tilt: 0.34 } as const;
function galleryPose(i: number, jitter: number, lifted: number): Pose {
  const col = i % GALLERY.cols;
  const row = Math.floor(i / GALLERY.cols);
  const x = (col - (GALLERY.cols - 1) / 2) * GALLERY.dx;
  const y = row === 0 ? GALLERY.yTop : GALLERY.yBot;
  return {
    x,
    y: y - 0.5 * lifted,
    z: 0.06 + GALLERY.lift * lifted,
    turn: jitter * 0.42 * (1 - lifted * 0.8),
    tilt: 0.05 + GALLERY.tilt * lifted,
    bank: 0,
    o: row * GALLERY.cols + col + lifted * (N_MAX + 2),
  };
}

  /** A disk's place once the disks are out: always the clean 2×5 gallery on the mat; `lifted` is its hover. */
  function outPose(i: number, lifted: number, _moving: number, _sp: number, _spArc: number): Pose {
    return galleryPose(i, jitters[i], lifted);
  }

  /** Each disk's pose for the open's clock and the row's place, put on its meshes, and their shadows. */
  function apply() {
    if (!disks.length) return;
    const t = clock;
    const moving = placeT < 1 ? Math.sin(Math.PI * clamp01(placeT)) : 0;
    const sp = glide(spreadK);
    const spArc = Math.sin(Math.PI * spreadK);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    disks.forEach((d, i) => {
      const k = i - place;
      const u = ((k % N) + N) % N;
      const out = outPose(i, hoverLift[i], moving, sp, spArc);
      let p: Pose;
      if (t >= FLOPPY_END) p = out;
      else {
        const rest = { ...restPoses[i] };
        rest.z += RAISE.by * flow(between(t, 0, RAISE.up));
        // hovered: the top disk slides out of the band toward the eye, along the band's open way
        if (i === 0 && hoverK > 0) { rest.x += 2.6 * hoverK * sinT; rest.y += -2.6 * hoverK * cosT; }
        const start = DEAL.start + DEAL.every * i;
        const r = glide(between(t, start, start + DEAL.take));
        p = lerpPose(rest, out, r);
        const air = Math.sin(Math.PI * r);
        p.z += DEAL.air * air;
        p.bank += 0.12 * air * Math.sign(out.x - rest.x || 1);
      }
      // hovered disk leans gently toward the pointer so the steel sheen & polycarbonate edges catch the light
      p.tilt -= leanNow.y * LEAN * 0.65 * hoverLift[i]; p.bank += leanNow.x * LEAN * 0.65 * hoverLift[i];
      d.pose = p;
      // (held up off the mat, the room's light comes through it)
      (d.shellMat.uniforms.uLift as { value: number }).value = clamp01((p.z - 1.6) / 3);
      (d.shellMat.uniforms.uShut as { value: number }).value = shut[i];
      // (its hub turns as it travels round the row, and on its own when its shutter opens)
      (d.shellMat.uniforms.uSpin as { value: number }).value = place * 0.9 + i * 1.3 + spinNow[i];
      d.shutter.position.x = -DISK.shutter.travel * shut[i];
      d.g.position.set(rowOrigin.x + p.x * CM, rowOrigin.y + p.y * CM, p.z * CM);
      d.g.rotation.set(p.tilt, p.bank, p.turn, 'ZXY');
      d.body.position.set(0, 0, -DISK.T / 2 * CM);
      d.g.position.z += (DISK.T / 2) * CM;
      drawKey[i] = p.z + p.o * 0.05;
      // its shadow: its footprint seen from above, from its lowest point to its highest
      const hy = (DISK.H / 2) * Math.cos(p.tilt) + (DISK.T / 2) * Math.sin(p.tilt);
      const hz = (DISK.H / 2) * Math.abs(Math.sin(p.tilt)) + (DISK.W / 2) * Math.abs(Math.sin(p.bank));
      const cz = p.z + DISK.T / 2;
      const foot = Math.max(0, (cz - hz - DISK.T / 2)) * CM; const topZ = (cz + hz + DISK.T / 2) * CM;
      const wx = rowOrigin.x + p.x * CM; const wy = rowOrigin.y + p.y * CM;
      casterA[i].set(wx, wy, p.turn, 0.95);
      casterB[i].set((DISK.W / 2) * CM, hy * CM, foot, topZ);
      const r2 = Math.hypot(DISK.W / 2, hy) * CM + topZ * 1.6 + 0.04;
      reach[i] = r2 * r2;
      const sx = wx + SHADOW_DIR.x * topZ * 1.6; const sy = wy + SHADOW_DIR.y * topZ * 1.6;
      minX = Math.min(minX, wx - r2, sx - r2); maxX = Math.max(maxX, wx + r2, sx + r2);
      minY = Math.min(minY, wy - r2, sy - r2); maxY = Math.max(maxY, wy + r2, sy + r2);
    });
    // the two highest disks off the mat shade what lies under them (never themselves), more as they lift
    overWho[0] = overWho[1] = -1;
    disks.forEach((d, i) => {
      if (d.pose.z < 1.1) return;
      if (overWho[0] < 0 || d.pose.z > disks[overWho[0]].pose.z) { overWho[1] = overWho[0]; overWho[0] = i; }
      else if (overWho[1] < 0 || d.pose.z > disks[overWho[1]].pose.z) overWho[1] = i;
    });
    for (let c = 0; c < 2; c++) {
      const i = overWho[c];
      if (i < 0) { overA[c].w = 0; continue; }
      const p = disks[i].pose;
      overA[c].set(casterA[i].x, casterA[i].y, p.turn, clamp01((p.z - 1.1) / 1.6));
      overB[c].set(casterB[i].x, casterB[i].y, (p.z + DISK.T / 2) * CM, 0);
      overTint[c].copy(casterTint[i]);
    }
    disks.forEach((d, i) => {
      for (const m of [d.shellMat, d.label, d.steel]) (m.uniforms.uOverOn.value as Vector2).set(overWho[0] === i ? 0 : 1, overWho[1] === i ? 0 : 1);
    });
    // what lies on top is drawn after what it lies on (the plastic is seen through)
    drawOrder.sort((a, b) => drawKey[a] - drawKey[b]);
    drawOrder.forEach((i, rank) => {
      const d = disks[i]; const r = 40 + rank * 0.01;
      d.shell.renderOrder = r; d.paper.renderOrder = r + 0.003; d.shutter.renderOrder = r + 0.006;
    });
    // the band: slid off along the disks (away from the eye) while the camera comes down, then carried in one low arc to
    // where it lies behind the fan; closing, the same backwards, after the disks are back
    {
      const slide = BAND_GO.slide * glide(between(t, BAND_GO.from, BAND_GO.from + BAND_GO.take));
      const carry = flow(between(t, BAND_GO.from + BAND_GO.carry, BAND_GO.from + BAND_GO.carry + BAND_GO.over));
      const by = BAND.y + slide;
      // (cm, from the stack's middle: where the slide has taken it, and where it will lie)
      const sxc = -by * sinT; const syc = by * cosT;
      const ox = ROW_AT.x + BAND_OUT.x; const oy = ROW_AT.y + BAND_OUT.y;
      // (all of them out in the ring: it is carried over them to the ring's middle, its hub)
      const air = RAISE.by * flow(between(t, 0, RAISE.up)) * (1 - carry) + BAND_GO.air * Math.sin(Math.PI * carry) + 9 * spArc;
      const turn = mix(mix(opts.turn, BAND_OUT.turn, carry), 0, sp);
      const bx = opts.x + mix(mix(sxc, ox, carry), ROW_AT.x + ROSE.x, sp) * CM; const byW = opts.y + mix(mix(syc, oy, carry), ROW_AT.y + ROSE.y, sp) * CM;
      band.position.set(bx, byW, air * CM);
      band.rotation.set(0.12 * Math.sin(Math.PI * carry), 0, turn, 'ZXY');
      const i = N;
      const top = (air + BAND_IN + 2 * BAND.t) * CM;
      casterA[i].set(bx, byW, turn, 0.95);
      casterB[i].set((BAND.inX + BAND.t) * CM, (BAND.w / 2) * CM, air * CM, top);
      const r2 = Math.hypot(BAND.inX + BAND.t, BAND.w / 2) * CM + top * 1.6 + 0.04;
      reach[i] = r2 * r2;
      const sx = bx + SHADOW_DIR.x * top * 1.6; const sy = byW + SHADOW_DIR.y * top * 1.6;
      minX = Math.min(minX, bx - r2, sx - r2); maxX = Math.max(maxX, bx + r2, sx + r2);
      minY = Math.min(minY, byW - r2, sy - r2); maxY = Math.max(maxY, byW + r2, sy + r2);
    }
    // GitHub behind the disks. The print is drawn in from the left as the disks are dealt, and a step sends one catch
    // of light across it. The slips are dealt from under the stack into their pile, bottom first; a step of the disks
    // deals the top slip to the bottom of the pile (the row's place is the pile's place)
    if (inkMesh) {
      const on = t > 0;
      stage.visible = on;
      // (nothing of it before its pictures are made: a click that beats them sees the disks alone for a moment)
      inkMesh.visible = inkMade;
      inkReveal.value = flow(between(t, 0.34, 1.12));
      inkSheen.value.set(mix(-0.2, 1.2, placeT < 1 ? (placeTo >= placeFrom ? placeT : 1 - placeT) : 0), moving);
      // (the stack's middle, from the row's)
      const fromX = -ROW_AT.x; const fromY = -ROW_AT.y;
      for (let j = 0; j < slips.length; j++) {
        const slip = slips[j];
        const v = (((j - place) % SLIPS) + SLIPS) % SLIPS;
        const to = pilePose(v);
        const start = DEAL.start + 0.06 + 0.04 * (SLIPS - 1 - Math.min(SLIPS - 1, Math.floor(v)));
        const r = t >= FLOPPY_END ? 1 : glide(between(t, start, start + 0.66));
        const air = Math.sin(Math.PI * r);
        const x = mix(fromX, to.x, r); const y = mix(fromY, to.y, r);
        const z = to.z * r + 3.6 * air;
        const turn = mix(opts.turn, to.turn, r);
        const show = on ? clamp01(r / 0.2) : 0;
        slip.show.value = show; slip.alpha.value = alpha.value * show; slip.h.value = z + 0.14;
        const seen = show > 0.003 && slip.made;
        slip.g.visible = seen; slip.shade.visible = seen;
        slip.g.position.set(rowOrigin.x + x * CM, rowOrigin.y + y * CM, (z + 0.02) * CM);
        slip.g.rotation.set(to.tip + 0.12 * air, 0, turn, 'ZXY');
        // its shade, on the mat: down and to the left of it by its height
        slip.shade.position.set(rowOrigin.x + (x + SHADOW_DIR.x * (z + 0.14)) * CM, rowOrigin.y + (y + SHADOW_DIR.y * (z + 0.14)) * CM, 0.0005);
        slip.shade.rotation.set(0, 0, turn);
        slipKey[j] = z + to.o * 0.05;
      }
      slipOrder.sort((a, b) => slipKey[a] - slipKey[b]);
      slipOrder.forEach((j, rank) => { slips[j].shade.renderOrder = 30 + rank * 0.02; slips[j].paper.renderOrder = 30.01 + rank * 0.02; });
    }
    if (shadowMesh) {
      shadowMesh.position.set((minX + maxX) / 2, (minY + maxY) / 2, 0.0006);
      shadowMesh.scale.set(maxX - minX, maxY - minY, 1);
    }
  }

  /**
   * The camera: slanted half a radian as the bag's close-ups are. Framed twice, once for each shape of window: on the
   * fan with one held up, and on the ring; with room for the way out above (clear of its
   * corner) and the pills below.
   */
  const PITCH = 0.5;
  /** the camera's own move over to this framing and back (the clock below only plays the thing) */
  const lens = createLens();
  const eye = new PerspectiveCamera();
  const framed = { aspect: 0, fov: 0, at: new Vector3(), dist: 1, spreadAt: new Vector3(), spreadDist: 1.8 };
  const solveFit = (camera: PerspectiveCamera, poses: Pose[], more: Vector3[], topPad: number, bottomPad: number, sidePad: number) => {
    const pts: Vector3[] = [...more];
    for (const p of poses) {
      const m = new Matrix4().makeRotationFromEuler(new Euler(p.tilt, p.bank, p.turn, 'ZXY'));
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const v = new Vector3((x * DISK.W) / 2, (y * DISK.H) / 2, DISK.T / 2).applyMatrix4(m);
        pts.push(new Vector3(rowOrigin.x + (p.x + v.x) * CM, rowOrigin.y + (p.y + v.y) * CM, (p.z + DISK.T / 2 + v.z) * CM));
      }
    }
    const at = pts.reduce((a, b) => a.add(b.clone()), new Vector3()).multiplyScalar(1 / pts.length);
    let dist = 50 * CM;
    const top = 1 - 2 * topPad; const bottom = -1 + 2 * bottomPad;
    const up = new Vector3(0, Math.cos(PITCH), Math.sin(PITCH));
    eye.fov = camera.fov; eye.aspect = camera.aspect; eye.near = 0.01; eye.far = 40; eye.updateProjectionMatrix();
    for (let k = 0; k < 14; k++) {
      eye.position.set(at.x, at.y - dist * Math.sin(PITCH), at.z + dist * Math.cos(PITCH));
      eye.up.set(0, 1, 0); eye.lookAt(at); eye.updateMatrixWorld(true);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) { const q = p.clone().project(eye); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const half = dist * Math.tan(((eye.fov / 2) * Math.PI) / 180);
      at.addScaledVector(up, (((y0 + y1) / 2 - (top + bottom) / 2) * half));
      at.x += ((x0 + x1) / 2) * half * eye.aspect;
      dist *= Math.max((x1 - x0) / (2 * sidePad), (y1 - y0) / (top - bottom));
    }
    return { at, dist };
  };
  const fit = (camera: PerspectiveCamera) => {
    if (framed.aspect === camera.aspect && framed.fov === camera.fov) return;
    framed.aspect = camera.aspect; framed.fov = camera.fov;
    const gallery = Array.from({ length: N }, (_, i) => galleryPose(i, 0, 0));
    const { sight } = STAGE;
    const behind = () => sight.map(([x, y]) => new Vector3(rowOrigin.x + x * CM, rowOrigin.y + y * CM, 0));
    const focus = solveFit(camera, gallery, behind(), 0.055, 0.055, 0.965);
    framed.at.copy(focus.at); framed.dist = focus.dist;
    framed.spreadAt.copy(focus.at); framed.spreadDist = focus.dist;
  };
  const aimAt = new Vector3();
  const aim = (camera: PerspectiveCamera) => {
    fit(camera);
    const sp = glide(spreadK);
    const dist = mix(framed.dist, framed.spreadDist, sp) * (1 - 0.03 * flow(between(clock, 0.3, FLOPPY_END)));
    aimAt.lerpVectors(framed.at, framed.spreadAt, sp);
    // the eye moves a little: to the side a step goes, and toward the pointer (so the held disk, the fan and the mat
    // slide against one another, as things at three depths do)
    const side = (camSway * 2.6 * (1 - sp) + eyeNow.x * 4.4) * CM;
    const rise = eyeNow.y * 2.6 * CM;
    eye.fov = camera.fov; eye.aspect = camera.aspect;
    eye.position.set(aimAt.x + side, aimAt.y - dist * Math.sin(PITCH) + rise * Math.cos(PITCH), aimAt.z + dist * Math.cos(PITCH) + rise * Math.sin(PITCH));
    eye.up.set(0, 1, 0); eye.lookAt(aimAt.x + side * 0.12, aimAt.y, aimAt.z);
    const follow = lens.k;
    camera.position.lerp(eye.position, follow); camera.quaternion.slerp(eye.quaternion, follow); camera.updateMatrixWorld(true);
  };

  const setPlace = (to: number) => {
    frozen = false;
    placeFrom = place; placeTo = to; placeT = 0;
    placeDur = Math.min(0.95, 0.58 + 0.1 * (Math.abs(to - place) - 1));
    opts.onHeld?.(current());
    if (opts.reduced) { place = to; placeT = 1; }
    apply(); ctx?.invalidate();
  };

  const pickNdc = new Vector2(); const pickM = new Matrix4(); const pickE = new Euler(); const pickN = new Vector3(); const pickP = new Vector3();
  const pickX = new Vector3(); const pickY = new Vector3();

  return {
    ready,
    attach(c) {
      ctx = c;
      root.visible = false;
      (async () => {
        await Promise.all([opts.after, loadFlipbookFonts('first')]);
        if (ctx !== c) return;
        const t0 = performance.now();
        build(c);
        await new Promise<void>((done) => requestAnimationFrame(() => done()));
        // the top disk's label is the one that shows at rest
        await makeLabel(0);
        await c.renderer.compileAsync(root, new PerspectiveCamera(), c.scene).catch(() => undefined);
        if (ctx !== c) return;
        built = true; showing(); apply();
        performance.measure('floppies-build', { start: t0 });
        c.invalidate();
        pump(1);
      })().catch((error: unknown) => { console.error('The floppy disks could not be built', error); }).then(resolve);
    },
    update(dt, camera) {
      lastCamera = camera;
      if (!built) return false;
      // resting, it goes with the engine's own fade for its spot; opened, it is the close-up and stays
      if (opts.target && (!targetMesh || !targetMesh.parent)) findTarget();
      const engineShown = targetMesh ? ((targetMesh.material as ShaderMaterial).uniforms.uAlpha.value as number) : 1;
      const now = clock === 0 && goal === 0 ? engineShown : 1;
      let moving = false;
      if (Math.abs(now - alpha.value) > 1e-4) { alpha.value = now; showing(); moving = true; }
      const hoverGoal = hoverOn && clock === 0 && goal === 0 ? 1 : 0;
      if (Math.abs(hoverGoal - hoverK) > 1e-3) { hoverK += (hoverGoal - hoverK) * Math.min(1, dt * 12); moving = true; } else hoverK = hoverGoal;
      if (clock !== goal && !frozen) {
        clock = goal > clock ? Math.min(goal, clock + dt * OPEN_SPEED) : Math.max(goal, clock - dt * CLOSE_SPEED);
        moving = true;
      }
      const out = isOpen();
      leanTo.copy(out && !opts.reduced ? leanGoal : ZERO2);
      if (leanNow.distanceToSquared(leanTo) > 1e-7) { leanNow.lerp(leanTo, Math.min(1, dt * 5)); moving = true; } else leanNow.copy(leanTo);
      if (eyeNow.distanceToSquared(leanTo) > 1e-7) { eyeNow.lerp(leanTo, Math.min(1, dt * 2.6)); moving = true; } else eyeNow.copy(leanTo);
      if (placeT < 1 && !frozen) {
        placeT = Math.min(1, placeT + dt / placeDur);
        place = mix(placeFrom, placeTo, glide(placeT));
        const dir = Math.sign(placeTo - placeFrom);
        camSway += (dir * Math.sin(Math.PI * placeT) - camSway) * Math.min(1, dt * 8);
        moving = true;
      } else if (!frozen) {
        if (Math.abs(camSway) > 1e-3) { camSway *= Math.max(0, 1 - dt * 5); moving = true; } else camSway = 0;
      }
      const spreadGoal = spreadOn && goal === FLOPPY_END ? 1 : 0;
      if (Math.abs(spreadGoal - spreadK) > 1e-3 && !frozen) {
        if (opts.reduced) spreadK = spreadGoal;
        else spreadK = spreadGoal > spreadK ? Math.min(1, spreadK + dt / 0.72) : Math.max(0, spreadK - dt / 0.64);
        moving = true;
      } else if (!frozen) spreadK = spreadGoal;
      const hot = out ? hotGoal : 0;
      if (Math.abs(hot - inkHot.value) > 1e-3) { inkHot.value = opts.reduced ? hot : inkHot.value + (hot - inkHot.value) * Math.min(1, dt * 12); moving = true; } else inkHot.value = hot;
      for (let i = 0; i < N; i++) {
        const over = out && hoveredIdx === i;
        const hg = over ? 1 : 0;
        if (Math.abs(hg - hoverLift[i]) > 1e-3) { hoverLift[i] = opts.reduced ? hg : hoverLift[i] + (hg - hoverLift[i]) * Math.min(1, dt * 11); moving = true; } else hoverLift[i] = hg;
        // shutter slides open smoothly when hovering any disk in the 2×5 gallery
        const sg = frozen ? shut[i] : over ? 1 : 0;
        if (sg > 0.9 && shutWas[i] <= 0.9) spinGoal[i] += 4.4;
        shutWas[i] = sg;
        if (Math.abs(sg - shut[i]) > 1e-3) { shut[i] = opts.reduced ? sg : shut[i] + (sg - shut[i]) * Math.min(1, dt * 9); moving = true; } else shut[i] = sg;
        if (Math.abs(spinGoal[i] - spinNow[i]) > 2e-3) { spinNow[i] = opts.reduced ? spinGoal[i] : spinNow[i] + (spinGoal[i] - spinNow[i]) * Math.min(1, dt * 2.6); moving = true; } else spinNow[i] = spinGoal[i];
      }
      if (moving || dt === 0) apply();
      if (!frozen) { lens.step(dt, goal > 0); moving ||= lens.moving; }
      if (lens.k > 0) aim(camera);
      return moving;
    },
    arrive(index) {
      const i = index ?? Math.floor(Math.random() * N);
      frozen = false;
      place = placeFrom = placeTo = i; placeT = 1;
      spreadOn = false; spreadK = 0; hoveredIdx = null; hoverLift.fill(0); camSway = 0;
      opts.onHeld?.(i);
      void warm();
      // (a hover from before the click is over: back on the mat, the top disk lies in the band until hovered again)
      hoverOn = false;
      goal = FLOPPY_END;
      if (opts.reduced) { clock = FLOPPY_END; lens.set(1); }
      apply(); ctx?.invalidate();
    },
    leave() {
      frozen = false;
      spreadOn = false; hoveredIdx = null; hotGoal = 0;
      goal = 0;
      if (opts.reduced) { clock = 0; spreadK = 0; lens.set(0); }
      ctx?.invalidate();
    },
    step(by) { if (!isOpen()) return; hoveredIdx = null; setPlace(Math.round(placeTo) + by); },
    select(index) {
      if (!isOpen()) return;
      frozen = false;
      spreadOn = false; hoveredIdx = null;
      // (the short way round)
      const d = ((index - Math.round(placeTo)) % N + N) % N;
      const to = Math.round(placeTo) + (d > N / 2 ? d - N : d);
      if (to !== placeTo) setPlace(to); else ctx?.invalidate();
    },
    spread(on) {
      if (!isOpen()) return;
      if (spreadOn === on) return;
      frozen = false;
      spreadOn = on; hoveredIdx = null;
      if (opts.reduced) spreadK = on ? 1 : 0;
      apply(); ctx?.invalidate();
    },
    get spreadMode() { return spreadOn; },
    hoverDisk(index) {
      if (hoveredIdx === index) return;
      hoveredIdx = index;
      // hovering a new disk deals the next merged PR slip on the top-right pile
      if (index !== null && isOpen() && !frozen) setPlace(Math.round(placeTo) + 1);
      else if (isOpen()) ctx?.invalidate();
    },
    get current() { return current(); },
    get open() { return isOpen(); },
    pickAt(clientX, clientY) {
      if (!lastCamera || !isOpen()) return null;
      const r = opts.canvas.getBoundingClientRect();
      ray.setFromCamera(pickNdc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), lastCamera);
      const o = ray.ray.origin; const dir = ray.ray.direction;
      // against where each disk lies when nothing is over it (a disk that lifts under the pointer must not slip from under it)
      const sp = glide(spreadK); const spArc = Math.sin(Math.PI * spreadK);
      let best: number | null = null; let bestT = Infinity;
      for (let i = 0; i < N; i++) {
        const p = outPose(i, 0, 0, sp, spArc);
        pickM.makeRotationFromEuler(pickE.set(p.tilt, p.bank, p.turn, 'ZXY'));
        pickX.setFromMatrixColumn(pickM, 0); pickY.setFromMatrixColumn(pickM, 1); pickN.setFromMatrixColumn(pickM, 2);
        pickP.set(rowOrigin.x + p.x * CM, rowOrigin.y + p.y * CM, (p.z + DISK.T / 2) * CM).addScaledVector(pickN, (DISK.T / 2) * CM);
        const denom = dir.dot(pickN);
        if (Math.abs(denom) < 1e-5) continue;
        const t = (pickP.dot(pickN) - o.dot(pickN)) / denom;
        if (t <= 0 || t >= bestT) continue;
        const hx = o.x + dir.x * t - pickP.x, hy = o.y + dir.y * t - pickP.y, hz = o.z + dir.z * t - pickP.z;
        const lx = (hx * pickX.x + hy * pickX.y + hz * pickX.z) / CM; const ly = (hx * pickY.x + hy * pickY.y + hz * pickY.z) / CM;
        if (Math.abs(lx) <= DISK.W / 2 && Math.abs(ly) <= DISK.H / 2) { best = i; bestT = t; }
      }
      return best;
    },
    lean(x, y) { leanGoal.set(clamp01((x + 1) / 2) * 2 - 1, clamp01((y + 1) / 2) * 2 - 1); if (clock === FLOPPY_END) ctx?.invalidate(); },
    hover(on) { if (hoverOn === on) return; hoverOn = on; ctx?.invalidate(); },
    present(on) { if (wanted === on) return; wanted = on; showing(); ctx?.invalidate(); },
    linkAt(clientX, clientY) {
      if (!lastCamera || !isOpen() || !stageLinks.length) return false;
      const r = opts.canvas.getBoundingClientRect();
      ray.setFromCamera(pickNdc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), lastCamera);
      const o = ray.ray.origin; const dir = ray.ray.direction;
      if (Math.abs(dir.z) < 1e-5) return false;
      const t = -o.z / dir.z;
      if (t <= 0) return false;
      const x = (o.x + dir.x * t - rowOrigin.x) / CM; const y = (o.y + dir.y * t - rowOrigin.y) / CM;
      return stageLinks.some((box) => x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1);
    },
    hoverLink(on) { const to = on ? 1 : 0; if (hotGoal === to) return; hotGoal = to; if (isOpen()) ctx?.invalidate(); },
    profileUrl: GITHUB_PROFILE.url,
    get stageShown() { return built && wanted && stage.visible ? inkReveal.value * alpha.value : 0; },
    pose(t, at, ring) {
      frozen = true;
      clock = goal = Math.max(0, Math.min(FLOPPY_END, t)); lens.set(t > 0 ? 1 : 0);
      if (at !== undefined) {
        // (a fraction: held in the middle of the step from the place below it to the one above)
        const from = Math.floor(at); const part = at - from;
        placeFrom = from; placeTo = part > 0 ? from + 1 : from; place = at;
        placeT = part > 0 ? 1 - (1 - part) ** (1 / 3) : 1;
        camSway = part > 0 ? Math.sin(Math.PI * placeT) : 0;
        const held = current();
        for (let i = 0; i < N; i++) { shut[i] = clock === FLOPPY_END && part === 0 && i === held && !ring ? 1 : 0; shutWas[i] = shut[i]; spinNow[i] = spinGoal[i]; }
      }
      if (ring !== undefined) { spreadK = clamp01(ring); spreadOn = ring >= 0.5; }
      if (t > 0) void warm();
      apply(); ctx?.invalidate();
    },
    warm,
    dispose() {
      root.removeFromParent(); shadowMesh?.removeFromParent();
      disposables.forEach((d) => d.dispose()); disposables.length = 0; disks.length = 0; slips.length = 0; inkMesh = null; ctx = null;
    },
  };
}

/** The label picture's size, for tests and captures. */
export const FLOPPY_LABEL_PX = LABEL_PX;
