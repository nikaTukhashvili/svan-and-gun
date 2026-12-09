/**
 * ModPipeline: turns the barrel into behaviour (GDD: Barrel fusion).
 *
 * - Slot order does not change effects: every module applies to every bullet. Its numbers come
 *   from its tier (systems/fusion.ts > tierParams).
 * - The barrel decides what happens on a hit; the muzzle decides the shape of the shot. Piercing
 *   Bore is the only onFire module; on-hit modules run when a bullet hits; Ricochet runs when a
 *   bullet would stop.
 * - Loop guard: child bullets (split shards) carry element and hybrid effects but never split or
 *   bounce again. The caps (generation, children per hit, live bullets) still apply.
 *
 * Gun twists (guns.json > barrel):
 *  - critChamberMult: the last slot works only on crit bullets, that many times as strong (SMG).
 *
 * The muzzle (systems/muzzle.ts) is separate from the barrel: its stacked stats become weapon
 * multipliers (WeaponMods.muzzle), applied in computeWeaponStats.
 *
 * The pellet rule still holds: on-hit modules trigger once per enemy per volley (firstOfVolley).
 */
import { degToRad, u } from '../core/math';
import type { Element, GameData, GunDef, TieredModDef } from '../data/types';
import type { Bullet, BulletSystem } from './bullets';
import type { RunBuild, SupportLevels } from './build';
import type { Enemy, EnemySystem, HitHandler } from './enemies';
import { modDef, tierParams } from './fusion';
import { muzzleWeaponMods, totalMuzzle, type MuzzleTotals, type MuzzleWeaponMods } from './muzzle';
import type { ChillSpec, LightningArc, StatusEffectSystem } from './status';
import type { ShotSpec } from './weapon';

/** Multipliers the build applies to the Core's numbers. */
export interface WeaponMods {
  fireRateMult: number;
  magMult: number;
  reloadMult: number;
  lastRoundMult: number;
  /** The muzzle's stacked effect (floors applied). */
  muzzle: MuzzleWeaponMods;
}

export const NO_MUZZLE_MODS: MuzzleWeaponMods = {
  extraBullets: 0,
  spreadAddDeg: 0,
  spreadMult: 1,
  damageMult: 1,
  fireRateMult: 1,
  rangeMult: 1,
  speedMult: 1,
  critChance: 0,
  minFanDeg: 0,
};

export const NO_WEAPON_MODS: WeaponMods = {
  fireRateMult: 1,
  magMult: 1,
  reloadMult: 1,
  lastRoundMult: 1,
  muzzle: NO_MUZZLE_MODS,
};

/** Support perks with event hooks (were magazine mods). */
export interface SupportEffects {
  grenade: { damage: number; radius: number; throwRange: number; fuseSec: number } | null;
  shockReload: { radius: number; knockback: number } | null;
  scavengerChance: number;
}

/** A tiered module at its slot, with its numbers at its tier and what twists and gear do to it. */
export type SlotMod<D extends TieredModDef = TieredModDef> = D extends TieredModDef
  ? {
      slot: number;
      id: D['id'];
      tier: number;
      p: D['base'];
      /** Strength multiplier from the crit chamber or element themes. */
      k: number;
      /** Crit chamber: only crit bullets use this slot. */
      critOnly: boolean;
    }
  : never;

export interface BarrelLayout {
  slots: number;
  critChamberMult: number;
}

export interface Pipeline {
  layout: BarrelLayout;
  barrel: SlotMod[];
  /** Strength multiplier per slot (1 for empty slots), for the UI. */
  strength: number[];
  weaponMods: WeaponMods;
  support: SupportEffects;
  /** The muzzle's stats added up (for the UI). */
  muzzle: MuzzleTotals;
}

const ON_FIRE = new Set(['piercing_bore']);
const STEAM_COLOR = 0xf2e6e0;

