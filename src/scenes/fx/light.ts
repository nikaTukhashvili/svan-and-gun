/**
 * The valley's light over a run (visual polish V1): late-afternoon gold at the start, warming to
 * orange, then a deep rosy dusk when the boss arrives. A multiply colour for the screen. Pure (no
 * Phaser), so it is unit tested.
 */

/** [share of the time to the boss, multiply colour]. */
const LIGHT: readonly [number, number][] = [
  [0, 0xfff2dc],
  [0.6, 0xf6d2a6],
  [0.9, 0xd89a86],
  [1, 0xa8869c],
];

export const LIGHT_START = LIGHT[0]![1];
export const LIGHT_DUSK = LIGHT[LIGHT.length - 1]![1];

function lerpColor(a: number, b: number, t: number): number {
  const ch = (c: number, s: number) => (c >> s) & 0xff;
  const mix = (s: number) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t);
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}

/** The light colour at `progress` (0 = run start, 1 = the boss arrives; clamped). */
export function lightAt(progress: number): number {
  const p = Math.max(0, Math.min(1, progress));
  for (let i = 1; i < LIGHT.length; i++) {
    const [t1, c1] = LIGHT[i]!;
    const [t0, c0] = LIGHT[i - 1]!;
    if (p <= t1) return lerpColor(c0, c1, (p - t0) / (t1 - t0));
  }
  return LIGHT_DUSK;
}
