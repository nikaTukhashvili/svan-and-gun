/**
 * Human-readable text for level-up cards and barrel slots. Module descriptions come from the data
 * files, with {param} placeholders filled from the level's numbers. Every gun part shows its level
 * the same way: a roman numeral, and "MAX" at config.slots.maxLevel.
 */
import type { CardPathDef, CardType, GameData, GunDef } from '../data/types';
import type { Card, ModSlot, RunBuild } from '../systems/build';
import { hybridOf, maxLevel, maxTier, modDef, tierParams, type FusionEvent } from '../systems/fusion';
import type { BarrelLayout } from '../systems/modPipeline';
import {
  isUpside,
  MUZZLE_STATS,
  muzzleDef,
  muzzleStats,
  type MuzzleEvent,
  type MuzzleSlot,
  type MuzzleStatKey,
  type MuzzleTotals,
} from '../systems/muzzle';

export interface CardText {
  label: string;
  name: string;
  body: string;
  /** Border colour as a number. */
  color: number;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const roman = (n: number): string => ROMAN[n] ?? String(n);

const SUPPORT_COLOR = 0x5fc46a;
export const MUTATION_COLOR = 0xf2d23a;
const FAMILY_LABEL = {
  element: 'ELEMENT',
  hybrid: 'HYBRID',
  grey: 'BARREL MODULE',
} as const;

export const hexColor = (css: string): number => parseInt(css.slice(1), 16);

export function fillTemplate(template: string, params: Record<string, number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = params[k];
    if (v === undefined) return `{${k}}`;
    return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100);
  });
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function modName(data: GameData, id: string): string {
  return modDef(data, id).name;
}

export function modColor(data: GameData, id: string): number {
  return hexColor(modDef(data, id).color);
}

/** A module's description at a level. */
export function modDescription(data: GameData, id: string, tier = 1): string {
  const def = modDef(data, id);
  return fillTemplate(def.description, tierParams(def, tier) as Record<string, number>);
}

/** Level as shown everywhere for gun parts: "II", or "III MAX" at the max level. */
export const levelText = (data: GameData, level: number): string =>
  level >= maxLevel(data) ? `${roman(level)} MAX` : roman(level);

/** "Ember Shot II", "Plasma III MAX", or "empty". */
export function slotLabel(data: GameData, slot: ModSlot | null): string {
  if (!slot) return 'empty';
  return `${modDef(data, slot.id).name} ${levelText(data, slot.tier)}`;
}

/** Level text under a module on the level-up screen: "II", "III MAX". */
export function tierText(data: GameData, slot: ModSlot): string {
  return levelText(data, Math.min(slot.tier, maxTier(data, slot.id)));
}

/** How this module grows, for the card body. */
function growthText(data: GameData, modId: string): string {
  const def = modDef(data, modId);
  const max = roman(maxLevel(data));
  if (def.family !== 'element') return `Its next card upgrades it (max ${max}).`;
  const hybrids = data.barrelMods
    .filter((m) => m.family === 'element' && m.id !== def.id)
    .flatMap((m) => {
      const h = hybridOf(data, def.id, m.id);
      return h ? [modName(data, h)] : [];
    });
  return `Its next card upgrades it (max ${max}). At ${max}, a Mutation turns it and another maxed element into ${hybrids.join(', ')}.`;
}

const MUZZLE_LABEL: Record<MuzzleStatKey, (v: number) => string> = {
  bullets: (v) => `${sign(v)}${Math.abs(v)} bullet${Math.abs(v) === 1 ? '' : 's'}`,
  spreadDeg: (v) => `${sign(v)}${round1(Math.abs(v))}° spread`,
  spreadPct: (v) => `${sign(v)}${pct(Math.abs(v))} spread`,
  rangePct: (v) => `${sign(v)}${pct(Math.abs(v))} range`,
  damagePct: (v) => `${sign(v)}${pct(Math.abs(v))} damage`,
  fireRatePct: (v) => `${sign(v)}${pct(Math.abs(v))} fire rate`,
  bulletSpeedPct: (v) => `${sign(v)}${pct(Math.abs(v))} bullet speed`,
  critChance: (v) => `${sign(v)}${pct(Math.abs(v))} crit chance`,
};
const sign = (v: number) => (v < 0 ? '−' : '+');
const round1 = (v: number) => Math.round(v * 10) / 10;

