import { describe, expect, it } from 'vitest';
import { DamageLog } from '../../src/systems/damageLog';
import { damageLines, damageSourceLabel } from '../../src/ui/damageText';

describe('DamageLog', () => {
  it('sums damage per source and sorts the breakdown biggest first', () => {
    const log = new DamageLog();
    log.add('gun', 30);
    log.add('burn', 50);
    log.add('gun', 20);
    log.add('grenade', 0); // nothing dealt: ignored
    expect(log.total).toBe(100);
    expect(log.breakdown()).toEqual([
      { source: 'gun', amount: 50, share: 0.5 },
      { source: 'burn', amount: 50, share: 0.5 },
    ]);
  });

  it('is empty before the first hit', () => {
    expect(new DamageLog().breakdown()).toEqual([]);
  });
});

describe('damage text', () => {
  it('the gun shows by name; other sources by what they are', () => {
    expect(damageSourceLabel('gun', 'Long Gun')).toBe('Long Gun');
    expect(damageSourceLabel('shard', 'Long Gun')).toBe('Split Shot shards');
  });

  it('one line per source; past the limit the rest is summed into one line', () => {
    const log = new DamageLog();
    log.add('gun', 40);
    log.add('burn', 30);
    log.add('poison', 20);
    log.add('powder', 10);
    expect(damageLines(log.breakdown(), 'Scrap SMG', 3)).toEqual([
      ' 40%  Scrap SMG',
      ' 30%  Burn',
      ' 30%  everything else',
    ]);
    expect(damageLines(log.breakdown(), 'Scrap SMG')).toHaveLength(4);
  });
});
