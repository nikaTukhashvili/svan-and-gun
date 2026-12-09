import Phaser from 'phaser';
import { u } from '../../core/math';

const Vec2 = Phaser.Math.Vector2;
import type { DeathBurst, Enemy } from '../../systems/enemies';
import type { Boulder, ShockRing } from '../../systems/boss';
import type { LightningArc } from '../../systems/status';

export interface BossHazards {
  rings: readonly ShockRing[];
  boulders: readonly Boulder[];
  ringThickness: number;
  impactRadius: number;
  telegraphSec: number;
}
import { Depth } from '../depth';

/** An expanding ring (Ember's ignite shockwave). */
interface Ring {
  x: number;
  y: number;
  radius: number;
  timeLeft: number;
  duration: number;
  color: number;
}

/** A poison jump: a green trail from the dead enemy to its new host, with a blob travelling along. */
interface Spread extends LightningArc {
  timeLeft: number;
}

const SPREAD_SEC = 0.35;
const IGNITE_SEC = 0.35;

interface Flash {
  x: number;
  y: number;
  radius: number;
  timeLeft: number;
  duration: number;
  color: number;
}

/**
 * Short-lived world effects drawn with one Graphics object: death-burst telegraphs, explosion
 * flashes, lightning arcs, ignite shockwaves, poison spread trails, and the status look of each
 * enemy (flames that grow with burn stacks, poison bubbles). All cosmetic: animated from the clock
 * and each enemy's uid, never from the gameplay RNG.
 */