export const muzzleName = (data: GameData, id: string): string => muzzleDef(data, id).name;
export const muzzleColor = (data: GameData, id: string): number => hexColor(muzzleDef(data, id).color);
export const muzzleLabel = (data: GameData, s: MuzzleSlot | null): string =>
  s ? `${muzzleName(data, s.id)} ${levelText(data, s.level)}` : 'empty';

/** Upsides and downsides of a set of muzzle numbers, e.g. ["+1 bullet"], ["+8° spread", "−15% range"]. */
export function muzzleEffects(t: MuzzleTotals): { up: string[]; down: string[] } {
  const up: string[] = [];
  const down: string[] = [];
  for (const k of MUZZLE_STATS) {
    const v = t[k];
    if (Math.abs(v) < 1e-9) continue;
    (isUpside(k, v) ? up : down).push(MUZZLE_LABEL[k](v));
  }
  return { up, down };
}

/** One muzzle piece at a level: "▲ +1 bullet   ▼ +8° spread, −15% range". */
export function muzzleDescription(data: GameData, id: string, level = 1): string {
  const { up, down } = muzzleEffects(muzzleStats(muzzleDef(data, id), level));
  return [up.length ? `▲ ${up.join(', ')}` : '', down.length ? `▼ ${down.join(', ')}` : '']
    .filter(Boolean)
    .join('   ');
}

/** One line for what dropping a muzzle card will do. */
export function describeMuzzleEvent(data: GameData, ev: MuzzleEvent): string {
  if (ev.kind === 'fit') return `Fit ${muzzleLabel(data, ev.piece)}`;
  if (ev.kind === 'upgrade')
    return `Upgrade → ${muzzleLabel(data, ev.piece).toUpperCase()}: ${muzzleDescription(data, ev.piece.id, ev.piece.level)}`;
  return `Replace ${muzzleLabel(data, ev.old)} with ${muzzleLabel(data, ev.by)}`;
}

/**
 * Text for a card. `build` (optional) lets an upgrade card show the level it leads to and its
 * numbers there; without it, upgrade cards show level-1 numbers.
 */
export function describeCard(data: GameData, card: Card, build?: Readonly<RunBuild>): CardText {
  /** The level an upgrade card leads to (one above the owned one), or null without a build. */
  const ownedLevel = (id: string, muzzle: boolean): number | null => {
    const owned = muzzle
      ? build?.muzzle.find((s) => s?.id === id)?.level
      : build?.barrel.find((s) => s?.id === id)?.tier;
    return owned === undefined ? null : owned + 1;
  };
  switch (card.type) {
    case 'mutation': {
      const def = modDef(data, card.hybrid);
      return {
        label: 'MUTATION',
        name: def.name,
        body:
          `${modName(data, card.a)} ${roman(maxLevel(data))} + ${modName(data, card.b)} ${roman(maxLevel(data))} ` +
          `become ${def.name} I, and a slot frees up.\n\n${modDescription(data, card.hybrid, 1)}\n\n` +
          `Its next cards upgrade it (max ${roman(maxLevel(data))}).`,
        color: hexColor(def.color),
      };
    }
    case 'muzzle': {
      const def = muzzleDef(data, card.muzzleId);
      const level = card.owned ? (ownedLevel(card.muzzleId, true) ?? 1) : 1;
      const { up, down } = muzzleEffects(muzzleStats(def, level));
      return {
        label: card.owned ? `MUZZLE · UPGRADE → ${levelText(data, level)}` : 'NEW MUZZLE',
        name: def.name,
        body:
          `▲ ${up.join('\n▲ ')}\n▼ ${down.join('\n▼ ')}\n\n` +
          `Stacks with your other muzzle pieces. Its next card upgrades it (max ${roman(maxLevel(data))}).`,
        color: hexColor(def.color),
      };
    }
    case 'module': {
      const def = modDef(data, card.modId);
      const level = card.upgrades ? (ownedLevel(card.modId, false) ?? 1) : 1;
      return {
        label: card.upgrades
          ? `${FAMILY_LABEL[def.family]} · UPGRADE → ${levelText(data, level)}`
          : `NEW ${FAMILY_LABEL[def.family]}`,
        name: def.name,
        body: `${modDescription(data, card.modId, level)}\n\n${growthText(data, card.modId)}`,
        color: hexColor(def.color),
      };
    }
    case 'supportPerk': {
      const def = data.supportPerks.find((p) => p.id === card.perkId)!;
      const params = def.levels[card.toLevel - 1] as Record<string, number>;
      return {
        label:
          card.toLevel > 1 ? `MAGAZINE · UPGRADE → ${levelText(data, card.toLevel)}` : 'NEW MAGAZINE WORK',
        name: def.name,
        body: fillTemplate(def.description, params),
        color: SUPPORT_COLOR,
      };
    }
  }
}

