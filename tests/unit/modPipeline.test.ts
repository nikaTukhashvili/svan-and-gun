import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus';
import type { GameEvents } from '../../src/core/events';
import { u } from '../../src/core/math';
import { RNG } from '../../src/core/rng';
import { getById } from '../../src/data/registry';
import { BulletSystem, REDIRECTED } from '../../src/systems/bullets';
import { createBuild, type RunBuild, type SupportLevels } from '../../src/systems/build';
import { EnemySystem, type Enemy } from '../../src/systems/enemies';
import { applyOnFire, buildPipeline, HitResolver, type Pipeline } from '../../src/systems/modPipeline';
import { ObstacleField } from '../../src/systems/obstacles';
import { baseStats, computeStats, emptyBonuses } from '../../src/systems/stats';
import { StatusEffectSystem } from '../../src/systems/status';
import { computeWeaponStats, WeaponSystem, type ShotSpec } from '../../src/systems/weapon';
import { loadGameData } from '../helpers/loadData';

const data = loadGameData();
const DT = 1 / 60;

const shot = (o: Partial<ShotSpec> = {}): ShotSpec => ({
  angle: 0,
  speed: 600,
  range: 3000,
  damage: 10,
  pierce: 0,
  knockback: 0,
  spreadDeg: 0,
  crit: false,
  volleyId: 1,
  ...o,
});

/** A build from module ids; "id:3" means tier 3. */
function buildWith(barrel: (string | null)[]): RunBuild {
  const b = createBuild();
  barrel.forEach((spec, i) => {
    if (!spec) return;
    const [id, tier] = spec.split(':');
    b.barrel[i] = { id: id!, tier: tier ? Number(tier) : 1 };
  });
  return b;
}

const supportPipeline = (support: SupportLevels) => buildPipeline(data, createBuild(), null, support);

/** A small world: enemies, bullets, statuses and the resolver for a given build. */
function world(build: RunBuild) {
  const bus = new EventBus<GameEvents>();
  const field = new ObstacleField(u(160), u(90));
  const enemies = new EnemySystem({
    capacity: 60,
    config: data.config,
    defs: data.enemies,
    field,
    rng: new RNG(1),
    bus,
    cullDistance: 1e6,
  });
  const bullets = new BulletSystem(200, 4);
  const status = new StatusEffectSystem(enemies, data.config.combat.statusTickSec);
  let pipeline: Pipeline = buildPipeline(data, build);
  const resolver = new HitResolver(() => pipeline, bullets, enemies, status, data.config.caps);
  const step = (frames = 1) => {
    for (let i = 0; i < frames; i++) {
      bullets.update(DT, field, (b, x0, y0, x1, y1) => enemies.hitSegment(b, x0, y0, x1, y1, 4, resolver));
    }
  };
  const settle = () => enemies.update(DT, 4000, 2500, []); // builds the hash; the player is far away
  return {
    bus,
    enemies,
    bullets,
    status,
    resolver,
    step,
    settle,
    setBuild: (b: RunBuild) => (pipeline = buildPipeline(data, b)),
  };
}

describe('onFire mods', () => {
  it('Piercing Bore adds pierce and leaves the rest alone (shot shape is the muzzle’s job)', () => {
    const shots = [shot({ speed: 100, range: 100, damage: 10, pierce: 1, knockback: 1 })];
    applyOnFire(buildPipeline(data, buildWith(['piercing_bore', 'ricochet', 'split_shot'])), shots);
    expect(shots).toHaveLength(1);
    expect(shots[0]).toMatchObject({ speed: 100, range: 100, pierce: 2, damage: 10, knockback: 1 });
  });

  it('a barrel module never changes the fire rate', () => {
    const p = buildPipeline(data, buildWith(['piercing_bore', 'ricochet', 'split_shot']));
    const gun = getById(data.guns, 'scrap_smg', 'gun');
    const stats = computeStats(baseStats(data.config, data.cards), emptyBonuses(), emptyBonuses());
    const plain = computeWeaponStats(gun, stats, buildPipeline(data, buildWith([])).weaponMods);
    expect(computeWeaponStats(gun, stats, p.weaponMods).shotsPerSecond).toBeCloseTo(plain.shotsPerSecond);
  });
});

