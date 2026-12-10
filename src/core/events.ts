/**
 * The event catalog from the Technical Design Document. Add new events here first.
 */
export type RunResult = 'victory' | 'defeat';

/**
 * Where a hit on an enemy came from (damage breakdown on the results screen and build sheet).
 * gun: the trigger's own bullets (pierce included); shard: Split Shot; ricochet: a bounced bullet;
 * lightning: chains (Thunder Spark and its hybrids); burn / poison: status ticks; ignite: Ember
 * Shot's burst at max burn stacks; burst: Brimstone and Steam bursts; grenade: Grenade Mag; powder: powder barrels; other: debug and tests.
 */
export type DamageSource =
  | 'gun'
  | 'shard'
  | 'ricochet'
  | 'lightning'
  | 'burn'
  | 'poison'
  | 'ignite'
  | 'burst'
  | 'grenade'
  | 'powder'
  | 'other';

/** What an enemy was suffering from when it died (the death effect shows it). */
export type DeathStatus = 'frozen' | 'burning' | 'poisoned' | null;

export interface GameEvents {
  'player:damaged': { amount: number; hpLeft: number };
  'player:levelUp': { level: number };
  /** Second Wind saved the player from death. */
  'player:revived': { hpLeft: number };
  'player:scrap': { scrap: number; toNext: number };
  /** A dash started, in this direction (unit vector). */
  'player:dashed': { dirX: number; dirY: number };
  'weapon:fired': { ammo: number; magSize: number };
  /** Reload started (R pressed or magazine emptied). */
  'weapon:reload': { ammo: number; magSize: number };
  /** Reload finished; the magazine is full. */
  'weapon:reloaded': { ammo: number; magSize: number };
  /**
   * A level-up card was taken (any type). `mutation`: it was a Mutation, `hybridId` its result
   * (null otherwise). The run shows a pulse on the player when it resumes.
   */
  'card:picked': { cardType: string; mutation: boolean; hybridId: string | null };
  /** A module card was placed; `fused` = it fused (tier is the result's). */
  'mod:applied': { modId: string; slot: number; tier: number; fused: boolean };
  /** Every damage instance on an enemy (damage numbers, hit flash, hit sound, DPS meter). `uid`: Enemy.uid. */
  'enemy:damaged': {
    uid: number;
    x: number;
    y: number;
    amount: number;
    crit: boolean;
    byStatus: boolean;
    source: DamageSource;
  };
  'enemy:killed': {
    type: string;
    elite: boolean;
    x: number;
    y: number;
    byStatus: boolean;
    /** Its strongest status when it died (frozen > burning > poisoned), for the death effect. */
    status: DeathStatus;
  };
  'timeline:event': { type: string; at: number };
  'boss:spawned': { phase: number; hpLeft: number };
  'boss:phase': { phase: number; hpLeft: number };
  'boss:dead': { phase: number; hpLeft: number };
  'pickup:collected': { kind: string; value: number };
  /** A Fission orb was picked up; `upgrades`: how many things went up (0 = scrap instead). */
  'fission:applied': { upgrades: number };
  'run:ended': { result: RunResult };
}
