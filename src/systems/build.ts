/**
 * The gun build for one run: the barrel (GDD: Barrel) and the muzzle (GDD: Muzzle), plus the
 * level-up card draw that changes them. Support perks live on the run; run stats come from items
 * (systems/items.ts), not cards.
 *
 * One rule for every gun part: a card for something the player owns upgrades it (+1 level, up to
 * config.slots.maxLevel); a maxed thing is never offered. CardDraw builds the list of VALID cards
 * first and only then picks (TDD: CardDraw algorithm):
 * - element and grey modules: a new one, or an upgrade of the one in the barrel (weighs
 *   cards.upgradesOwnedMult times more);
 * - hybrids: only as upgrades of one the barrel holds (they are made by a Mutation);
 * - Mutation: one card per possible pair of maxed elements, naming its hybrid;
 * - muzzle pieces: like modules (new, or an upgrade of the fitted one);
 * - support perks below their last level.
 *
 * Random upgrades to what the player owns come from Fission orbs (systems/fission.ts), not cards.
 */
import type { RNG } from '../core/rng';
import type { CardType, GameData, GunDef, ModFamily } from '../data/types';
import {
  maxLevel,
  mutate,
  mutationOptions,
  place,
  upgradesOwned,
  ownedIndex,
  type FusionEvent,
} from './fusion';
import { placeMuzzle, type MuzzleSlot } from './muzzle';

export interface ModSlot {
  id: string;
  /** Level, 1..config.slots.maxLevel (called tier in code for history). */
  tier: number;
}

export interface RunBuild {
  barrel: (ModSlot | null)[];
  /** Muzzle slots at the end of the barrel; every fitted piece applies to every shot. */
  muzzle: (MuzzleSlot | null)[];
}

/** Support perk id → level taken (1..its number of levels). */
export type SupportLevels = Record<string, number>;

export type Card =
  /** A module. `upgrades`: the barrel holds it, so the card raises it a level (no slot needed). */
  | { type: 'module'; modId: string; family: ModFamily; upgrades: boolean }
  /** Mutation: elements `a` and `b` (both maxed) become `hybrid`. */
  | { type: 'mutation'; hybrid: string; a: string; b: string }
  | { type: 'supportPerk'; perkId: string; toLevel: number }
  /** A muzzle piece. `owned`: it is fitted, so the card raises it a level (no slot needed). */
  | { type: 'muzzle'; muzzleId: string; owned: boolean };

/** What a picked card changes on the run. */
export interface BuildTarget {
  build: RunBuild;
  support: SupportLevels;
}

export function createBuild(barrelSlots = 8, muzzleSlots = 3): RunBuild {
  return {
    barrel: Array.from({ length: barrelSlots }, () => null),
    muzzle: Array.from({ length: muzzleSlots }, () => null),
  };
}

export function buildForGun(gun: GunDef): RunBuild {
  return createBuild(gun.barrel.slots, gun.muzzleSlots);
}

/** Support perks the gun starts every run with (Double Barrel: Grenade Mag level 1). */
export function startingSupport(gun: GunDef): SupportLevels {
  return { ...(gun.startingSupport ?? {}) };
}

/** The card's type for weights and paths (module cards by family). */
export function cardType(card: Card): CardType {
  switch (card.type) {
    case 'module':
      return card.family;
    case 'mutation':
    case 'supportPerk':
    case 'muzzle':
      return card.type;
  }
}

/** Which level-up path a card belongs to (cards.json > paths). */
export function pathOf(data: GameData, card: Card): string {
  const type = cardType(card);
  const path = data.cards.paths.find((p) => p.types.includes(type));
  if (!path) throw new Error(`Card type "${type}" is in no path`);
  return path.id;
}

/** A stable key: two cards with the same key are the same offer. */
export function cardKey(c: Card): string {
  switch (c.type) {
    case 'module':
      return `mod:${c.modId}`;
    case 'supportPerk':
      return `support:${c.perkId}`;
    case 'muzzle':
      return `muzzle:${c.muzzleId}`;
    case 'mutation':
      return `mutation:${c.hybrid}`;
  }
}

/** Does this card need the player to pick a slot? Only a new module or muzzle piece does. */
export function needsSlot(card: Card): boolean {
  return (card.type === 'module' && !card.upgrades) || (card.type === 'muzzle' && !card.owned);
}

/**
 * Every valid card, with its weight. typeWeights are per TYPE and shared by that type's cards; a
 * card that upgrades something owned weighs cards.upgradesOwnedMult times more.
 */