describe('no slot order; the loop guard (GDD: Barrel fusion)', () => {
  it('order does not matter: Split Shot and Ricochet either way give the same shots', () => {
    for (const order of [
      ['split_shot', 'ricochet'],
      ['ricochet', 'split_shot'],
    ]) {
      const w = world(buildWith(order));
      w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 });
      w.enemies.spawn('devi_brute', 400, 640, { minutes: 0 });
      w.settle();
      const b = w.bullets.spawn(shot(), 300, 500)!;
      w.step(15);
      expect(b.vy).toBeGreaterThan(0); // bounced towards the second brute
      expect(w.bullets.bullets.filter((x) => x.active && x.generation === 1).length).toBeGreaterThan(0);
    }
  });

  it('every hit is tagged with its source: gun, shard and ricochet (damage breakdown)', () => {
    const w = world(buildWith(['split_shot', 'ricochet']));
    const sources = new Set<string>();
    w.bus.on('enemy:damaged', ({ source }) => sources.add(source));
    w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 });
    w.enemies.spawn('devi_brute', 400, 640, { minutes: 0 });
    w.settle();
    w.bullets.spawn(shot(), 300, 500);
    w.step(40);
    expect([...sources]).toEqual(expect.arrayContaining(['gun', 'ricochet']));
    // A child bullet (generation 1) is a Split Shot shard.
    sources.clear();
    const e = w.enemies.spawn('kaji', 700, 300, { minutes: 0 })!;
    w.settle();
    const shard = w.bullets.spawn(shot(), 600, 300, 1)!;
    w.enemies.hitSegment(shard, 600, 300, 720, 300, 4, w.resolver);
    expect(e.hp).toBeLessThan(e.maxHp);
    expect([...sources]).toEqual(['shard']);
  });

  it('statuses and chains are tagged too: burn, poison and lightning', () => {
    const w = world(buildWith(['ember_shot', 'venom_shot', 'thunder_spark']));
    const sources = new Set<string>();
    w.bus.on('enemy:damaged', ({ source }) => sources.add(source));
    w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 });
    w.enemies.spawn('devi_brute', 430, 540, { minutes: 0 });
    w.settle();
    w.bullets.spawn(shot(), 300, 500);
    w.step(15);
    w.status.update(data.config.combat.statusTickSec);
    expect([...sources]).toEqual(expect.arrayContaining(['gun', 'lightning', 'burn', 'poison']));
  });

  it('a shard never bounces and never splits again', () => {
    const w = world(buildWith(['ricochet', 'split_shot']));
    const e = w.enemies.spawn('devi_brute', 600, 500, { minutes: 0 })!;
    w.enemies.spawn('kaji', 650, 500, { minutes: 0 });
    w.settle();
    const shard = w.bullets.spawn(shot(), 500, 500, 1)!;
    expect(w.resolver.onStop(shard, e, 600, 500)).toBe(false);
    const before = w.bullets.activeCount;
    w.resolver.onHit(shard, e, true, 600, 500);
    expect(w.bullets.activeCount).toBe(before);
  });

  it('a redirected bullet reports REDIRECTED to the bullet system', () => {
    const w = world(buildWith(['ricochet']));
    w.enemies.spawn('kaji', 400, 500, { minutes: 0 });
    w.enemies.spawn('kaji', 400, 600, { minutes: 0 });
    w.settle();
    const b = w.bullets.spawn(shot(), 300, 500)!;
    const t = w.enemies.hitSegment(b, 300, 500, 420, 500, 4, w.resolver);
    expect(t).toBe(REDIRECTED);
    expect(b.bouncesLeft).toBe(0);
  });
});

describe('tiers and twists', () => {
  it('a module uses its tier numbers: Piercing Bore 3 pierces 3 more', () => {
    const shots = [shot({ pierce: 0 })];
    applyOnFire(buildPipeline(data, buildWith(['piercing_bore:3'])), shots);
    expect(shots[0]!.pierce).toBe(3);
  });

  it('neighbours do not change a module: every slot works at full strength', () => {
    const p = buildPipeline(data, buildWith(['ricochet', 'ember_shot', null, 'venom_shot', 'split_shot']));
    expect(p.strength.slice(0, 5)).toEqual([1, 1, 1, 1, 1]);
    expect(p.barrel.every((s) => s.k === 1)).toBe(true);
  });

  it('the Long Gun has no barrel twist any more: its last slot is a normal slot', () => {
    const gun = getById(data.guns, 'long_gun', 'gun');
    const b = createBuild(gun.barrel.slots);
    const last = gun.barrel.slots - 1;
    b.barrel[last] = { id: 'piercing_bore', tier: 1 };
    expect(buildPipeline(data, b, gun).strength[last]).toBe(1);
  });
});

