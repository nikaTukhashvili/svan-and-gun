import { describe, expect, it } from 'vitest';
import { RNG } from '../../src/core/rng';
import {
  applyCard,
  candidateCards,
  cardKey,
  cardType,
  createBuild,
  drawCards,
  isCardValid,
  needsSlot,
  openPaths,
  pathOf,
  type BuildTarget,
  type Card,
} from '../../src/systems/build';
import { loadGameData } from '../helpers/loadData';

const data = loadGameData();
const MAX = data.config.slots.maxLevel;
const target = (slots = 8): BuildTarget => ({
  build: createBuild(slots),
  support: {},
});

describe('card draw never offers an invalid card (property test over many seeds)', () => {
  it('holds for 300 simulated runs of 25 level-ups each', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rng = new RNG(seed);
      const t = target(8);
      for (let level = 2; level <= 26; level++) {
        const hand = drawCards(data, t.build, rng, t.support);
        expect(hand.length).toBeGreaterThan(0);
        expect(new Set(hand.map(cardKey)).size).toBe(hand.length); // distinct
        for (const c of hand)
          expect(isCardValid(data, t.build, c, t.support), `seed ${seed} level ${level} ${cardKey(c)}`).toBe(
            true,
          );

        // Pick one at random; a new module or piece goes in a random slot, like a player would.
        const card = rng.pick(hand);
        const slot = !needsSlot(card)
          ? undefined
          : card.type === 'muzzle'
            ? rng.int(0, t.build.muzzle.length - 1)
            : rng.int(0, t.build.barrel.length - 1);
        applyCard(data, t, card, slot);

        // One max level for everything, and never two of the same module or piece.
        for (const s of t.build.barrel) if (s) expect(s.tier).toBeGreaterThanOrEqual(1);
        for (const s of t.build.barrel) if (s) expect(s.tier).toBeLessThanOrEqual(MAX);
        for (const s of t.build.muzzle) if (s) expect(s.level).toBeLessThanOrEqual(MAX);
        const ids = t.build.barrel.flatMap((s) => (s ? [s.id] : []));
        expect(new Set(ids).size).toBe(ids.length);
        const pieces = t.build.muzzle.flatMap((s) => (s ? [s.id] : []));
        expect(new Set(pieces).size).toBe(pieces.length);
        for (const p of data.supportPerks) expect(t.support[p.id] ?? 0).toBeLessThanOrEqual(p.levels.length);
      }
    }
  });
});

describe('module cards', () => {
  it('a hybrid is never a new card; once owned, its card upgrades it', () => {
    const ids = (build = createBuild()) =>
      candidateCards(data, build).flatMap(([c]) => (c.type === 'module' ? [c.modId] : []));
    expect(ids()).toContain('ember_shot');
    expect(ids()).toContain('split_shot');
    expect(ids()).not.toContain('plasma');
    const build = createBuild();
    build.barrel[2] = { id: 'plasma', tier: 1 };
    const card = candidateCards(data, build).find(([c]) => c.type === 'module' && c.modId === 'plasma')![0];
    expect(card).toEqual({ type: 'module', modId: 'plasma', family: 'hybrid', upgrades: true });
    expect(pathOf(data, card)).toBe('gods');
  });

  it('a module the barrel holds: its card is an upgrade and weighs more; maxed, it is not offered', () => {
    const build = createBuild();
    build.barrel[0] = { id: 'split_shot', tier: 2 };
    const cards = candidateCards(data, build);
    const find = (id: string) => cards.find(([c]) => c.type === 'module' && c.modId === id);
    const [split, splitW] = find('split_shot')!;
    const [rico, ricoW] = find('ricochet')!;
    expect(split.type === 'module' && split.upgrades).toBe(true);
    expect(rico.type === 'module' && rico.upgrades).toBe(false);
    expect(splitW / ricoW).toBeCloseTo(data.cards.upgradesOwnedMult);
    build.barrel[0] = { id: 'split_shot', tier: MAX };
    expect(candidateCards(data, build).some(([c]) => c.type === 'module' && c.modId === 'split_shot')).toBe(
      false,
    );
  });

  it('a new module card needs a slot; an upgrade card finds its module by itself', () => {
    const t = target();
    const fresh: Card = { type: 'module', modId: 'ember_shot', family: 'element', upgrades: false };
    expect(needsSlot(fresh)).toBe(true);
    expect(() => applyCard(data, t, fresh)).toThrow();
    applyCard(data, t, fresh, 4);
    const up: Card = { ...fresh, upgrades: true };
    expect(needsSlot(up)).toBe(false);
    const events = applyCard(data, t, up);
    expect(events[0]).toMatchObject({ kind: 'upgrade', at: 4 });
    expect(t.build.barrel[4]).toEqual({ id: 'ember_shot', tier: 2 });
  });

  it('Mutation cards: one per pair of maxed elements (anywhere), naming the hybrid; apply on pick', () => {
    const t = target();
    t.build.barrel[0] = { id: 'ember_shot', tier: MAX };
    t.build.barrel[5] = { id: 'thunder_spark', tier: MAX - 1 };
    const muts = () => candidateCards(data, t.build).flatMap(([c]) => (c.type === 'mutation' ? [c] : []));
    expect(muts()).toEqual([]);
    t.build.barrel[5]!.tier = MAX;
    const [card] = muts();
    expect(card).toEqual({ type: 'mutation', hybrid: 'plasma', a: 'ember_shot', b: 'thunder_spark' });
    expect(pathOf(data, card!)).toBe('gods');
    expect(needsSlot(card!)).toBe(false);
    applyCard(data, t, card!);
    expect(t.build.barrel[0]).toEqual({ id: 'plasma', tier: 1 });
    expect(t.build.barrel[5]).toBeNull();
    expect(isCardValid(data, t.build, card!)).toBe(false);
  });
});

