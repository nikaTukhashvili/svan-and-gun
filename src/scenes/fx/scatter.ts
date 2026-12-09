/**
 * Where background decoration goes (visual polish V1). Pure (no Phaser), so it is unit tested:
 * the same seed always gives the same valley, and nothing lands on an obstacle.
 */
import type { RNG } from '../../core/rng';

export interface Point {
  x: number;
  y: number;
}

/**
 * Up to `count` random points in [margin, size − margin], none where `blocked` says no.
 * Gives up on a point after a few tries, so a crowded map just gets fewer.
 */
export function scatter(
  rng: RNG,
  width: number,
  height: number,
  count: number,
  margin: number,
  blocked: (x: number, y: number) => boolean,
): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < count; i++) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const x = rng.range(margin, width - margin);
      const y = rng.range(margin, height - margin);
      if (blocked(x, y)) continue;
      out.push({ x, y });
      break;
    }
  }
  return out;
}

/**
 * A winding path from `a` to `b`: points every `step` px, pushed sideways by a slow random wave
 * (up to `wobble` px) that is zero at both ends, so paths start and end where asked.
 */
export function windingPath(rng: RNG, a: Point, b: Point, step: number, wobble: number): Point[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const n = Math.max(1, Math.ceil(len / step));
  const nx = -dy / (len || 1);
  const ny = dx / (len || 1);
  const f1 = rng.range(1, 2.5);
  const f2 = rng.range(2.5, 4.5);
  const p1 = rng.range(0, Math.PI * 2);
  const p2 = rng.range(0, Math.PI * 2);
  const pts: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const env = Math.sin(t * Math.PI); // 0 at both ends
    const off =
      env * wobble * (0.65 * Math.sin(t * Math.PI * f1 + p1) + 0.35 * Math.sin(t * Math.PI * f2 + p2));
    pts.push({ x: a.x + dx * t + nx * off, y: a.y + dy * t + ny * off });
  }
  return pts;
}

/** Points spaced about `step` px along the inside of a w×h border, `inset` px in (pines, rim rocks). */
export function alongBorder(rng: RNG, width: number, height: number, step: number, inset: number): Point[] {
  const out: Point[] = [];
  const jitter = step * 0.35;
  for (let x = 0; x <= width; x += step) {
    out.push({ x: x + rng.range(-jitter, jitter), y: inset + rng.range(-jitter, jitter) * 0.4 });
    out.push({ x: x + rng.range(-jitter, jitter), y: height - inset + rng.range(-jitter, jitter) * 0.4 });
  }
  for (let y = step; y < height; y += step) {
    out.push({ x: inset + rng.range(-jitter, jitter) * 0.4, y: y + rng.range(-jitter, jitter) });
    out.push({ x: width - inset + rng.range(-jitter, jitter) * 0.4, y: y + rng.range(-jitter, jitter) });
  }
  return out;
}