describe('hybrids', () => {
  it('Plasma chains and burns every enemy it reaches', () => {
    const w = world(buildWith(['plasma']));
    const a = w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 })!;
    const others = [440, 480].map((x) => w.enemies.spawn('devi_brute', x, 500, { minutes: 0 })!);
    w.settle();
    w.bullets.spawn(shot(), 300, 500);
    w.step(20);
    expect(a.burnStacks).toBe(1);
    for (const o of others) {
      expect(o.burnStacks).toBe(1);
      expect(o.hp).toBeLessThan(120);
    }
  });

  it('Blight Arc poisons every enemy its chain reaches (that poison does not spread)', () => {
    const w = world(buildWith(['blight_arc']));
    w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 });
    const b = w.enemies.spawn('devi_brute', 440, 500, { minutes: 0 })!;
    w.settle();
    w.bullets.spawn(shot(), 300, 500);
    w.step(20);
    expect(b.poisonTime).toBeGreaterThan(0);
    expect(b.poisonCanSpread).toBe(false);
  });

  it('Brimstone burns and poisons; a burning, poisoned enemy bursts on death', () => {
    const w = world(buildWith(['brimstone']));
    const a = w.enemies.spawn('kaji', 400, 500, { minutes: 0 })!;
    const near = w.enemies.spawn('devi_brute', 430, 500, { minutes: 0 })!;
    w.settle();
    w.bullets.spawn(shot({ damage: 1 }), 300, 500);
    w.step(20);
    expect(a.burnStacks).toBeGreaterThan(0);
    expect(a.poisonTime).toBeGreaterThan(0);
    const hp = near.hp;
    w.enemies.kill(a);
    expect(near.hp).toBeLessThan(hp);
    expect(w.status.blasts).toHaveLength(1);
  });
});

describe('elements and the pellet rule', () => {
  it('six pellets of one volley add one burn stack; separate volleys add more', () => {
    const w = world(buildWith(['ember_shot']));
    const e = w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 })!;
    w.settle();
    for (let i = 0; i < 6; i++) w.bullets.spawn(shot({ volleyId: 1, damage: 1 }), 300, 498 + i);
    w.step(20);
    expect(e.burnStacks).toBe(1);
    for (let v = 2; v <= 4; v++) w.bullets.spawn(shot({ volleyId: v, damage: 1 }), 300, 500);
    w.step(20);
    expect(e.burnStacks).toBe(4);
    w.bullets.spawn(shot({ volleyId: 5, damage: 1 }), 300, 500);
    w.step(20);
    expect(e.burnStacks).toBe(0); // the 5th stack (the cap at tier 1) ignited and reset them
  });

  it('Ember ignites at max stacks: an area burst (target included) tagged ignite, then stacks reset', () => {
    const w = world(createBuild());
    const e = w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 })!;
    const near = w.enemies.spawn('devi_brute', 440, 500, { minutes: 0 })!;
    const far = w.enemies.spawn('devi_brute', 900, 500, { minutes: 0 })!;
    w.settle();
    const sources: string[] = [];
    w.bus.on('enemy:damaged', ({ source }) => sources.push(source));
    const ignite = { damage: 24, radius: u(2.5) };
    for (let i = 0; i < 4; i++) expect(w.status.applyBurn(e, 3, 3, 5, ignite)).toBe(false);
    expect(w.status.applyBurn(e, 3, 3, 5, ignite)).toBe(true);
    expect(e.burnStacks).toBe(0);
    expect(e.hp).toBeCloseTo(e.maxHp - 24);
    expect(near.hp).toBeCloseTo(near.maxHp - 24);
    expect(far.hp).toBe(far.maxHp);
    expect(sources).toEqual(['ignite', 'ignite']);
    expect(w.status.blasts.map((b) => b.kind)).toEqual(['ignite']);
  });

  it('a burn without Ember (a hybrid) never ignites; Ember on top of it does', () => {
    const w = world(createBuild());
    const e = w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 })!;
    w.settle();
    for (let i = 0; i < 9; i++) w.status.applyBurn(e, 7, 3, 7);
    expect(e.burnStacks).toBe(7);
    expect(w.status.applyBurn(e, 3, 3, 5, { damage: 10, radius: u(2) })).toBe(true); // merged cap 7 reached
    expect(e.burnStacks).toBe(0);
  });

  it('Venom weakens: a poisoned enemy takes +vuln from hits and other statuses, not from the poison', () => {
    const w = world(createBuild());
    const e = w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 })!;
    w.settle();
    w.status.applyPoison(e, 4, 6, 0, 0, true, 1, 0.5);
    const hp = e.hp;
    w.enemies.damage(e, 10, true, false, false, 'gun');
    expect(e.hp).toBeCloseTo(hp - 15);
    w.enemies.damage(e, 10, true, true, false, 'burn');
    expect(e.hp).toBeCloseTo(hp - 30);
    w.enemies.damage(e, 2, true, true, false, 'poison');
    expect(e.hp).toBeCloseTo(hp - 32);
  });

  it('spread poison keeps the weakening, and the jump is recorded for the effects layer', () => {
    const w = world(createBuild());
    const a = w.enemies.spawn('kaji', 400, 500, { minutes: 0 })!;
    const b = w.enemies.spawn('kaji', 440, 500, { minutes: 0 })!;
    w.settle();
    w.status.applyPoison(a, 6, 6, 2, u(3), true, 1, 0.2);
    w.enemies.kill(a);
    expect(b.poisonVuln).toBeCloseTo(0.2);
    expect(w.status.spreads).toHaveLength(1);
    expect(w.status.blasts.map((x) => x.kind)).toEqual(['spread']);
  });

  it('Venom Shot from the barrel poisons with its weakening', () => {
    const w = world(buildWith(['venom_shot']));
    const e = w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 })!;
    w.settle();
    w.bullets.spawn(shot({ damage: 1 }), 300, 500);
    w.step(20);
    expect(e.poisonVuln).toBeCloseTo(0.15);
  });

  it('burn ticks for stacks x 3 dps, ignoring defence, every 0.5 s', () => {
    const w = world(createBuild());
    const e = w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 })!;
    w.status.applyBurn(e, 3, 3, 5);
    w.status.applyBurn(e, 3, 3, 5);
    w.status.update(0.5);
    expect(e.hp).toBeCloseTo(120 - 2 * 3 * 0.5);
  });

  it('poison does not stack, and spreads once on death to nearby enemies', () => {
    const w = world(createBuild());
    const a = w.enemies.spawn('kaji', 400, 500, { minutes: 0 })!;
    const b = w.enemies.spawn('kaji', 440, 500, { minutes: 0 })!;
    const c = w.enemies.spawn('kaji', 480, 500, { minutes: 0 })!;
    w.settle();
    w.status.applyPoison(a, 8, 6, 2, u(3));
    w.status.applyPoison(a, 8, 6, 2, u(3));
    expect(a.poisonDps).toBe(8);
    w.enemies.kill(a);
    expect(b.poisonTime).toBe(6);
    expect(c.poisonTime).toBe(6);
    expect(b.poisonCanSpread).toBe(false);
  });

  it('lightning chains to N enemies and never hits one twice', () => {
    const w = world(createBuild());
    const from = w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 })!;
    const others = [440, 480].map((x) => w.enemies.spawn('devi_brute', x, 500, { minutes: 0 })!);
    w.settle();
    w.status.chainLightning(from, 5, u(4), 20, w.resolver.arcs);
    expect(w.resolver.arcs).toHaveLength(2); // only two others in range
    for (const o of others) expect(o.hp).toBe(120 - (20 - 3));
    expect(from.hp).toBe(120);
  });
});

