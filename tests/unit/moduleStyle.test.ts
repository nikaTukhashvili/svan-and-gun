import { describe, expect, it } from 'vitest';
import { ELEMENT_AURA, moduleStyle } from '../../src/ui/moduleStyle';
import { loadGameData } from '../helpers/loadData';

const data = loadGameData();

describe('moduleStyle', () => {
  it('gives every module a colour and at least one aura', () => {
    for (const m of data.barrelMods) {
      const s = moduleStyle(data, m.id, 1);
      expect(s.aura.length, m.id).toBeGreaterThan(0);
      expect(s.color, m.id).toBe(parseInt(m.color.slice(1), 16));
    }
  });

  it('elements show their own aura, hybrids both parents, grey modules a gleam', () => {
    for (const m of data.barrelMods) {
      const { aura } = moduleStyle(data, m.id, 1);
      if (m.family === 'element') expect(aura).toEqual([ELEMENT_AURA[m.element]]);
      else if (m.family === 'hybrid') expect(aura).toEqual(m.parents.map((p) => ELEMENT_AURA[p]));
      else expect(aura).toEqual(['gleam']);
    }
  });

  it('gives off more at higher levels and pulses at the max level', () => {
    const max = data.config.slots.maxLevel;
    const rates = [1, 2, 3].map((t) => moduleStyle(data, 'ember_shot', t).rate);
    expect(rates[0]).toBeLessThan(rates[1]!);
    expect(rates[1]).toBeLessThan(rates[2]!);
    expect(moduleStyle(data, 'ember_shot', max).pulse).toBe(true);
    expect(moduleStyle(data, 'ember_shot', 1).pulse).toBe(false);
  });
});
