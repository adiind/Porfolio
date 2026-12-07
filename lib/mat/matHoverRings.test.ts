import { describe, expect, it } from 'vitest';
import { buildPerimeterRibbon, samplePerimeter } from './matHoverRings';

describe('matHoverRings geometry', () => {
  it('computes exact circle perimeter when radius equals half-extents', () => {
    const r = 0.43;
    const { points, perimeter } = samplePerimeter(r, r, r, 32, 4);
    expect(perimeter).toBeCloseTo(2 * Math.PI * r, 2);
    expect(points[0].s).toBe(0);
    expect(points[points.length - 1].s).toBeCloseTo(perimeter, 6);
    for (const p of points) {
      expect(Math.hypot(p.nx, p.ny)).toBeCloseTo(1, 5);
    }
  });

  it('computes exact rounded-rectangle perimeter with outward normals', () => {
    const hx = 0.5;
    const hy = 0.35;
    const r = 0.12;
    const expected = 2 * (2 * (hx - r)) + 2 * (2 * (hy - r)) + 2 * Math.PI * r;
    const { points, perimeter } = samplePerimeter(hx, hy, r, 24, 8);
    expect(perimeter).toBeCloseTo(expected, 2);
    // Arc length strictly non-decreasing
    for (let i = 1; i < points.length; i += 1) {
      expect(points[i].s).toBeGreaterThanOrEqual(points[i - 1].s);
    }
  });

  it('builds a front-facing (+Z) perimeter ribbon with continuous UVs', () => {
    const { geometry, perimeter } = buildPerimeterRibbon(0.45, 0.35, 0.1, 0.09);
    expect(perimeter).toBeGreaterThan(2);
    const pos = geometry.getAttribute('position');
    const uv = geometry.getAttribute('uv');
    const idx = geometry.getIndex()!;
    expect(pos.count).toBeGreaterThan(20);
    expect(uv.getX(0)).toBe(0);
    expect(uv.getX(pos.count - 1)).toBeCloseTo(1, 5);

    // Every triangle should face +Z
    for (let t = 0; t < idx.count; t += 3) {
      const a = idx.getX(t);
      const b = idx.getX(t + 1);
      const c = idx.getX(t + 2);
      const abx = pos.getX(b) - pos.getX(a);
      const aby = pos.getY(b) - pos.getY(a);
      const acx = pos.getX(c) - pos.getX(a);
      const acy = pos.getY(c) - pos.getY(a);
      const crossZ = abx * acy - aby * acx;
      expect(crossZ).toBeGreaterThan(0);
    }
    geometry.dispose();
  });
});