export class EffectsLayer {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly flashes: Flash[] = [];
  private readonly arcs: (LightningArc & { timeLeft: number })[] = [];
  private readonly rings: Ring[] = [];
  private readonly spreads: Spread[] = [];

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(Depth.effects);
  }

  flash(x: number, y: number, radius: number, color = 0xff8a3d, duration = 0.25): void {
    this.flashes.push({ x, y, radius, timeLeft: duration, duration, color });
  }

  /** Ember Shot's ignite: a hot core flash and a shockwave ring out to the blast radius. */
  ignite(x: number, y: number, radius: number, color: number): void {
    this.flash(x, y, radius * 0.7, 0xffd27a, 0.18);
    this.flash(x, y, radius, color, IGNITE_SEC);
    this.rings.push({ x, y, radius, timeLeft: IGNITE_SEC, duration: IGNITE_SEC, color });
  }

  /** Venom Shot spreading on death: green trails to each new host. Drains `spreads`. */
  poisonSpread(spreads: LightningArc[]): void {
    for (const a of spreads) this.spreads.push({ ...a, timeLeft: SPREAD_SEC });
    spreads.length = 0;
  }

  /** Thunder Spark arcs; drawn as jagged lines for a moment. Drains `arcs`. */
  lightning(arcs: LightningArc[]): void {
    for (const a of arcs) this.arcs.push({ ...a, timeLeft: 0.12 });
    arcs.length = 0;
  }

  draw(
    dt: number,
    timeMs: number,
    bursts: readonly DeathBurst[],
    boss?: BossHazards,
    enemies: readonly Enemy[] = [],
  ): void {
    const g = this.g;
    g.clear();

    this.drawTelegraphs(g, timeMs, enemies);
    this.drawStatuses(g, timeMs, enemies);

    if (boss) {
      // Boulder landing marks: fill grows as impact nears, so the timing is readable.
      for (const b of boss.boulders) {
        const k = 1 - b.timeLeft / boss.telegraphSec;
        g.fillStyle(0xe0533d, 0.15 + 0.25 * k).fillCircle(b.x, b.y, boss.impactRadius * Math.max(0.2, k));
        g.lineStyle(2, 0xe0533d, 0.9).strokeCircle(b.x, b.y, boss.impactRadius);
      }
      for (const r of boss.rings) {
        g.lineStyle(boss.ringThickness, 0xffd27a, 0.8).strokeCircle(r.x, r.y, r.radius);
      }
    }

    // Pending death bursts: a pulsing danger circle so the player can step out.
    const pulse = 0.5 + 0.5 * Math.sin(timeMs / 60);
    for (const b of bursts) {
      g.fillStyle(0xe0533d, 0.12 + 0.12 * pulse).fillCircle(b.x, b.y, b.radius);
      g.lineStyle(2, 0xe0533d, 0.9).strokeCircle(b.x, b.y, b.radius);
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i]!;
      a.timeLeft -= dt;
      if (a.timeLeft <= 0) {
        this.arcs.splice(i, 1);
        continue;
      }
      const mx = (a.x0 + a.x1) / 2 + Math.sin(timeMs + i) * 8;
      const my = (a.y0 + a.y1) / 2 + Math.cos(timeMs + i) * 8;
      g.lineStyle(3, 0xbfe3ff, 0.95).lineBetween(a.x0, a.y0, mx, my).lineBetween(mx, my, a.x1, a.y1);
    }

    for (let i = this.spreads.length - 1; i >= 0; i--) {
      const sp = this.spreads[i]!;
      sp.timeLeft -= dt;
      if (sp.timeLeft <= 0) {
        this.spreads.splice(i, 1);
        continue;
      }
      const k = 1 - sp.timeLeft / SPREAD_SEC; // 0 → 1 as the blob travels
      g.lineStyle(3, 0x6fdc5a, 0.7 * (1 - k)).lineBetween(sp.x0, sp.y0, sp.x1, sp.y1);
      const bx = sp.x0 + (sp.x1 - sp.x0) * k;
      const by = sp.y0 + (sp.y1 - sp.y0) * k;
      g.fillStyle(0x9cff6a, 0.95).fillCircle(bx, by, 5);
      g.fillStyle(0x3f9c35, 0.9).fillCircle(bx, by, 3);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]!;
      r.timeLeft -= dt;
      if (r.timeLeft <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const k = 1 - r.timeLeft / r.duration; // 0 → 1
      g.lineStyle(6 * (1 - k) + 1, r.color, 0.9 * (1 - k)).strokeCircle(r.x, r.y, r.radius * (0.3 + 0.8 * k));
      g.lineStyle(2, 0xffe08a, 0.8 * (1 - k)).strokeCircle(r.x, r.y, r.radius * (0.2 + 0.6 * k));
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i]!;
      f.timeLeft -= dt;
      if (f.timeLeft <= 0) {
        this.flashes.splice(i, 1);
        continue;
      }
      const k = f.timeLeft / f.duration;
      g.fillStyle(f.color, 0.6 * k).fillCircle(f.x, f.y, f.radius * (1.1 - 0.3 * k));
    }
  }

  /**
   * Attack warnings (visual polish V2): Ochopintre's charge and Ali's dash paint their lane on the
   * ground during the wind-up, filling as the attack nears; a Rokapi about to cast glows with a
   * turning sigil at its feet. Lane lengths come from each enemy's behaviour data.
   */
  private drawTelegraphs(g: Phaser.GameObjects.Graphics, timeMs: number, enemies: readonly Enemy[]): void {
    const SIGIL_SEC = 0.7;
    for (const e of enemies) {
      if (!e.active || e.frozenTime > 0) continue;
      const b = e.def.behaviour;
      if (e.state === 'windup' && (b.type === 'charge' || b.type === 'flank')) {
        const len = b.type === 'charge' ? u(b.chargeSpeed * b.chargeMaxSec) : u(b.dashSpeed * b.dashSec);
        const k = Math.max(0, Math.min(1, 1 - e.stateTime / b.windupSec));
        const w = e.radius * 1.6;
        const nx = -e.dirY;
        const ny = e.dirX;
        const lane = (l: number) => [
          new Vec2(e.x + nx * w * 0.5, e.y + ny * w * 0.5),
          new Vec2(e.x + e.dirX * l + nx * w * 0.5, e.y + e.dirY * l + ny * w * 0.5),
          new Vec2(e.x + e.dirX * l - nx * w * 0.5, e.y + e.dirY * l - ny * w * 0.5),
          new Vec2(e.x - nx * w * 0.5, e.y - ny * w * 0.5),
        ];
        g.fillStyle(0xe0533d, 0.12).fillPoints(lane(len), true);
        g.fillStyle(0xe0533d, 0.3).fillPoints(lane(len * k), true);
        g.lineStyle(2, 0xff7a5a, 0.7).strokePoints(lane(len), true);
      } else if (b.type === 'caster' && e.castCooldown > 0 && e.castCooldown < SIGIL_SEC) {
        const k = 1 - e.castCooldown / SIGIL_SEC;
        const r = e.radius * (1.1 + 0.5 * k);
        const spin = timeMs / 300;
        g.lineStyle(2, 0x9cff6a, 0.4 + 0.5 * k).strokeCircle(e.x, e.y + e.radius * 0.4, r);
        for (let i = 0; i < 6; i++) {
          const a = spin + (i / 6) * Math.PI * 2;
          g.fillStyle(0xc8ff9a, 0.4 + 0.6 * k).fillCircle(
            e.x + Math.cos(a) * r,
            e.y + e.radius * 0.4 + Math.sin(a) * r * 0.5,
            2 + k * 1.5,
          );
        }
      }
    }
  }

  /**
   * Burning: one flame per burn stack rising off the enemy; one stack from igniting, a pulsing
   * warning ring. Poisoned: green bubbles; weakened by Venom, a sickly ring at its feet.
   */
  private drawStatuses(g: Phaser.GameObjects.Graphics, timeMs: number, enemies: readonly Enemy[]): void {
    const t = timeMs / 1000;
    for (const e of enemies) {
      if (!e.active) continue;
      const r = e.radius;
      if (e.burnStacks > 0) {
        const n = Math.min(e.burnStacks, 9);
        for (let i = 0; i < n; i++) {
          const phase = (t * 1.6 + i / n + e.uid * 0.37) % 1;
          const x = e.x + Math.sin(i * 2.4 + e.uid) * r * 0.65;
          const y = e.y - r * 0.1 - phase * r * 1.5;
          const size = (1 - phase) * 4 + 1.5;
          g.fillStyle(i % 2 === 0 ? 0xff6a2a : 0xffc04a, 0.9 * (1 - phase)).fillCircle(x, y, size);
        }
        if (e.igniteDamage > 0 && e.burnStacks === e.burnMax - 1) {
          const pulse = 0.5 + 0.5 * Math.sin(timeMs / 50);
          g.lineStyle(2, 0xff6a2a, 0.5 + 0.5 * pulse).strokeCircle(e.x, e.y, r + 4 + pulse * 3);
        }
      }
      if (e.poisonTime > 0) {
        if (e.poisonVuln > 0)
          g.lineStyle(2, 0x6fdc5a, 0.55).strokeEllipse(e.x, e.y + r * 0.8, r * 2.2, r * 0.8);
        for (let i = 0; i < 3; i++) {
          const phase = (t * 0.9 + i / 3 + e.uid * 0.61) % 1;
          const x = e.x + Math.sin(i * 2.1 + e.uid * 1.3 + t * 2) * r * 0.7;
          const y = e.y + r * 0.3 - phase * r * 1.3;
          g.lineStyle(1.5, 0x9cff6a, 0.85 * (1 - phase)).strokeCircle(x, y, 1.5 + phase * 3);
        }
      }
    }
  }
}
