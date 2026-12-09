import { describe, expect, it } from 'vitest';
import { RNG } from '../../src/core/rng';
import { createBuild } from '../../src/systems/build';
import {
  applyFission,
  fissionCandidates,
  FissionDropTimer,
  rollFissionCount,
  type FissionTarget,
} from '../../src/systems/fission';
import { createEquipment } from '../../src/systems/items';
import { loadGameData } from '../helpers/loadData';

const data = loadGameData();
const MAX = data.config.slots.maxLevel;
const cfg = data.drops.fission;

function target(): FissionTarget {
  return { build: createBuild(8, 3), support: {}, equipment: createEquipment(data) };
}

describe('Fission: what can go up', () => {
  it('nothing owned: no candidates, and the orb upgrades nothing', () => {
    const t = target();
    expect(fissionCandidates(data, t)).toEqual([]);
    expect(applyFission(data, t, new RNG(1), 5)).toEqual([]);
  });

  it('skips anything at the max level (modules, hybrids, perks); counts the rest and items', () => {
    const t = target();
    t.build.barrel[0] = { id: 'ember_shot', tier: MAX };
    t.build.barrel[2] = { id: 'plasma', tier: MAX };
    t.build.barrel[3] = { id: 'ricochet', tier: 1 };
    t.build.muzzle[0] = { id: 'choke', level: 1 };
    t.build.muzzle[1] = { id: 'compensator', level: MAX };
    const quickHands = data.supportPerks.find((p) => p.id === 'quick_hands')!;
    t.support.quick_hands = quickHands.levels.length;
    t.support.scavenger = 1;
    t.equipment[0] = { id: 'hunters_hat', level: 1, extras: [] };
    expect(fissionCandidates(data, t)).toEqual([
      { kind: 'module', slot: 3 },
      { kind: 'muzzle', slot: 0 },
      { kind: 'perk', id: 'scavenger' },
      { kind: 'item', slot: 0 },
    ]);
  });
});

describe('Fission: applying an orb', () => {
  it('gives exactly `count` upgrades, each +1, and can hit the same thing twice', () => {
    let sameTwice = false;
    for (let seed = 1; seed <= 100; seed++) {
      const t = target();
      t.build.barrel[0] = { id: 'ricochet', tier: 1 };
      t.build.muzzle[1] = { id: 'compensator', level: 1 };
      t.equipment[0] = { id: 'hunters_hat', level: 1, extras: [] };
      const ups = applyFission(data, t, new RNG(seed), 3);
      expect(ups).toHaveLength(3);
      const gained =
        t.build.barrel[0]!.tier - 1 + (t.build.muzzle[1]!.level - 1) + (t.equipment[0]!.level - 1);
      expect(gained).toBe(3);
      if (new Set(ups.map((u) => u.kind)).size < ups.length) sameTwice = true;
    }
    expect(sameTwice).toBe(true);
  });

  it('never pushes an element past its max tier or a perk past its last level', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const t = target();
      t.build.barrel[0] = { id: 'frost_shot', tier: MAX - 1 };
      t.support.last_round = 1;
      const levels = data.supportPerks.find((p) => p.id === 'last_round')!.levels.length;
      const ups = applyFission(data, t, new RNG(seed), 5);
      expect(t.build.barrel[0]!.tier).toBe(MAX);
      expect(t.support.last_round).toBe(levels);
      // Only as many upgrades as there was room for.
      expect(ups).toHaveLength(1 + (levels - 1));
    }
  });

  it('an item reaching an extra-stat level rolls its extra, like a chest upgrade', () => {
    const [magicAt] = data.items.extraStatLevels;
    const t = target();
    t.equipment[0] = { id: 'hunters_hat', level: magicAt! - 1, extras: [] };
    const ups = applyFission(data, t, new RNG(3), 1);
    expect(ups).toEqual([
      { kind: 'item', slot: 0, id: 'hunters_hat', level: magicAt, extra: t.equipment[0]!.extras[0] },
    ]);
    expect(t.equipment[0]!.extras).toHaveLength(1);
  });

  it('reports the new level', () => {
    const t = target();
    t.build.barrel[5] = { id: 'split_shot', tier: 1 };
    expect(applyFission(data, t, new RNG(1), 1)).toEqual([
      { kind: 'module', slot: 5, id: 'split_shot', tier: 2 },
    ]);
  });

  it('the upgrade count follows the weights in drops.json', () => {
    const rng = new RNG(9);
    const seen = new Map<number, number>();
    for (let i = 0; i < 4000; i++) {
      const n = rollFissionCount(data, rng);
      seen.set(n, (seen.get(n) ?? 0) + 1);
    }
    const total = cfg.upgrades.reduce((s, u) => s + u.weight, 0);
    for (const u of cfg.upgrades) expect((seen.get(u.count) ?? 0) / 4000).toBeCloseTo(u.weight / total, 1);
  });
});

describe('Fission: when orbs drop', () => {
  /** A kill every `step` seconds from 0 to `until`; returns the drop times. */
  function run(seed: number, until: number, step = 0.25, eliteAt: number[] = []): number[] {
    const timer = new FissionDropTimer(cfg);
    const rng = new RNG(seed);
    const drops: number[] = [];
    for (let t = 0; t < until; t += step) {
      const elite = eliteAt.some((e) => Math.abs(e - t) < step / 2);
      if (timer.onKill(t, elite, rng)) drops.push(t);
    }
    return drops;
  }

  it('none before firstSec; gaps stay between minGapSec and maxGapSec (pity timer)', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const drops = run(seed, cfg.untilSec);
      expect(drops.length).toBeGreaterThan(0);
      expect(drops[0]!).toBeGreaterThanOrEqual(cfg.firstSec);
      expect(drops[0]!).toBeLessThanOrEqual(cfg.firstSec + cfg.maxGapSec - cfg.minGapSec + 0.25);
      for (let i = 1; i < drops.length; i++) {
        const gap = drops[i]! - drops[i - 1]!;
        expect(gap).toBeGreaterThanOrEqual(cfg.minGapSec);
        expect(gap).toBeLessThanOrEqual(cfg.maxGapSec + 0.25);
      }
    }
  });

  it('an elite always drops one and restarts the gap; nothing from untilSec on', () => {
    const drops = run(1, cfg.untilSec + 60, 0.25, [10]);
    expect(drops[0]).toBe(10);
    expect(drops[1]! - 10).toBeGreaterThanOrEqual(cfg.minGapSec);
    expect(drops.every((t) => t < cfg.untilSec)).toBe(true);
    const late = new FissionDropTimer(cfg);
    expect(late.onKill(cfg.untilSec, true, new RNG(1))).toBe(false);
  });
});