/** Chill numbers from a module's params; strength `k` scales the slow (never past 1). */
function chillOf(
  p: { slowPct: number; chillSec: number; chillStacks: number; freezeSec: number; shatterPct: number },
  k: number,
): ChillSpec {
  return {
    slow: Math.min(1, (p.slowPct / 100) * k),
    sec: p.chillSec,
    stacks: p.chillStacks,
    freezeSec: p.freezeSec,
    shatter: (p.shatterPct / 100) * k,
  };
}

export function layoutOf(gun: GunDef | null, barrelSlots: number): BarrelLayout {
  return { slots: barrelSlots, critChamberMult: gun?.barrel.critChamberMult ?? 0 };
}

/** What gear adds to the barrel (GDD: Gear). */
export interface PipelineBoosts {
  /** Element themes: strength bonus for that element's modules and the hybrids made from it. */
  elements?: Partial<Record<Element, number>>;
  /** Ring of the Ember Smith: fire modules count as this many tiers higher. */
  fireTiers?: number;
}

/** The elements a module belongs to (none for grey modules). */
function elementsOf(def: TieredModDef): readonly Element[] {
  if (def.family === 'element') return [def.element];
  if (def.family === 'hybrid') return def.parents;
  return [];
}

export function buildPipeline(
  data: GameData,
  build: RunBuild,
  gun: GunDef | null = null,
  support: SupportLevels = {},
  boosts: PipelineBoosts = {},
): Pipeline {
  const layout = layoutOf(gun, build.barrel.length);
  const strength = build.barrel.map(() => 1);

  const barrel: SlotMod[] = [];
  build.barrel.forEach((slot, i) => {
    if (!slot) return;
    const def = modDef(data, slot.id);
    const last = i === layout.slots - 1;
    const critOnly = last && layout.critChamberMult > 0;
    if (critOnly) strength[i]! *= layout.critChamberMult;
    const els = elementsOf(def);
    const elementBonus = els.reduce((sum, el) => sum + (boosts.elements?.[el] ?? 0), 0);
    if (elementBonus !== 0) strength[i]! *= 1 + elementBonus;
    const tier = slot.tier + (els.includes('fire') ? (boosts.fireTiers ?? 0) : 0);
    barrel.push({
      slot: i,
      id: def.id,
      tier,
      p: tierParams(def, tier),
      k: Math.max(0, strength[i]!),
      critOnly,
    } as SlotMod);
  });

  const muzzle = totalMuzzle(data, build.muzzle);
  const weaponMods: WeaponMods = { ...NO_WEAPON_MODS, muzzle: muzzleWeaponMods(data, muzzle) };

  const effects: SupportEffects = { grenade: null, shockReload: null, scavengerChance: 0 };
  for (const def of data.supportPerks) {
    const level = support[def.id] ?? 0;
    if (level <= 0) continue;
    const lv = Math.min(level, def.levels.length) - 1;
    switch (def.id) {
      case 'extended_mag':
        weaponMods.magMult *= 1 + def.levels[lv]!.magBonus;
        break;
      case 'quick_hands':
        weaponMods.reloadMult *= 1 - def.levels[lv]!.reloadReduction;
        break;
      case 'last_round':
        weaponMods.lastRoundMult = def.levels[lv]!.damageMult;
        break;
      case 'grenade_mag':
        effects.grenade = { ...def.levels[lv]! };
        break;
      case 'shock_reload':
        effects.shockReload = { ...def.levels[lv]! };
        break;
      case 'scavenger':
        effects.scavengerChance = def.levels[lv]!.chance;
        break;
    }
  }
  return { layout, barrel, strength, weaponMods, support: effects, muzzle };
}

/** onFire modules shape the shots. Mutates `shots` in place. */
export function applyOnFire(pipeline: Pipeline, shots: ShotSpec[]): void {
  for (const m of pipeline.barrel) {
    if (!ON_FIRE.has(m.id)) continue;
    const out: ShotSpec[] = [];
    for (const s of shots) {
      if (m.critOnly && !s.crit) {
        out.push(s);
        continue;
      }
      const k = m.k;
      switch (m.id) {
        case 'piercing_bore':
          s.pierce += Math.round(m.p.pierce * k);
          out.push(s);
          break;
        default:
          out.push(s);
      }
    }
    shots.splice(0, shots.length, ...out);
  }
}