describe('support perks (were magazine mods)', () => {
  const gun = getById(data.guns, 'long_gun', 'gun');
  const stats = computeStats(baseStats(data.config, data.cards), emptyBonuses(), emptyBonuses());

  it('Extended Mag and Quick Hands change magazine size and reload time', () => {
    const p = supportPipeline({ extended_mag: 1, quick_hands: 1 });
    const w = computeWeaponStats(gun, stats, p.weaponMods);
    expect(w.magSize).toBe(8); // 5 x 1.5 = 7.5, rounded
    expect(w.reloadSec).toBeCloseTo(1.4);
  });

  it('Last Round makes the last bullet deal x3', () => {
    const p = supportPipeline({ last_round: 1 });
    const weapon = new WeaponSystem(computeWeaponStats(gun, stats, p.weaponMods), new RNG(1), new EventBus());
    const out: ShotSpec[] = [];
    for (let i = 0; i < 60 * 6; i++) weapon.update(DT, { fire: true, reload: false, aimAngle: 0 }, out);
    expect(out.map((s) => s.damage)).toEqual([60, 60, 60, 60, 180]);
  });

  it('event mods are reported for the scene to trigger', () => {
    const p = supportPipeline({ grenade_mag: 1, scavenger: 1 });
    expect(p.support.grenade).toEqual({ damage: 80, radius: 2.5, throwRange: 6, fuseSec: 0.35 });
    expect(p.support.scavengerChance).toBe(0.1);
    expect(supportPipeline({ scavenger: 3 }).support.scavengerChance).toBeGreaterThan(0.1);
  });

  it('Scavenger rounds go back into the magazine, never above its size', () => {
    const weapon = new WeaponSystem(computeWeaponStats(gun, stats), new RNG(1), new EventBus());
    weapon.addRound();
    expect(weapon.ammo).toBe(5);
    const out: ShotSpec[] = [];
    weapon.update(DT, { fire: true, reload: false, aimAngle: 0 }, out);
    weapon.addRound();
    expect(weapon.ammo).toBe(5);
  });
});