describe('support perks', () => {
  it('a support perk goes up a level each time and stops being offered at its max', () => {
    const t = target();
    const perk = data.supportPerks[0]!;
    expect(perk.levels.length).toBe(MAX);
    for (let lv = 1; lv <= perk.levels.length; lv++) {
      const card = candidateCards(data, t.build, t.support).find(
        ([c]) => c.type === 'supportPerk' && c.perkId === perk.id,
      );
      expect(card?.[0]).toEqual({ type: 'supportPerk', perkId: perk.id, toLevel: lv });
      applyCard(data, t, card![0]);
    }
    expect(t.support[perk.id]).toBe(perk.levels.length);
    expect(
      candidateCards(data, t.build, t.support).some(
        ([c]) => c.type === 'supportPerk' && c.perkId === perk.id,
      ),
    ).toBe(false);
  });

  it('support perks are a real option: a good share of Gunsmith hands include one', () => {
    const rng = new RNG(11);
    let withPerk = 0;
    for (let i = 0; i < 400; i++) {
      const hand = drawCards(data, createBuild(), rng, {}, undefined, 'gunsmith');
      if (hand.some((c) => c.type === 'supportPerk')) withPerk++;
    }
    expect(withPerk / 400).toBeGreaterThan(0.4);
  });

  it('there are no run stat or Core Tier cards: run stats come from items', () => {
    const rng = new RNG(4);
    for (let i = 0; i < 200; i++)
      for (const c of drawCards(data, createBuild(), rng))
        expect(['module', 'mutation', 'supportPerk', 'muzzle']).toContain(c.type);
  });
});

describe('level-up paths', () => {
  const pathTypes = (id: string) => data.cards.paths.find((p) => p.id === id)!.types as readonly string[];

  it('Favor of the Gods: what happens on a hit; Gunsmith: the shape of the shot and handling', () => {
    expect([...pathTypes('gods')].sort()).toEqual(['element', 'grey', 'hybrid', 'mutation']);
    expect([...pathTypes('gunsmith')].sort()).toEqual(['muzzle', 'supportPerk']);
  });

  it('a hand drawn from a path only has that path’s cards (over many seeds)', () => {
    for (const path of data.cards.paths) {
      for (let seed = 1; seed <= 100; seed++) {
        const t = target();
        const hand = drawCards(data, t.build, new RNG(seed), t.support, 3, path.id);
        expect(hand).toHaveLength(3);
        for (const c of hand) expect(pathOf(data, c), `${path.id} seed ${seed}`).toBe(path.id);
      }
    }
  });

  it('every card type maps to a path', () => {
    const t = target();
    const all = drawCards(data, t.build, new RNG(1), t.support, 999);
    const types = new Set(all.map(cardType));
    for (const type of types) expect(data.cards.paths.some((p) => p.types.includes(type))).toBe(true);
  });

  it('a path with nothing left to offer is skipped', () => {
    const t = target();
    expect(openPaths(data, t.build, t.support).sort()).toEqual(['gods', 'gunsmith']);
    for (const p of data.supportPerks) t.support[p.id] = p.levels.length;
    t.build.muzzle = data.muzzles.pieces.slice(0, 3).map((m) => ({ id: m.id, level: MAX }));
    // Muzzle pieces not fitted are still new cards, so Gunsmith stays open.
    expect(openPaths(data, t.build, t.support)).toContain('gunsmith');
  });
});
