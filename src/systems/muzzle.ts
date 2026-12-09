/**
 * Muzzle (GDD: Muzzle): a few slots at the end of the barrel. Each piece shapes the shot with an
 * upside and a downside, and every fitted piece applies to every shot (they stack).
 *
 * - A piece's numbers: value(level) = base + perLevel × (level − 1); bullets are rounded. Max level:
 *   config.slots.maxLevel, the same as every gun part.
 * - Like the barrel, the muzzle is a set: a card for a piece already fitted upgrades it (wherever
 *   it was dropped); a new piece goes into an empty slot, or replaces the piece it is dropped on.
 * - Across pieces the stats add (bullets, spread degrees, percentages). The totals become weapon
 *   multipliers with floors from muzzles.json, so stacked downsides never break the gun.
 */
import type { GameData, MuzzlePieceDef, MuzzleStats } from '../data/types';

export interface MuzzleSlot {
  id: string;
  /** 1 = freshly fitted, up to config.slots.maxLevel. */
  level: number;
}

export type MuzzleEvent =
  | { kind: 'fit'; at: number; piece: MuzzleSlot }
  | { kind: 'upgrade'; at: number; piece: MuzzleSlot }
  | { kind: 'replace'; at: number; old: MuzzleSlot; by: MuzzleSlot };

export const MUZZLE_STATS = [
  'bullets',
  'spreadDeg',
  'spreadPct',
  'rangePct',
  'damagePct',
  'fireRatePct',
  'bulletSpeedPct',
  'critChance',
] as const satisfies readonly (keyof MuzzleStats)[];
export type MuzzleStatKey = (typeof MUZZLE_STATS)[number];
export type MuzzleTotals = Record<MuzzleStatKey, number>;

export const noMuzzleStats = (): MuzzleTotals =>
  Object.fromEntries(MUZZLE_STATS.map((k) => [k, 0])) as MuzzleTotals;

export function muzzleDef(data: GameData, id: string): MuzzlePieceDef {
  const def = data.muzzles.pieces.find((m) => m.id === id);
  if (!def) throw new Error(`Unknown muzzle piece "${id}"`);
  return def;
}

export const isMuzzleId = (data: GameData, id: string): boolean =>
  data.muzzles.pieces.some((m) => m.id === id);

/** A piece's numbers at a level. */
export function muzzleStats(def: MuzzlePieceDef, level: number): MuzzleTotals {
  const out = noMuzzleStats();
  const steps = Math.max(1, level) - 1;
  for (const k of MUZZLE_STATS) {
    const v = (def.base[k] ?? 0) + (def.perLevel[k] ?? 0) * steps;
    out[k] = k === 'bullets' ? Math.round(v) : v;
  }
  return out;
}

/** Every fitted piece added up. */
export function totalMuzzle(data: GameData, muzzle: readonly (MuzzleSlot | null)[]): MuzzleTotals {
  const out = noMuzzleStats();
  for (const slot of muzzle) {
    if (!slot) continue;
    const s = muzzleStats(muzzleDef(data, slot.id), slot.level);
    for (const k of MUZZLE_STATS) out[k] += s[k];
  }
  return out;
}

/** Is this value good for the player? (More bullets, less spread, higher percentages.) */
export function isUpside(key: MuzzleStatKey, value: number): boolean {
  return key === 'spreadDeg' || key === 'spreadPct' ? value < 0 : value > 0;
}

/**
 * What dropping a muzzle card with `id` on slot `i` does. Pure. Null: nothing (the piece is
 * fitted and already at `maxLevel`).
 */
export function previewMuzzle(
  muzzle: readonly (MuzzleSlot | null)[],
  i: number,
  id: string,
  maxLevel: number,
): MuzzleEvent | null {
  if (i < 0 || i >= muzzle.length) throw new Error(`No muzzle slot ${i}`);
  const own = muzzle.findIndex((s) => s?.id === id);
  if (own >= 0) {
    const cur = muzzle[own]!;
    return cur.level < maxLevel ? { kind: 'upgrade', at: own, piece: { id, level: cur.level + 1 } } : null;
  }
  const cur = muzzle[i];
  if (!cur) return { kind: 'fit', at: i, piece: { id, level: 1 } };
  return { kind: 'replace', at: i, old: { ...cur }, by: { id, level: 1 } };
}

/** Drop a muzzle card on slot `i`: upgrade (fitted piece), fit or replace. */
export function placeMuzzle(
  muzzle: (MuzzleSlot | null)[],
  i: number,
  id: string,
  maxLevel: number,
): MuzzleEvent | null {
  const ev = previewMuzzle(muzzle, i, id, maxLevel);
  if (ev) muzzle[ev.at] = ev.kind === 'replace' ? { ...ev.by } : { ...ev.piece };
  return ev;
}

/** The muzzle's effect on the gun, as multipliers with the floors applied. */
export interface MuzzleWeaponMods {
  extraBullets: number;
  spreadAddDeg: number;
  spreadMult: number;
  damageMult: number;
  fireRateMult: number;
  rangeMult: number;
  speedMult: number;
  critChance: number;
  /** Extra bullets fan out over at least this many degrees (Long Gun has no spread). */
  minFanDeg: number;
}

export function muzzleWeaponMods(data: GameData, t: MuzzleTotals): MuzzleWeaponMods {
  const f = data.muzzles.floors;
  return {
    extraBullets: Math.max(0, t.bullets),
    spreadAddDeg: t.spreadDeg,
    spreadMult: Math.max(0, 1 + t.spreadPct),
    damageMult: Math.max(f.damage, 1 + t.damagePct),
    fireRateMult: Math.max(f.fireRate, 1 + t.fireRatePct),
    rangeMult: Math.max(f.range, 1 + t.rangePct),
    speedMult: Math.max(f.bulletSpeed, 1 + t.bulletSpeedPct),
    critChance: Math.min(1, Math.max(0, t.critChance)),
    minFanDeg: t.bullets > 0 ? data.muzzles.minFanDeg : 0,
  };
}