describe('module order never changes what a hit does', () => {
  const hit = (barrel: string[], spawn = 'devi_brute') => {
    const w = world(buildWith(barrel));
    const a = w.enemies.spawn(spawn, 400, 500, { minutes: 0 })!;
    w.settle();
    w.bullets.spawn(shot({ damage: 1 }), 300, 500);
    w.step(20);
    return { w, a };
  };

  it('two burns merge: the stronger damage and cap win, whichever slot comes first', () => {
    const one = hit(['plasma:3', 'ember_shot']).a;
    const two = hit(['ember_shot', 'plasma:3']).a;
    expect(one.burnDps).toBe(two.burnDps);
    expect(one.burnMax).toBe(two.burnMax);
    expect(one.burnStacks).toBe(two.burnStacks);
  });

  it('two poisons merge: a spreading Venom is not lost behind Brimstone', () => {
    for (const order of [
      ['brimstone', 'venom_shot'],
      ['venom_shot', 'brimstone'],
    ]) {
      const { a } = hit(order);
      expect(a.poisonCanSpread, order.join(' then ')).toBe(true);
      expect(a.poisonDps).toBeGreaterThanOrEqual(9); // Brimstone's stronger poison
    }
  });

  it('Steam bursts when the hit freezes the enemy, whichever module froze it', () => {
    for (const order of [
      ['frost_shot', 'steam'],
      ['steam', 'frost_shot'],
    ]) {
      const w = world(buildWith(order));
      const a = w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 })!;
      const near = w.enemies.spawn('devi_brute', 400, 540, { minutes: 0 })!;
      w.settle();
      a.chillStacks = 3; // the next hit's chill freezes it (Steam: 4 stacks, Frost: 5)
      a.chillSlow = 0.1;
      const hp = near.hp;
      w.bullets.spawn(shot({ damage: 1 }), 300, 500);
      w.step(20);
      expect(a.frozenTime, order.join(' then ')).toBeGreaterThan(0);
      expect(near.hp, order.join(' then ')).toBeLessThan(hp);
    }
  });

  it('only enemies Brimstone itself hit burst on death', () => {
    const w = world(buildWith(['brimstone']));
    const a = w.enemies.spawn('kaji', 400, 500, { minutes: 0 })!;
    const near = w.enemies.spawn('devi_brute', 430, 500, { minutes: 0 })!;
    w.settle();
    // Burning and poisoned, but never hit by Brimstone: no burst.
    w.status.applyBurn(a, 3, 3, 5);
    w.status.applyPoison(a, 8, 6, 0, 0);
    const hp = near.hp;
    w.enemies.kill(a);
    expect(near.hp).toBe(hp);
    expect(w.status.blasts).toHaveLength(0);
  });

  it("Frostbite's bonus ends with its poison", () => {
    const w = world(buildWith([]));
    const a = w.enemies.spawn('devi_brute', 400, 500, { minutes: 0 })!;
    w.status.applyPoison(a, 9, 1, 0, 0, false, 2);
    expect(a.frostbiteMult).toBe(2);
    for (let i = 0; i < 4; i++) w.status.update(data.config.combat.statusTickSec);
    expect(a.poisonTime).toBeLessThanOrEqual(0);
    expect(a.frostbiteMult).toBe(1);
    w.status.applyPoison(a, 8, 6, 2, 3); // a later plain Venom poison gets no bonus
    expect(a.frostbiteMult).toBe(1);
  });
});

describe('chain bursts', () => {
  it('a packed crowd of burning, poisoned, Brimstone-marked enemies chain-bursts without looping', () => {
    const w = world(buildWith([]));
    const crowd: Enemy[] = [];
    for (let i = 0; i < 40; i++) {
      const e = w.enemies.spawn('kaji', 400 + (i % 8) * 12, 500 + Math.floor(i / 8) * 12, { minutes: 0 })!;
      w.status.applyBurn(e, 3, 3, 5);
      w.status.applyPoison(e, 8, 6, 0, 0);
      w.status.markBlast(e, 9999, 200); // every burst kills every neighbour
      crowd.push(e);
    }
    w.settle();
    expect(() => w.enemies.kill(crowd[0]!)).not.toThrow();
    expect(crowd.every((e) => !e.active)).toBe(true); // each died once
    expect(w.status.blasts.length).toBe(40); // one burst per death, no repeats
  });
});
