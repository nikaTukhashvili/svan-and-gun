/**
 * Barrel rules (revised 2026-12-09): the barrel is a set. One max level for every module; a card
 * for a module the barrel holds upgrades it wherever it was dropped; a new module goes into an
 * empty slot or replaces the one it is dropped on; a Mutation turns two maxed, different elements
 * (anywhere) into their hybrid at level 1, and the hybrid levels up like any module.
 */
import { describe, expect, it } from 'vitest';
import type { TieredModDef } from '../../src/data/types';
import { createBuild, type RunBuild } from '../../src/systems/build';
import {
  firstEmpty,
  hybridOf,
  maxTier,
  modDef,
  mutate,
  mutationOptions,
  place,
  previewPlace,
  tierParams,
  upgradesOwned,
} from '../../src/systems/fusion';
import { loadGameData } from '../helpers/loadData';

const data = loadGameData();
const MAX = data.config.slots.maxLevel;
const m = (id: string, tier = 1) => ({ id, tier });

/** An 8-slot barrel from "id:level" specs. */
function barrel(specs: (string | null)[], slots = 8): RunBuild {
  const b = createBuild(slots);
  specs.forEach((spec, i) => {
    if (!spec) return;
    const [id, tier] = spec.split(':');
    b.barrel[i] = m(id!, tier ? Number(tier) : 1);
  });
  return b;
}
const show = (b: RunBuild) => b.barrel.map((s) => (s ? `${s.id}:${s.tier}` : null));

describe('tierParams: base + perTier × (level − 1)', () => {
  const def = (id: string) => modDef(data, id) as TieredModDef;

  it('level 1 is the base; numbers grow per level', () => {
    const d = def('ember_shot');
    expect(tierParams(d, 1)).toEqual(d.base);
    const t3 = tierParams(d, 3) as Record<string, number>;
    const base = d.base as Record<string, number>;
    const per = d.perTier as Record<string, number>;
    expect(t3.maxStacks).toBe(base.maxStacks! + per.maxStacks! * 2);
  });

  it('count params are whole numbers and never drop below level 1', () => {
    for (const tier of [1, 2, 3]) {
      const p = tierParams(def('split_shot'), tier) as Record<string, number>;
      expect(Number.isInteger(p.shards)).toBe(true);
      expect(p.shards).toBeGreaterThanOrEqual(3);
    }
  });

  it('a hybrid at level 1 is as strong as the old "made at III" hybrid (rebased data)', () => {
    const p = tierParams(def('plasma'), 1) as Record<string, number>;
    expect(p.chains).toBe(4);
  });
});

describe('one max level for every module', () => {
  it('elements, grey modules and hybrids all stop at config.slots.maxLevel', () => {
    for (const id of ['frost_shot', 'split_shot', 'plasma']) expect(maxTier(data, id)).toBe(MAX);
  });
});

