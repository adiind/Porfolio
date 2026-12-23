import { describe, expect, it } from 'vitest';
import { lightAt, LIT, MOVE_ALL, OPEN, poseAt, restingLight, ROUND, type PrintName } from './bambuLight';

describe('the nozzle light on the studio page', () => {
  const from = { x: 1190, y: 640, w: 227, tilt: -0.02 };
  it('starts each print where it lay and puts it down exactly in its place', () => {
    for (const name of ['light', 'wall', 'filament'] as PrintName[]) {
      expect(poseAt(name, from, 0)).toEqual({ ...from, lift: 0 });
      const end = poseAt(name, from, MOVE_ALL);
      for (const key of ['x', 'y', 'w', 'tilt'] as const) expect(end[key]).toBeCloseTo(OPEN[name][key], 6);
      expect(end.lift).toBeCloseTo(0, 6);
    }
  });
  it('climbs while printing, then turns green, then goes out before it starts again', () => {
    expect(lightAt(0)).toMatchObject({ front: 0, green: 0, word: 'printing' });
    expect(lightAt(1).front).toBeCloseTo(0.5);
    expect(lightAt(4)).toMatchObject({ front: 1, green: 1, strength: 1, word: 'done' });
    expect(lightAt(ROUND - 0.01).strength).toBeCloseTo(0);
  });
  it('is the untouched photograph once the small one has lit', () => {
    expect(restingLight(2)).toEqual(LIT);
    expect(restingLight(5)).toEqual(LIT);
  });
});
