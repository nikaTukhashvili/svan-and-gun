/**
 * Fission (GDD: Fission): a rare orb dropped during the run. Picking it up gives a random number
 * of +1 upgrades (drops.json > fission.upgrades), each to a random thing the player owns that can
 * still go up, applied on the spot (no choice screen). Pure: no Phaser.
 *
 * What can go up:
 * - barrel modules and muzzle pieces: +1 level, up to config.slots.maxLevel (like every gun part);
 * - support perks: +1 level, up to their number of levels (also maxLevel);
 * - worn items: +1 level (an item reaching an extra-stat level rolls its extra, like a chest).
 *
 * Every owned thing that can go up is equally likely, and the same one can be hit more than once.
 * When nothing can go up, the orb gives scrap instead (fission.emptyScrap).
 */
import type { RNG } from '../core/rng';
import type { DropsDef, GameData } from '../data/types';
import type { RunBuild, SupportLevels } from './build';
import { maxLevel, maxTier } from './fusion';
import { applyChoice, extraOnUpgrade, type Equipment, type ItemExtra } from './items';

/** What one Fission upgrade did (levels and tiers are the new values). */
export type FissionUpgrade =
  | { kind: 'module'; slot: number; id: string; tier: number }
  | { kind: 'muzzle'; slot: number; id: string; level: number }
  | { kind: 'perk'; id: string; level: number }
  | { kind: 'item'; slot: number; id: string; level: number; extra: ItemExtra | null };

/** What a Fission orb changes on the run. */
export interface FissionTarget {
  build: RunBuild;
  support: SupportLevels;
  equipment: Equipment;
}

type Candidate =
  | { kind: 'module'; slot: number }
  | { kind: 'muzzle'; slot: number }
  | { kind: 'perk'; id: string }
  | { kind: 'item'; slot: number };

/** Everything the player owns that can go up one step right now. */
export function fissionCandidates(data: GameData, t: FissionTarget): Candidate[] {
  const out: Candidate[] = [];
  t.build.barrel.forEach((s, slot) => {
    if (s && s.tier < maxTier(data, s.id)) out.push({ kind: 'module', slot });
  });
  t.build.muzzle.forEach((s, slot) => {
    if (s && s.level < maxLevel(data)) out.push({ kind: 'muzzle', slot });
  });
  for (const p of data.supportPerks) {
    const level = t.support[p.id] ?? 0;
    if (level > 0 && level < p.levels.length) out.push({ kind: 'perk', id: p.id });
  }
  t.equipment.forEach((item, slot) => {
    if (item) out.push({ kind: 'item', slot });
  });
  return out;
}

/** How many upgrades one orb gives (weighted, fission.upgrades). */
export const rollFissionCount = (data: GameData, rng: RNG): number =>
  rng.weighted(data.drops.fission.upgrades.map((u) => [u.count, u.weight] as const));

/**
 * Apply a Fission orb: `count` random +1 upgrades. Returns what went up, in order; empty when
 * nothing the player owns can go up (the caller gives fission.emptyScrap instead).
 */
export function applyFission(
  data: GameData,
  t: FissionTarget,
  rng: RNG,
  count = rollFissionCount(data, rng),
): FissionUpgrade[] {
  const done: FissionUpgrade[] = [];
  for (let i = 0; i < count; i++) {
    // Recomputed every step: a module or piece can reach the max level, a perk its last level.
    const pool = fissionCandidates(data, t);
    if (pool.length === 0) break;
    const c = rng.pick(pool);
    switch (c.kind) {
      case 'module': {
        const s = t.build.barrel[c.slot]!;
        s.tier++;
        done.push({ kind: 'module', slot: c.slot, id: s.id, tier: s.tier });
        break;
      }
      case 'muzzle': {
        const s = t.build.muzzle[c.slot]!;
        s.level++;
        done.push({ kind: 'muzzle', slot: c.slot, id: s.id, level: s.level });
        break;
      }
      case 'perk': {
        const level = (t.support[c.id] ?? 0) + 1;
        t.support[c.id] = level;
        done.push({ kind: 'perk', id: c.id, level });
        break;
      }
      case 'item': {
        const item = t.equipment[c.slot]!;
        const extra = extraOnUpgrade(data, item, rng);
        applyChoice(t.equipment, { kind: 'upgrade', slot: c.slot, extra });
        done.push({ kind: 'item', slot: c.slot, id: item.id, level: item.level, extra });
        break;
      }
    }
  }
  return done;
}

/**
 * When Fission orbs drop. Ordinary kills: none before firstSec; after an orb, none for minGapSec,
 * then each kill has killChance, and the first kill after maxGapSec always drops one. Elites
 * always drop one (eliteDrop) and restart the gap. Nothing from untilSec on (the boss fight).
 */
export class FissionDropTimer {
  private earliest: number;
  private guaranteed: number;

  constructor(private readonly cfg: DropsDef['fission']) {
    this.earliest = cfg.firstSec;
    this.guaranteed = cfg.firstSec + (cfg.maxGapSec - cfg.minGapSec);
  }

  /** A kill happened at `timeSec`: does it drop an orb? */
  onKill(timeSec: number, elite: boolean, rng: RNG): boolean {
    if (timeSec >= this.cfg.untilSec) return false;
    const drop =
      (elite && this.cfg.eliteDrop) ||
      (timeSec >= this.earliest && (timeSec >= this.guaranteed || rng.chance(this.cfg.killChance)));
    if (drop) {
      this.earliest = timeSec + this.cfg.minGapSec;
      this.guaranteed = timeSec + this.cfg.maxGapSec;
    }
    return drop;
  }
}