describe('placing: the barrel is a set', () => {
  it('a new module goes into the slot it is dropped on when that slot is empty', () => {
    const b = barrel(['ember_shot']);
    const ev = place(data, b, 3, m('ricochet'));
    expect(ev.map((e) => e.kind)).toEqual(['place']);
    expect(show(b)[3]).toBe('ricochet:1');
  });

  it('a card for an owned module upgrades it wherever it is dropped (never a second copy)', () => {
    const b = barrel(['ember_shot:2', null, 'split_shot']);
    expect(place(data, b, 5, m('ember_shot'))[0]).toMatchObject({
      kind: 'upgrade',
      at: 0,
      before: m('ember_shot', 2),
      result: m('ember_shot', 3),
    });
    expect(show(b).filter((s) => s?.startsWith('ember_shot'))).toEqual(['ember_shot:3']);
    expect(show(b)[5]).toBeNull();
  });

  it('a maxed module: its card does nothing', () => {
    const b = barrel([`ember_shot:${MAX}`]);
    expect(place(data, b, 2, m('ember_shot'))).toEqual([]);
    expect(show(b).slice(0, 3)).toEqual([`ember_shot:${MAX}`, null, null]);
  });

  it('a hybrid levels up like any module', () => {
    const b = barrel(['plasma:1']);
    place(data, b, 0, m('plasma'));
    place(data, b, 0, m('plasma'));
    expect(show(b)[0]).toBe(`plasma:${MAX}`);
    expect(place(data, b, 0, m('plasma'))).toEqual([]);
  });

  it('dropped on a different module, the new one replaces it (no sliding)', () => {
    const b = barrel(['ember_shot', 'split_shot']);
    const ev = place(data, b, 1, m('ricochet'));
    expect(ev[0]).toMatchObject({ kind: 'replace', at: 1, old: m('split_shot'), by: m('ricochet') });
    expect(show(b).slice(0, 3)).toEqual(['ember_shot:1', 'ricochet:1', null]);
  });

  it('firstEmpty finds where a clicked new card goes', () => {
    expect(firstEmpty(barrel(['ember_shot', null, 'ricochet']).barrel)).toBe(1);
    expect(firstEmpty(barrel(Array(8).fill('ricochet')).barrel)).toBe(-1);
  });

  it('previewPlace shows the result without changing the build', () => {
    const b = barrel(['ember_shot']);
    const before = JSON.stringify(b);
    const pv = previewPlace(data, b, 4, m('ember_shot'));
    expect(JSON.stringify(b)).toBe(before);
    expect(show(pv.build)[0]).toBe('ember_shot:2');
  });

  it('upgradesOwned: the barrel holds it below the max level', () => {
    const b = barrel(['split_shot', `ember_shot:${MAX}`]);
    expect(upgradesOwned(data, b, 'split_shot')).toBe(true);
    expect(upgradesOwned(data, b, 'ember_shot')).toBe(false); // already maxed
    expect(upgradesOwned(data, b, 'venom_shot')).toBe(false);
  });
});

describe('Mutation: two maxed elements, anywhere, become their hybrid', () => {
  it('every pair of different elements has a hybrid; same elements and non-elements do not', () => {
    expect(hybridOf(data, 'ember_shot', 'thunder_spark')).toBe('plasma');
    expect(hybridOf(data, 'frost_shot', 'venom_shot')).toBe('frostbite');
    expect(hybridOf(data, 'ember_shot', 'ember_shot')).toBeNull();
    expect(hybridOf(data, 'ember_shot', 'split_shot')).toBeNull();
  });

  it('options: every pair of maxed elements, wherever they sit; not below the max level', () => {
    const b = barrel([`venom_shot:${MAX}`, 'ricochet', `ember_shot:${MAX}`, null, `frost_shot:${MAX - 1}`]);
    expect(mutationOptions(data, b)).toEqual([{ hybrid: 'brimstone', a: 'venom_shot', b: 'ember_shot' }]);
  });

  it('the hybrid takes the first parent slot at level 1; the other slot empties', () => {
    const b = barrel([null, `thunder_spark:${MAX}`, 'split_shot', `ember_shot:${MAX}`]);
    const ev = mutate(data, b, { hybrid: 'plasma', a: 'ember_shot', b: 'thunder_spark' });
    expect(ev[0]).toMatchObject({ kind: 'mutate', at: 1, from: 3, result: m('plasma', 1) });
    expect(show(b).slice(0, 4)).toEqual([null, 'plasma:1', 'split_shot:1', null]);
  });

  it('no second copy: a hybrid the barrel already holds is not offered again', () => {
    const b = barrel(['plasma:1', `ember_shot:${MAX}`, `thunder_spark:${MAX}`]);
    expect(mutationOptions(data, b)).toEqual([]);
  });

  it('nothing to mutate: no events, nothing changes', () => {
    const b = barrel([`ember_shot:${MAX}`, `thunder_spark:${MAX - 1}`]);
    expect(mutate(data, b, { hybrid: 'plasma', a: 'ember_shot', b: 'thunder_spark' })).toEqual([]);
    expect(show(b).slice(0, 2)).toEqual([`ember_shot:${MAX}`, `thunder_spark:${MAX - 1}`]);
  });
});