/** What a level-up path offers, one line per card type (path choice screen). */
export function pathContents(data: GameData, path: CardPathDef): string[] {
  /** "A, B and 4 more" keeps a long list on one line. */
  const few = (names: string[], n = 2) =>
    names.length <= n + 1 ? names.join(', ') : `${names.slice(0, n).join(', ')} and ${names.length - n} more`;
  const names = (family: string) => data.barrelMods.filter((m) => m.family === family).map((m) => m.name);
  const line: Record<CardType, () => string> = {
    element: () => `Elements: ${few(names('element'), 4)}`,
    hybrid: () => 'Hybrids you own: upgrades',
    grey: () => `Barrel modules: ${few(names('grey'), 3)}`,
    muzzle: () => 'Muzzle pieces: trade-offs that stack',
    supportPerk: () => `Magazine work: ${few(data.supportPerks.map((p) => p.name))}`,
    mutation: () => 'Mutation: two maxed elements → their hybrid',
  };
  return path.types.map((t) => line[t]());
}

/** One line for what placing will do (level-up preview). */
export function describeEvents(data: GameData, events: readonly FusionEvent[]): string {
  const parts: string[] = [];
  for (const ev of events) {
    if (ev.kind === 'place') parts.push(`Place ${slotLabel(data, ev.mod)}`);
    else if (ev.kind === 'replace')
      parts.push(`Replace ${slotLabel(data, ev.old)} with ${slotLabel(data, ev.by)}`);
    else if (ev.kind === 'upgrade') parts.push(`Upgrade → ${slotLabel(data, ev.result).toUpperCase()}`);
    else
      parts.push(
        `Mutate ${slotLabel(data, ev.a)} + ${slotLabel(data, ev.b)} → ${slotLabel(data, ev.result).toUpperCase()}`,
      );
  }
  return parts.join('   ·   ');
}

export const STAT_LABELS: Record<string, string> = {
  maxHp: 'max HP',
  defence: 'defence',
  moveSpeed: 'move speed',
  fireRate: 'fire rate',
  bulletSpeed: 'bullet speed and range',
  damage: 'damage',
  reloadSpeed: 'reload speed',
  pickupRadius: 'pickup radius',
  hpRegen: 'HP regen per second',
  scrapGain: 'scrap gain',
};

/** Tag over a barrel slot: CRIT CHAMBER ×n, or null. */
export function barrelSlotTag(layout: BarrelLayout, i: number): string | null {
  if (i === layout.slots - 1 && layout.critChamberMult > 0) return `CRIT CHAMBER ×${layout.critChamberMult}`;
  return null;
}

/** One line describing what sets a gun apart (gun select). */
export function gunTwistText(data: GameData, gun: GunDef): string {
  const b = gun.barrel;
  const perks = Object.keys(gun.startingSupport ?? {}).map(
    (id) => data.supportPerks.find((p) => p.id === id)?.name ?? id,
  );
  if (perks.length > 0) return `Starts with ${perks.join(' and ')}`;
  if (b.critChamberMult > 0) return `Crit chamber: last slot works only on crits, ×${b.critChamberMult}`;
  return `${gun.muzzleSlots} muzzle slots: stack trade-offs on every shot`;
}
