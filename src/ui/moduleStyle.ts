/**
 * How a barrel module looks on the drawn gun (docs/VISUAL_PLAN.md, V5b): its colour and which
 * element auras its chamber gives off. Pure (no Phaser), so the mapping is unit tested; the gun
 * view turns auras into particles.
 *
 * Elements give off their own aura, hybrids the auras of both parents (Plasma = fire + lightning:
 * embers and arcs), grey modules a metal gleam. Higher levels give off more.
 */
import type { GameData } from '../data/types';
import { modDef } from '../systems/fusion';
import { hexColor } from './cardText';

export type ElementName = 'fire' | 'poison' | 'lightning' | 'frost';
export type AuraKind = 'flame' | 'drip' | 'arc' | 'frost' | 'gleam';

export const ELEMENT_AURA: Record<ElementName, AuraKind> = {
  fire: 'flame',
  poison: 'drip',
  lightning: 'arc',
  frost: 'frost',
};

/** Aura strength by level (I, II, III). */
const RATE_BY_LEVEL = [1, 1.6, 2.4] as const;

export interface ModuleStyle {
  /** The module's colour (0xRRGGBB). */
  color: number;
  /** Auras its chamber gives off, in a stable order. */
  aura: AuraKind[];
  /** Aura strength: 1 at level I, more at higher levels. */
  rate: number;
  /** The glow pulses (max level). */
  pulse: boolean;
}

export function moduleStyle(data: GameData, id: string, tier: number): ModuleStyle {
  const def = modDef(data, id);
  const aura: AuraKind[] =
    def.family === 'element'
      ? [ELEMENT_AURA[def.element]]
      : def.family === 'hybrid'
        ? def.parents.map((p) => ELEMENT_AURA[p])
        : ['gleam'];
  const level = Math.max(1, Math.min(RATE_BY_LEVEL.length, Math.round(tier)));
  return {
    color: hexColor(def.color),
    aura,
    rate: RATE_BY_LEVEL[level - 1]!,
    pulse: level >= data.config.slots.maxLevel,
  };
}
