/** Words for the village market's ware cards: what a level gives, and what is owned so far. */
import type { BuffDef } from '../data/types';
import { STAT_LABELS } from './cardText';

/** What `levels` levels of the buff give, e.g. "+10 max HP", "+6% move speed". */
export function buffAmountText(b: BuffDef, levels: number): string {
  if (b.stat === 'revives') return 'Revive once at 50% HP';
  if (b.stat === 'rerolls')
    return `+${b.perLevel * levels} reroll${b.perLevel * levels === 1 ? '' : 's'} per run`;
  const label = STAT_LABELS[b.stat] ?? b.stat;
  if (b.mode === 'mult') return `+${Math.round(b.perLevel * levels * 100)}% ${label}`;
  // Round away float noise (0.2 × 3 = 0.6000000000000001).
  return `+${Math.round(b.perLevel * levels * 100) / 100} ${label}`;
}

/** The card's "now" line: what the owned levels give, or that none are owned. */
export function buffOwnedText(b: BuffDef, level: number): string {
  return level > 0 ? `Now ${buffAmountText(b, level)}` : 'Not owned yet';
}
