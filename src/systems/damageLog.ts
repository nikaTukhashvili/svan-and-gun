/**
 * Damage breakdown (GDD: Results screen): how much of the run's damage came from each source, so
 * the player sees what their build actually does (and playtests give balance numbers).
 * Fed from `enemy:damaged` events; pure, no Phaser.
 */
import type { DamageSource } from '../core/events';

export interface DamageShare {
  source: DamageSource;
  amount: number;
  /** Fraction of all damage, 0..1. */
  share: number;
}

export class DamageLog {
  private readonly totals = new Map<DamageSource, number>();
  private sum = 0;

  add(source: DamageSource, amount: number): void {
    if (!(amount > 0)) return;
    this.totals.set(source, (this.totals.get(source) ?? 0) + amount);
    this.sum += amount;
  }

  get total(): number {
    return this.sum;
  }

  /** Every source that dealt damage, biggest first. Empty before the first hit. */
  breakdown(): DamageShare[] {
    if (this.sum <= 0) return [];
    return [...this.totals]
      .map(([source, amount]) => ({ source, amount, share: amount / this.sum }))
      .sort((a, b) => b.amount - a.amount);
  }
}
