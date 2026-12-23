/**
 * The studio page's nozzle light, up close, on the page itself. A press on its photograph and the page's three prints
 * trade places: the light comes over big, the printer wall goes to the column, the filament moves in beside it. Then the
 * light in the photograph does what it does on the wall: it climbs as a print goes on, and turns green when it is done.
 * Another press and everything goes back.
 *
 * The photograph is Adi's own. The light-off and green versions are made from it (scripts/bambu/nozzle-light-states.py):
 * only the lit parts differ, so laying one over another changes the light and nothing else.
 */
import { clamp, smoothstep } from './motion';

export type PrintName = 'light' | 'wall' | 'filament';
/** A print's picture: left, top, width in page units, and its tilt. */
export interface Pose { x: number; y: number; w: number; tilt: number; lift: number }

/** How long one print takes to get across, and how much later each sets off. */
const MOVE = 0.85;
const LATER: Record<PrintName, number> = { wall: 0, light: 0.07, filament: 0.14 };
export const MOVE_ALL = MOVE + 0.14;

/** Where each print lies while the light is up close. */
export const OPEN: Record<PrintName, Omit<Pose, 'lift'>> = {
  light: { x: 90, y: 80, w: 516, tilt: 0 },
  wall: { x: 1190, y: 566, w: 720, tilt: 0.012 },
  filament: { x: 676, y: 588, w: 384, tilt: -0.016 },
};

const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** A print on its way from where it lies on the page (`from`) to its place in OPEN, `s` seconds into the move. */
export function poseAt(name: PrintName, from: Omit<Pose, 'lift'>, s: number): Pose {
  const k = easeInOut(clamp((s - LATER[name]) / MOVE));
  const to = OPEN[name];
  const up = Math.sin(Math.PI * k);         // it is picked up, carried over and put down: never slid
  const w = mix(from.w, to.w, k);
  return { x: mix(from.x, to.x, k) - w * 0.03 * up, y: mix(from.y, to.y, k) - 54 * up, w: w * (1 + 0.06 * up), tilt: mix(from.tilt, to.tilt, k) + (name === 'wall' ? 0.05 : -0.05) * up, lift: up };
}

const CLIMB = 2;
const FULL = 0.7;
const TURN = 0.45;
const DONE = 2.6;
const OUT = 0.5;
export const ROUND = CLIMB + FULL + TURN + DONE + OUT;

/**
 * The light at one moment. `front`: how far up it is lit (0 none, 1 to the top of the lettering); `green`: how far up it
 * has turned green; `strength`: the whole of it, for going out; `word`: what the page says beside it.
 */
export interface Light { front: number; green: number; strength: number; word: 'printing' | 'done' }
export const LIT: Light = { front: 1, green: 0, strength: 1, word: 'printing' };

/** `t` seconds after the photograph has been put down; it repeats every ROUND seconds. */
export function lightAt(t: number): Light {
  const at = Math.max(0, t) % ROUND;
  const turned = CLIMB + FULL;
  return {
    front: clamp(at / CLIMB),
    green: clamp((at - turned) / TURN),
    strength: 1 - smoothstep(ROUND - OUT, ROUND - 0.05, at),
    word: at < turned ? 'printing' : 'done',
  };
}

/** The small photograph, lying in its place: its light climbs once as the page comes in, and again every few seconds. */
export function restingLight(clock: number): Light {
  const at = clock < 6 ? clock - 0.8 : (clock - 0.8) % 6;
  return { ...LIT, front: at < 0 ? 0 : at < 1.1 ? clamp(at / 1.1) : 1, strength: 1 - (at > 5.6 ? smoothstep(5.6, 5.95, at) : 0) };
}

/** Rows of the photograph the light runs over, as shares of its height: the foot of the rope, and the top of the lettering. */
const FOOT = 1.06, HEAD = 0.26, SOFT = 0.09;

/** Paint the photograph with its light as `light` says, at `w` by `h` from the corner. `scratch` is a spare canvas. */
export function paintLight(
  c: CanvasRenderingContext2D, scratch: CanvasRenderingContext2D, w: number, h: number,
  photos: { lit: CanvasImageSource; off: CanvasImageSource; green: CanvasImageSource }, light: Light,
): void {
  const whole = light.strength >= 1 && light.front >= 1;
  if (whole && light.green <= 0) { c.drawImage(photos.lit, 0, 0, w, h); return; }
  c.drawImage(photos.off, 0, 0, w, h);
  const alpha = c.globalAlpha;
  const over = (photo: CanvasImageSource, front: number) => {
    if (front <= 0) return;
    const { width, height } = scratch.canvas;
    scratch.globalCompositeOperation = 'source-over';
    scratch.clearRect(0, 0, width, height);
    scratch.drawImage(photo, 0, 0, width, height);
    if (front < 1) {
      const y = mix(FOOT, HEAD - SOFT, front) * height;
      const edge = scratch.createLinearGradient(0, y, 0, y + SOFT * height);
      edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, '#000');
      scratch.globalCompositeOperation = 'destination-in';
      scratch.fillStyle = edge; scratch.fillRect(0, 0, width, height);
    }
    c.globalAlpha = alpha * light.strength;
    c.drawImage(scratch.canvas, 0, 0, w, h);
    c.globalAlpha = alpha;
  };
  if (light.green < 1) over(photos.lit, light.front);
  over(photos.green, light.green);
}
