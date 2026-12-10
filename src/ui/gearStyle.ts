/**
 * How a piece of gear looks on the paper doll and in the chest strip (docs/VISUAL_PLAN.md, V5c):
 * its slot kind (which icon and body part), rarity colour, and the element aura an element piece
 * gives off (Ember Chokha: flames). Pure (no Phaser), so it is unit tested.
 */
import type { GameData, ItemSlotKind, Rarity } from '../data/types';
import { itemSlotKind, mainStat, rarityOf, type Item } from '../systems/items';
import { RARITY_COLORS } from './itemText';
import { ELEMENT_AURA, type AuraKind, type ElementName } from './moduleStyle';

export interface GearStyle {
  kind: ItemSlotKind;
  rarity: Rarity;
  /** Rarity colour (0xRRGGBB). */
  color: number;
  element: ElementName | null;
  aura: AuraKind[];
  /** Legendary: a slow golden shimmer. */
  glow: boolean;
}

export function gearStyle(data: GameData, item: Item): GearStyle {
  const rarity = rarityOf(data, item);
  const { effect } = mainStat(data, item);
  const element = effect.kind === 'element' ? effect.element : null;
  return {
    kind: itemSlotKind(data, item.id),
    rarity,
    color: RARITY_COLORS[rarity],
    element,
    aura: element ? [ELEMENT_AURA[element]] : [],
    glow: rarity === 'legendary',
  };
}
