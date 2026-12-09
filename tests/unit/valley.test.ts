import { describe, expect, it } from 'vitest';
import { RNG } from '../../src/core/rng';
import { LIGHT_DUSK, LIGHT_START, lightAt } from '../../src/scenes/fx/light';
import { alongBorder, scatter, windingPath } from '../../src/scenes/fx/scatter';

describe('valley decoration (visual polish V1)', () => {
  it('scatter is repeatable for a seed and never lands where blocked', () => {
    const blocked = (x: number) => x < 500; // the left half is "an obstacle"
    const a = scatter(new RNG(7), 1000, 600, 200, 10, blocked);
    const b = scatter(new RNG(7), 1000, 600, 200, 10, blocked);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(50);
    for (const p of a) {
      expect(p.x).toBeGreaterThanOrEqual(500);
      expect(p.x).toBeLessThanOrEqual(990);
      expect(p.y).toBeGreaterThanOrEqual(10);
      expect(p.y).toBeLessThanOrEqual(590);
    }
  });

  it('a winding path starts and ends exactly where asked, and does wind', () => {
    const pts = windingPath(new RNG(3), { x: 0, y: 0 }, { x: 1000, y: 0 }, 25, 120);
    expect(pts[0]).toEqual({ x: 0, y: 0 });
    expect(pts[pts.length - 1]!.x).toBeCloseTo(1000);
    expect(pts[pts.length - 1]!.y).toBeCloseTo(0);
    expect(Math.max(...pts.map((p) => Math.abs(p.y)))).toBeGreaterThan(10);
  });

  it('border points hug all four edges', () => {
    const pts = alongBorder(new RNG(1), 800, 400, 50, 4);
    expect(pts.some((p) => p.y < 20)).toBe(true);
    expect(pts.some((p) => p.y > 380)).toBe(true);
    expect(pts.some((p) => p.x < 20)).toBe(true);
    expect(pts.some((p) => p.x > 780)).toBe(true);
  });

  it('the light goes from gold at the start to dusk at the boss, and stays there', () => {
    expect(lightAt(0)).toBe(LIGHT_START);
    expect(lightAt(1)).toBe(LIGHT_DUSK);
    expect(lightAt(2)).toBe(LIGHT_DUSK);
    expect(lightAt(-1)).toBe(LIGHT_START);
    const mid = lightAt(0.5);
    expect(mid).not.toBe(LIGHT_START);
    expect(mid).not.toBe(LIGHT_DUSK);
  });
});
