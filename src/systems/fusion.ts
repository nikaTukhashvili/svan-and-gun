/**
 * Barrel rules (GDD: Barrel, revised 2026-12-09). Pure rules, no Phaser.
 *
 * The barrel is a SET of modules: where a module sits changes nothing.
 * - One max level for every module (config.slots.maxLevel): elements, hybrids and grey modules.
 * - A card for a module the barrel already holds always UPGRADES that module (+1 level), wherever
 *   it was dropped. A maxed module's card is never offered. There are never two of the same module.
 * - A new module goes into an empty slot; on a full barrel it REPLACES the module it is dropped on.
 * - MUTATION: two different maxed elements (anywhere in the barrel) become their hybrid at level 1,
 *   in the first of the two slots; the other slot empties. A hybrid levels up like any module.
 */
import type { GameData, TieredModDef } from '../data/types';
import type { ModSlot, RunBuild } from './build';

/** What a placement or mutation did; `after` is the barrel afterwards. */
export type FusionEvent =
  | { kind: 'place'; at: number; mod: ModSlot; after: Barrel }
  /** A card for a module the barrel holds: `before` → `result` (one level up), at its slot. */
  | { kind: 'upgrade'; at: number; before: ModSlot; result: ModSlot; after: Barrel }
  | { kind: 'replace'; at: number; old: ModSlot; by: ModSlot; after: Barrel }
  /** Mutation: `a` (at `at`) and `b` (from `from`, now empty) became the hybrid `result` at `at`. */
  | { kind: 'mutate'; at: number; from: number; a: ModSlot; b: ModSlot; result: ModSlot; after: Barrel };

type Barrel = (ModSlot | null)[];

/** One possible Mutation: elements `a` and `b` (module ids) make `hybrid`. */
export interface MutationOption {
  hybrid: string;
  a: string;
  b: string;
}

/** Params that are counts: rounded after scaling (and never below their level-1 value). */
const COUNT_PARAMS = new Set([
  'chains',
  'bullets',
  'bounces',
  'pierce',
  'shards',
  'maxStacks',
  'spreadTargets',
  'chillStacks',
]);

export function modDef(data: GameData, id: string): GameData['barrelMods'][number] {
  const def = data.barrelMods.find((m) => m.id === id);
  if (!def) throw new Error(`Unknown barrel module ${id}`);
  return def;
}

/** A module's numbers at a level: base + perTier × (level − 1). */
export function tierParams<D extends TieredModDef>(def: D, tier: number): D['base'] {
  const base = def.base as Record<string, number>;
  const per = def.perTier as Record<string, number>;
  const out: Record<string, number> = {};
  for (const k of Object.keys(base)) {
    const v = base[k]! + per[k]! * (tier - 1);
    out[k] = COUNT_PARAMS.has(k) ? Math.max(base[k]!, Math.round(v)) : v;
  }
  return out as D['base'];
}

/** The one max level for every gun part. */
export const maxLevel = (data: GameData): number => data.config.slots.maxLevel;

/** Highest level a module can reach: the same for every module. */
export function maxTier(data: GameData, id: string): number {
  modDef(data, id); // unknown ids still throw
  return maxLevel(data);
}

/** Can a fresh card of `id` upgrade `slot`? */
export function canUpgrade(data: GameData, slot: ModSlot | null, id: string): boolean {
  return !!slot && slot.id === id && slot.tier < maxTier(data, id);
}

/** Slot holding module `id`, or −1. */
export const ownedIndex = (build: RunBuild, id: string): number =>
  build.barrel.findIndex((s) => s?.id === id);

/** The hybrid two different elements make, or null. */
export function hybridOf(data: GameData, aId: string, bId: string): string | null {
  const a = modDef(data, aId);
  const b = modDef(data, bId);
  if (a.family !== 'element' || b.family !== 'element' || a.element === b.element) return null;
  const h = data.barrelMods.find(
    (m) => m.family === 'hybrid' && m.parents.includes(a.element) && m.parents.includes(b.element),
  );
  return h?.id ?? null;
}

