/** Text for the damage breakdown (results screen, build sheet). */
import type { DamageSource } from '../core/events';
import type { DamageShare } from '../systems/damageLog';

const LABELS: Record<Exclude<DamageSource, 'gun'>, string> = {
  shard: 'Split Shot shards',
  ricochet: 'Ricochet',
  lightning: 'Lightning chains',
  burn: 'Burn',
  poison: 'Poison',
  ignite: 'Ignite (Ember Shot)',
  burst: 'Bursts (Brimstone, Steam)',
  grenade: 'Grenade Mag',
  powder: 'Powder barrels',
  other: 'Other',
};

/** "Long Gun" for the gun's own bullets, else the source's name. */
export const damageSourceLabel = (source: DamageSource, gunName: string): string =>
  source === 'gun' ? gunName : LABELS[source];

/**
 * One line per source, biggest first: "38%  Burn". Past `max` lines the rest is summed into one
 * "N%  everything else" line. Empty when no damage was dealt.
 */
export function damageLines(shares: readonly DamageShare[], gunName: string, max = 6): string[] {
  const pct = (v: number) => `${Math.round(v * 100)}%`.padStart(4);
  return damageRows(shares, gunName, max).map((r) => `${pct(r.share)}  ${r.label}`);
}

/** The same breakdown as rows (label and share 0..1), for drawing bars (results screen). */
export function damageRows(
  shares: readonly DamageShare[],
  gunName: string,
  max = 6,
): { label: string; share: number }[] {
  const shown = shares.length > max ? shares.slice(0, max - 1) : shares;
  const rows = shown.map((s) => ({ label: damageSourceLabel(s.source, gunName), share: s.share }));
  if (shares.length > max) {
    const rest = shares.slice(max - 1).reduce((sum, s) => sum + s.share, 0);
    rows.push({ label: 'everything else', share: rest });
  }
  return rows;
}
