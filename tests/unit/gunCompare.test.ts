import { describe, expect, it } from 'vitest';
import { BAR_SEGMENTS, gunBars, gunStatRows } from '../../src/ui/gunCompare';
import { loadGameData } from '../helpers/loadData';

describe('gun compare', () => {
  const guns = loadGameData().guns;

  it('the best gun on a measure fills the bar, every gun shows at least one segment', () => {
    for (const label of ['Power', 'Fire rate', 'Range']) {
      const fills = guns.map((g) => gunBars(g, guns).find((b) => b.label === label)!.filled);
      expect(Math.max(...fills)).toBe(BAR_SEGMENTS);
      expect(fills.every((f) => f >= 1 && f <= BAR_SEGMENTS)).toBe(true);
    }
  });

  it('the SMG fires fastest and the Long Gun reaches furthest', () => {
    const bar = (id: string, label: string) =>
      gunBars(
        guns.find((g) => g.id === id)!,
        guns,
      ).find((b) => b.label === label)!.filled;
    expect(bar('scrap_smg', 'Fire rate')).toBe(BAR_SEGMENTS);
    expect(bar('long_gun', 'Range')).toBe(BAR_SEGMENTS);
  });

  it('the stats table has a cell per gun on every row, pellets shown on damage', () => {
    const rows = gunStatRows(guns);
    expect(rows.every((r) => r.cells.length === guns.length)).toBe(true);
    const i = guns.findIndex((g) => g.pellets > 1);
    expect(rows[0]!.cells[i]).toContain('×');
  });
});