const snapshot = (build: RunBuild) => build.barrel.map((s) => (s ? { ...s } : null));

/**
 * A module card dropped on slot `i`. Mutates `build`.
 * - the barrel already holds this module: it goes up one level, wherever it sits (nothing if maxed);
 * - an empty slot: the module is put there;
 * - another module: it is replaced.
 */
export function place(data: GameData, build: RunBuild, i: number, mod: ModSlot): FusionEvent[] {
  if (i < 0 || i >= build.barrel.length) throw new Error(`No barrel slot ${i}`);
  const own = ownedIndex(build, mod.id);
  if (own >= 0) {
    const before = { ...build.barrel[own]! };
    if (!canUpgrade(data, before, mod.id)) return [];
    const result = { id: before.id, tier: before.tier + 1 };
    build.barrel[own] = result;
    return [{ kind: 'upgrade', at: own, before, result, after: snapshot(build) }];
  }
  const placed = { id: mod.id, tier: mod.tier };
  const target = build.barrel[i] ?? null;
  build.barrel[i] = placed;
  if (!target) return [{ kind: 'place', at: i, mod: placed, after: snapshot(build) }];
  return [{ kind: 'replace', at: i, old: target, by: placed, after: snapshot(build) }];
}

/** The first empty barrel slot, or −1 (a new module goes there when the card is just clicked). */
export const firstEmpty = (slots: readonly unknown[]): number => slots.findIndex((s) => !s);

/**
 * Every Mutation possible now: two different maxed elements in the barrel whose hybrid the barrel
 * does not hold yet.
 */
export function mutationOptions(data: GameData, build: RunBuild): MutationOption[] {
  const max = maxLevel(data);
  const maxed = build.barrel.filter(
    (s): s is ModSlot => !!s && s.tier >= max && modDef(data, s.id).family === 'element',
  );
  const out: MutationOption[] = [];
  for (let i = 0; i < maxed.length; i++)
    for (let j = i + 1; j < maxed.length; j++) {
      const hybrid = hybridOf(data, maxed[i]!.id, maxed[j]!.id);
      if (hybrid && ownedIndex(build, hybrid) < 0) out.push({ hybrid, a: maxed[i]!.id, b: maxed[j]!.id });
    }
  return out;
}

/** Apply a Mutation: the hybrid at level 1 in the first parent's slot; the other slot empties. */
export function mutate(data: GameData, build: RunBuild, opt: MutationOption): FusionEvent[] {
  if (!mutationOptions(data, build).some((o) => o.hybrid === opt.hybrid)) return [];
  const ia = ownedIndex(build, opt.a);
  const ib = ownedIndex(build, opt.b);
  const at = Math.min(ia, ib);
  const from = Math.max(ia, ib);
  const a = { ...build.barrel[at]! };
  const b = { ...build.barrel[from]! };
  const result = { id: opt.hybrid, tier: 1 };
  build.barrel[at] = result;
  build.barrel[from] = null;
  return [{ kind: 'mutate', at, from, a, b, result, after: snapshot(build) }];
}

const copyBuild = (b: RunBuild): RunBuild => ({
  barrel: b.barrel.map((s) => (s ? { ...s } : null)),
  muzzle: b.muzzle.map((s) => (s ? { ...s } : null)),
});

/** What placing would do, without changing `build` (level-up screen preview). */
export function previewPlace(
  data: GameData,
  build: RunBuild,
  i: number,
  mod: ModSlot,
): { events: FusionEvent[]; build: RunBuild } {
  const copy = copyBuild(build);
  return { events: place(data, copy, i, mod), build: copy };
}

/** True if the barrel holds `modId` below the max level (its card would upgrade it). */
export function upgradesOwned(data: GameData, build: RunBuild, modId: string): boolean {
  return build.barrel.some((s) => canUpgrade(data, s, modId));
}
