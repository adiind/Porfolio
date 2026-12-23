/**
 * The camera's move toward something and back: a critically damped spring from 0 (the wide view) to 1 (there). It sets off
 * in the click's own frames, settles on a long soft tail and never passes its mark; asked to turn round half way, it does
 * so from where it is, still moving. The engine flies the camera with the same numbers (engine.ts, moveAway), so a layer
 * that blends its own framing over the engine's (the bags, the disks, the decks) moves as one with it, both ways.
 */
/** How quickly it goes down to a thing, and back up (radians a second), which is never slower. */
export const FLY_DOWN = 8.2;
export const FLY_UP = 9.6;
/** The last hair of the way, too small to see: it is there. */
export const FLIGHT_END = 0.0006;

/** One exact step of a critically damped spring (any `dt`): the new value and speed. */
export function glideStep(value: number, speed: number, to: number, omega: number, dt: number): [number, number] {
  const x = value - to;
  const c = speed + omega * x;
  const e = Math.exp(-omega * dt);
  return [to + (x + c * dt) * e, (speed - omega * c * dt) * e];
}

export interface Lens {
  /** how far over to the layer's own framing: 0 the engine's camera, 1 the layer's */
  readonly k: number;
  readonly moving: boolean;
  /** Move toward the layer's framing (true) or back to the engine's (false). */
  step(dt: number, on: boolean): number;
  /** Be there at once (motion turned down, a held moment for a capture). */
  set(k: number): void;
}

export function createLens(): Lens {
  let k = 0; let speed = 0; let moving = false;
  return {
    get k() { return k; },
    get moving() { return moving; },
    step(dt, on) {
      const to = on ? 1 : 0;
      if (k === to && speed === 0) { moving = false; return k; }
      [k, speed] = glideStep(k, speed, to, on ? FLY_DOWN : FLY_UP, dt);
      moving = Math.abs(k - to) >= FLIGHT_END;
      if (!moving) { k = to; speed = 0; }
      return k;
    },
    set(value) { k = value; speed = 0; moving = false; },
  };
}
