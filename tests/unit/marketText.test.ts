import { describe, expect, it } from 'vitest';
import type { BuffDef } from '../../src/data/types';
import { buffAmountText, buffOwnedText } from '../../src/ui/marketText';

const buff = (over: Partial<BuffDef>): BuffDef =>
  ({
    id: 'x',
    name: 'X',
    stat: 'maxHp',
    mode: 'add',
    perLevel: 10,
    maxLevel: 5,
    baseCost: 10,
    costGrowth: 1.5,
    ...over,
  }) as BuffDef;

describe('market text', () => {
  it('adds flat amounts and rounds float noise', () => {
    expect(buffAmountText(buff({}), 2)).toBe('+20 max HP');
    expect(buffAmountText(buff({ stat: 'hpRegen', perLevel: 0.2 }), 3)).toBe('+0.6 HP regen per second');
  });

  it('shows multipliers as percent', () => {
    expect(buffAmountText(buff({ stat: 'moveSpeed', mode: 'mult', perLevel: 0.03 }), 2)).toBe(
      '+6% move speed',
    );
  });

  it('words rerolls and the revive', () => {
    expect(buffAmountText(buff({ stat: 'rerolls', perLevel: 1 }), 1)).toBe('+1 reroll per run');
    expect(buffAmountText(buff({ stat: 'rerolls', perLevel: 1 }), 3)).toBe('+3 rerolls per run');
    expect(buffAmountText(buff({ stat: 'revives', perLevel: 1 }), 1)).toBe('Revive once at 50% HP');
  });

  it('says when nothing is owned', () => {
    expect(buffOwnedText(buff({}), 0)).toBe('Not owned yet');
    expect(buffOwnedText(buff({}), 1)).toBe('Now +10 max HP');
  });
});