/**
 * On-hit modules. Plugged into EnemySystem.hitSegment as its HitHandler.
 * `pipeline()` is read on every hit so a card picked mid-run applies to the next hit.
 * Call update(dt) every frame (it keeps the Brimstone burst in sync with the barrel).
 */
export class HitResolver implements HitHandler {
  readonly arcs: LightningArc[] = [];
  private readonly scratch: Enemy[] = [];

  constructor(
    private readonly pipeline: () => Pipeline,
    private readonly bullets: BulletSystem,
    private readonly enemies: EnemySystem,
    private readonly status: StatusEffectSystem,
    private readonly caps: { maxBulletGeneration: number; maxChildrenPerHit: number },
  ) {}

  onHit(b: Bullet, e: Enemy, firstOfVolley: boolean, x: number, y: number): void {
    if (!firstOfVolley) return;
    const frozenBefore = e.frozenTime > 0;
    let steam: SlotMod<Extract<TieredModDef, { id: 'steam' }>> | null = null;
    for (const m of this.pipeline().barrel) {
      if (ON_FIRE.has(m.id) || m.id === 'ricochet') continue;
      if (m.critOnly && !b.crit) continue;
      if (m.id === 'split_shot' && b.generation > 0) continue; // children never split again
      if (m.id === 'steam' && (!steam || m.p.blastDamage * m.k > steam.p.blastDamage * steam.k)) steam = m;
      this.effect(m, b, e, x, y);
    }
    // Steam: an enemy this hit froze (by any module, in any order) bursts in steam.
    if (steam && e.active && !frozenBefore && e.frozenTime > 0)
      this.status.burst(e.x, e.y, u(steam.p.blastRadius), steam.p.blastDamage * steam.k, STEAM_COLOR, e);
  }

  onStop(b: Bullet, _e: Enemy, x: number, y: number): boolean {
    if (b.generation > 0) return false; // children never bounce
    const ric = this.pipeline().barrel.find((m) => m.id === 'ricochet' && (!m.critOnly || b.crit));
    if (!ric || ric.id !== 'ricochet') return false;
    if (b.bouncesLeft === -1) b.bouncesLeft = Math.round(ric.p.bounces * ric.k);
    if (b.bouncesLeft <= 0) return false;

    const [target] = this.enemies.nearest(x, y, u(ric.p.radius), 1, (o) => b.hitIds.has(o.uid), this.scratch);
    if (!target) return false;

    const speed = Math.hypot(b.vx, b.vy);
    const dx = target.x - x;
    const dy = target.y - y;
    const d = Math.hypot(dx, dy) || 1;
    b.x = x;
    b.y = y;
    b.vx = (dx / d) * speed;
    b.vy = (dy / d) * speed;
    b.distLeft = d + target.radius + u(1);
    b.damage *= ric.p.damageFactor;
    b.pierceLeft = 0;
    b.bouncesLeft--;
    b.bounced = true;
    return true;
  }

  update(_dt: number): void {
    // Nothing per frame for now (Brimstone's burst is marked on the enemies it hits).
  }

