import { describe, expect, it } from 'vitest';
import { createLens, FLY_DOWN, FLY_UP, glideStep } from './lens';

const run = (from: number, speed: number, to: number, omega: number, seconds: number, dt: number) => {
  let x = from; let v = speed;
  for (let t = 0; t < seconds - 1e-9; t += dt) [x, v] = glideStep(x, v, to, omega, dt);
  return x;
};

describe('the camera\'s move', () => {
  it('answers a click: a tenth of a second on it has visibly set off, and by 0.6 s it is as good as there', () => {
    expect(run(0, 0, 1, FLY_DOWN, 0.1, 1 / 60)).toBeGreaterThan(0.15);
    expect(run(0, 0, 1, FLY_DOWN, 0.6, 1 / 60)).toBeGreaterThan(0.95);
  });
  it('goes the same way however long the frames are', () => {
    expect(run(0, 0, 1, FLY_DOWN, 0.4, 1 / 20)).toBeCloseTo(run(0, 0, 1, FLY_DOWN, 0.4, 1 / 120), 6);
  });
  it('is never slower on the way back, never passes its mark, and turns round from where it is', () => {
    expect(FLY_UP).toBeGreaterThanOrEqual(FLY_DOWN);
    const lens = createLens();
    let last = 0;
    for (let i = 0; i < 12; i++) { const k = lens.step(1 / 60, true); expect(k).toBeGreaterThan(last); expect(k).toBeLessThanOrEqual(1); last = k; }
    let biggest = 0;
    for (let i = 0; i < 120; i++) { const k = lens.step(1 / 60, false); biggest = Math.max(biggest, Math.abs(k - last)); expect(k).toBeGreaterThanOrEqual(0); last = k; }
    expect(last).toBe(0); expect(lens.moving).toBe(false);
    expect(biggest).toBeLessThan(0.09);   // no jump at the turn
  });
});
