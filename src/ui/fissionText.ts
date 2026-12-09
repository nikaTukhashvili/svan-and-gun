/** Human-readable text for Fission upgrades (GDD: Fission): the banner and the build sheet. */
import type { GameData } from '../data/types';
import type { FissionUpgrade } from '../systems/fission';
import { itemName } from '../systems/items';
import { muzzleDef } from '../systems/muzzle';
import { modName, roman, STAT_LABELS } from './cardText';

/** Fission orb and banner colour (cosmetic). */
export const FISSION_COLOR = 0xd78bff;
export const FISSION_CSS = '#d78bff';

/** "Ember Shot III", "Quick Hands II", "Burka Lv 5 (+damage)". */
export function fissionLine(data: GameData, up: FissionUpgrade): string {
  switch (up.kind) {
    case 'module':
      return `${modName(data, up.id)} ${roman(up.tier)}`;
    case 'muzzle':
      return `${muzzleDef(data, up.id).name} ${roman(up.level)}`;
    case 'perk':
      return `${data.supportPerks.find((p) => p.id === up.id)!.name} ${roman(up.level)}`;
    case 'item': {
      const extra = up.extra ? ` (+${STAT_LABELS[up.extra.stat] ?? up.extra.stat})` : '';
      return `${itemName(data, up.id)} Lv ${up.level}${extra}`;
    }
  }
}

/** The banner shown when an orb is picked up. */
export function fissionBanner(data: GameData, ups: readonly FissionUpgrade[]): string {
  if (ups.length === 0) return 'Fission: nothing left to upgrade, scrap instead';
  return `FISSION ×${ups.length}\n${ups.map((u) => fissionLine(data, u)).join('  ·  ')}`;
}