  /** One on-hit effect. `e` may be dead (lightning and shards still go off). */
  private effect(m: SlotMod, b: Bullet, e: Enemy, x: number, y: number): void {
    const k = m.k;
    switch (m.id) {
      case 'ember_shot':
        if (e.active)
          this.status.applyBurn(e, m.p.dps * k, m.p.durationSec, m.p.maxStacks, {
            damage: m.p.igniteDamage * k,
            radius: u(m.p.igniteRadius),
          });
        break;
      case 'venom_shot':
        if (e.active)
          this.status.applyPoison(
            e,
            m.p.dps * k,
            m.p.durationSec,
            m.p.spreadTargets,
            u(m.p.spreadRadius),
            true,
            1,
            (m.p.vulnPct / 100) * k,
          );
        break;
      case 'thunder_spark':
        this.status.chainLightning(
          e,
          Math.round(m.p.chains * k),
          u(m.p.radius),
          b.damage * m.p.damageFactor,
          this.arcs,
        );
        break;
      case 'plasma': {
        const burn = (t: Enemy) => this.status.applyBurn(t, m.p.burnDps * k, m.p.burnSec, m.p.maxStacks);
        if (e.active) burn(e);
        this.status.chainLightning(
          e,
          Math.round(m.p.chains * k),
          u(m.p.radius),
          b.damage * m.p.damageFactor,
          this.arcs,
          burn,
        );
        break;
      }
      case 'blight_arc': {
        const poison = (t: Enemy) =>
          this.status.applyPoison(t, m.p.poisonDps * k, m.p.poisonSec, 0, 0, false);
        if (e.active) poison(e);
        this.status.chainLightning(
          e,
          Math.round(m.p.chains * k),
          u(m.p.radius),
          b.damage * m.p.damageFactor,
          this.arcs,
          poison,
        );
        break;
      }
      case 'brimstone':
        if (e.active) {
          this.status.applyBurn(e, m.p.burnDps * k, m.p.burnSec, m.p.maxStacks);
          this.status.applyPoison(e, m.p.poisonDps * k, m.p.poisonSec, 0, 0, false);
          // Only enemies Brimstone itself hit can burst: a crit-chamber Brimstone only on crits
          // (it only runs on crit bullets).
          this.status.markBlast(e, m.p.blastDamage * k, u(m.p.blastRadius));
        }
        break;
      case 'frost_shot':
        if (e.active) this.status.applyChill(e, chillOf(m.p, k));
        break;
      case 'steam':
        if (e.active) {
          this.status.applyBurn(e, m.p.burnDps * k, m.p.burnSec, m.p.maxStacks);
          this.status.applyChill(e, chillOf(m.p, k)); // the steam burst comes after all effects (onHit)
        }
        break;
      case 'frostbite':
        if (e.active) {
          this.status.applyPoison(e, m.p.poisonDps * k, m.p.poisonSec, 0, 0, false, m.p.chilledPoisonMult);
          this.status.applyChill(e, chillOf(m.p, k));
        }
        break;
      case 'hailstorm': {
        const chillIt = (t: Enemy) => this.status.applyChill(t, chillOf(m.p, k));
        if (e.active) chillIt(e);
        this.status.chainLightning(
          e,
          Math.round(m.p.chains * k),
          u(m.p.radius),
          b.damage * m.p.damageFactor,
          this.arcs,
          chillIt,
        );
        break;
      }
      case 'split_shot':
        this.split(b, m.p, Math.round(m.p.shards * k), x, y);
        break;
      default:
        break;
    }
  }

  private split(
    src: Bullet,
    p: { damageFactor: number; arcDeg: number; range: number },
    shards: number,
    x: number,
    y: number,
  ): void {
    if (src.generation >= this.caps.maxBulletGeneration) return;
    const n = Math.min(shards, this.caps.maxChildrenPerHit);
    const heading = Math.atan2(src.vy, src.vx);
    const arc = degToRad(p.arcDeg);
    const speed = Math.hypot(src.vx, src.vy) * 0.8;
    const hitIds = [...src.hitIds];
    for (let j = 0; j < n; j++) {
      const angle = heading + (n === 1 ? 0 : -arc / 2 + (arc * j) / (n - 1));
      const shard = this.bullets.spawn(
        {
          angle,
          speed,
          range: u(p.range),
          damage: src.damage * p.damageFactor,
          pierce: 0,
          knockback: 0,
          spreadDeg: 0,
          crit: false,
          volleyId: src.volleyId,
        },
        x,
        y,
        src.generation + 1,
      );
      if (!shard) return;
      for (const id of hitIds) shard.hitIds.add(id); // never re-hit the enemy that split it
    }
  }
}
