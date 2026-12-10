import { describe, expect, it } from 'vitest';
import { RARITY_COLORS } from '../../src/ui/itemText';
import { gearStyle } from '../../src/ui/gearStyle';
import { ELEMENT_AURA } from '../../src/ui/moduleStyle';
import { loadGameData } from '../helpers/loadData';

const data = loadGameData();
const item = (id: string, level = 1) => ({ id, level, extras: [] });

describe('gearStyle', () => {
  it('maps every theme and legendary to its slot kind and rarity colour', () => {
    for (const def of [...data.items.themes, ...data.items.legendaries]) {
      const s = gearStyle(data, item(def.id));
      expect(s.kind, def.id).toBe(def.slot);
      expect(s.color, def.id).toBe(RARITY_COLORS[s.rarity]);
    }
  });

  it('element gear gives off its element; other gear gives off nothing', () => {
    for (const t of data.items.themes) {
      const s = gearStyle(data, item(t.id));
      if (t.effect.kind === 'element') {
        expect(s.element).toBe(t.effect.element);
        expect(s.aura).toEqual([ELEMENT_AURA[t.effect.element]]);
      } else expect(s.aura).toEqual([]);
    }
  });

  it('only legendaries glow', () => {
    for (const l of data.items.legendaries) expect(gearStyle(data, item(l.id)).glow).toBe(true);
    for (const t of data.items.themes) expect(gearStyle(data, item(t.id, 9)).glow).toBe(false);
  });
});
