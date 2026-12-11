/** How the guns compare at a glance (gun select): a few bars, each relative to the best gun. */
import type { GunDef } from '../data/types';

export const BAR_SEGMENTS = 5;

export interface GunBar {
  label: string;
  /** Filled segments, 1..BAR_SEGMENTS. */
  filled: number;
}

const MEASURES: readonly { label: string; value: (g: GunDef) => number }[] = [
  { label: 'Power', value: (g) => g.damage * g.pellets },
  { label: 'Fire rate', value: (g) => g.shotsPerSecond },
  { label: 'Range', value: (g) => g.range },
];

/** Bars for `gun` among `guns`: the best gun on a measure fills every segment, none fills 0. */
export function gunBars(gun: GunDef, guns: readonly GunDef[]): GunBar[] {
  return MEASURES.map(({ label, value }) => {
    const best = Math.max(...guns.map(value));
    const share = best > 0 ? value(gun) / best : 0;
    return { label, filled: Math.max(1, Math.min(BAR_SEGMENTS, Math.ceil(share * BAR_SEGMENTS - 1e-9))) };
  });
}

/** The full stats table for the details panel: one row per stat, one cell per gun. */
export function gunStatRows(guns: readonly GunDef[]): { label: string; cells: string[] }[] {
  const row = (label: string, f: (g: GunDef) => string) => ({ label, cells: guns.map(f) });
  return [
    row('Damage', (g) => (g.pellets > 1 ? `${g.damage} × ${g.pellets}` : `${g.damage}`)),
    row('Shots per second', (g) => `${g.shotsPerSecond}`),
    row('Magazine', (g) => `${g.magSize}`),
    row('Reload', (g) => `${g.reloadSec} s`),
    row('Range', (g) => `${g.range} units`),
    row('Spread', (g) => `${g.spreadDeg}°`),
    row('Pierce', (g) => (g.pierce > 0 ? `${g.pierce}` : '—')),
    row('Knockback', (g) => `${g.knockback}`),
    row('Barrel slots', (g) => `${g.barrel.slots}`),
    row('Muzzle slots', (g) => `${g.muzzleSlots}`),
  ];
}