export function candidateCards(
  data: GameData,
  build: RunBuild,
  support: SupportLevels = {},
): [Card, number][] {
  const w = data.cards.typeWeights;
  const mult = data.cards.upgradesOwnedMult;
  const max = maxLevel(data);
  const out: [Card, number][] = [];
  for (const family of ['element', 'grey', 'hybrid'] as const) {
    const offers = data.barrelMods.flatMap((def) => {
      if (def.family !== family) return [];
      const owned = ownedIndex(build, def.id) >= 0;
      const upgrades = upgradesOwned(data, build, def.id);
      if (owned && !upgrades) return []; // maxed
      if (family === 'hybrid' && !owned) return []; // hybrids are made, never found
      return [{ type: 'module' as const, modId: def.id, family, upgrades }];
    });
    for (const c of offers) out.push([c, (w[family] / offers.length) * (c.upgrades ? mult : 1)]);
  }
  const mutations = mutationOptions(data, build);
  for (const m of mutations) out.push([{ type: 'mutation', ...m }, w.mutation / mutations.length]);

  const pieces = data.muzzles.pieces.flatMap((m) => {
    const fitted = build.muzzle.find((s) => s?.id === m.id);
    if (fitted && fitted.level >= max) return [];
    return [{ type: 'muzzle' as const, muzzleId: m.id, owned: !!fitted }];
  });
  for (const c of pieces) out.push([c, (w.muzzle / pieces.length) * (c.owned ? mult : 1)]);

  const perks = data.supportPerks.filter((p) => (support[p.id] ?? 0) < p.levels.length);
  for (const p of perks)
    out.push([
      { type: 'supportPerk', perkId: p.id, toLevel: (support[p.id] ?? 0) + 1 },
      w.supportPerk / perks.length,
    ]);
  return out;
}

/** Paths that have at least one valid card right now (a path with nothing to offer is skipped). */
export function openPaths(data: GameData, build: RunBuild, support: SupportLevels = {}): string[] {
  const pool = candidateCards(data, build, support);
  return data.cards.paths.filter((p) => pool.some(([c]) => pathOf(data, c) === p.id)).map((p) => p.id);
}

/**
 * Draw `count` distinct valid cards (TDD: CardDraw). With `path`, only that path's card types
 * (cards.json > paths) are in the pool.
 */
export function drawCards(
  data: GameData,
  build: RunBuild,
  rng: RNG,
  support: SupportLevels = {},
  count = data.cards.cardsPerLevelUp,
  path: string | null = null,
): Card[] {
  let pool: [Card, number][] = [...candidateCards(data, build, support)];
  if (path !== null) pool = pool.filter(([c]) => pathOf(data, c) === path);

  const hand: Card[] = [];
  while (hand.length < count && pool.length > 0) {
    const picked = rng.weighted(pool.map((entry, i) => [i, entry[1]] as const));
    hand.push(pool[picked]![0]);
    pool.splice(picked, 1);
  }
  return hand;
}

/**
 * Apply a picked card. A new module or muzzle piece needs `slot` (see needsSlot); an upgrade card
 * finds what it upgrades by itself. Returns what happened in the barrel (empty for other cards).
 */
export function applyCard(data: GameData, target: BuildTarget, card: Card, slot?: number): FusionEvent[] {
  const { build } = target;
  switch (card.type) {
    case 'mutation':
      return mutate(data, build, card);
    case 'module': {
      const at = slot ?? ownedIndex(build, card.modId);
      if (at < 0) throw new Error('A new module card needs a slot');
      return place(data, build, at, { id: card.modId, tier: 1 });
    }
    case 'muzzle': {
      const at = slot ?? build.muzzle.findIndex((s) => s?.id === card.muzzleId);
      if (at < 0) throw new Error('A new muzzle card needs a muzzle slot');
      placeMuzzle(build.muzzle, at, card.muzzleId, maxLevel(data));
      return [];
    }
    case 'supportPerk':
      target.support[card.perkId] = card.toLevel;
      return [];
  }
}

/** Put a module in a slot directly, exactly as given (Training Ground). `null` empties it. */
export function setSlot(build: RunBuild, index: number, slot: ModSlot | null): void {
  if (index < 0 || index >= build.barrel.length) throw new Error(`No barrel slot ${index}`);
  build.barrel[index] = slot ? { id: slot.id, tier: slot.tier } : null;
}

/** Is this card a valid offer for this build? For tests. */
export function isCardValid(
  data: GameData,
  build: RunBuild,
  card: Card,
  support: SupportLevels = {},
): boolean {
  return candidateCards(data, build, support).some(
    ([c]) => cardKey(c) === cardKey(card) && JSON.stringify(c) === JSON.stringify(card),
  );
}
