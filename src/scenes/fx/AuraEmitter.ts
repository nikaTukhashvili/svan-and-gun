/**
 * Element auras for UI screens (docs/VISUAL_PLAN.md, V5b/V5c): things on screen (a gun chamber, the
 * Svan's chokha) give off their element continuously. Fire = rising embers, poison = drips,
 * frost = mist and ice glints, lightning = sparks and short jagged arcs. One emitter per kind for
 * the whole screen, stepped on a timer; the sources can change at any time (a redraw) without the
 * particles in flight blinking out. Cosmetic only: Math.random, constants in code.
 */
import Phaser from 'phaser';
import type { AuraKind } from '../../ui/moduleStyle';
import { TextureKeys } from '../placeholderTextures';

/** Particles per second for one source at rate 1 (times its rate, times the effects setting). */
const PER_SEC: Record<Exclude<AuraKind, 'gleam'>, number> = {
  flame: 7,
  drip: 2.6,
  frost: 4.5,
  arc: 3.5,
};
/** How often the auras are stepped and lightning arcs redrawn (ms). */
const TICK_MS = 60;
/** Chance per tick that a lightning source shows an arc (times its rate). */
const ARC_CHANCE = 0.22;

export interface AuraSource {
  /** Centre and size of the area the aura comes off. */
  x: number;
  y: number;
  w: number;
  h: number;
  color: number;
  aura: readonly AuraKind[];
  /** Strength: 1 = normal. */
  rate: number;
}

interface Live extends AuraSource {
  /** Particles owed per kind (fractions carry over between ticks). */
  owed: Partial<Record<AuraKind, number>>;
}

type EmitterKey = 'flame' | 'drip' | 'frost' | 'glint' | 'spark' | 'dust';

export class AuraEmitter {
  private readonly arcs: Phaser.GameObjects.Graphics;
  private readonly emitters: Record<EmitterKey, Phaser.GameObjects.Particles.ParticleEmitter>;
  private readonly timer: Phaser.Time.TimerEvent;
  private sources: Live[] = [];

  constructor(
    scene: Phaser.Scene,
    /** 0..1 from the "Reduce effects" setting. */
    private readonly intensity: () => number,
    depth: number,
  ) {
    this.arcs = scene.add.graphics().setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    const make = (texture: string, config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig) =>
      scene.add.particles(0, 0, texture, { ...config, emitting: false }).setDepth(depth);
    this.emitters = {
      // Embers that rise and flicker out.
      flame: make(TextureKeys.fxDot, {
        speedY: { min: -70, max: -25 },
        speedX: { min: -12, max: 12 },
        lifespan: { min: 450, max: 850 },
        scale: { start: 0.42, end: 0 },
        alpha: { start: 1, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
      }),
      // Drops that fall from the lower edge.
      drip: make(TextureKeys.fxDot, {
        speedY: { min: 5, max: 25 },
        gravityY: 340,
        lifespan: { min: 500, max: 700 },
        scale: { start: 0.3, end: 0.18 },
        alpha: { start: 1, end: 0.15 },
      }),
      // Cold mist drifting off.
      frost: make(TextureKeys.fxDot, {
        speed: { min: 6, max: 22 },
        lifespan: { min: 900, max: 1400 },
        scale: { start: 0.5, end: 1.5 },
        alpha: { start: 0.4, end: 0 },
      }),
      // Ice glints.
      glint: make(TextureKeys.fxChip, {
        speed: { min: 4, max: 14 },
        lifespan: { min: 250, max: 420 },
        scale: { start: 0.9, end: 0 },
        rotate: { min: 0, max: 360 },
        alpha: { start: 1, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
      }),
      // Electric sparks (also the sparks of a lock-in puff).
      spark: make(TextureKeys.fxDot, {
        speed: { min: 60, max: 150 },
        lifespan: { min: 110, max: 220 },
        scale: { start: 0.3, end: 0 },
        alpha: { start: 1, end: 0 },
        blendMode: Phaser.BlendModes.ADD,
      }),
      // A puff of dust when something locks in.
      dust: make(TextureKeys.fxDot, {
        speed: { min: 20, max: 70 },
        lifespan: { min: 250, max: 450 },
        scale: { start: 0.6, end: 1.4 },
        alpha: { start: 0.45, end: 0 },
      }),
    };
    this.timer = scene.time.addEvent({ delay: TICK_MS, loop: true, callback: () => this.tick() });
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.timer.remove(false));
  }

  /** Replace what gives off auras (a redraw). Sources at the same spot keep their carry-over. */
  setSources(sources: readonly AuraSource[]): void {
    const old = this.sources;
    this.sources = sources.map((s) => ({
      ...s,
      owed: old.find((o) => o.x === s.x && o.y === s.y)?.owed ?? {},
    }));
    this.arcs.clear();
  }

  /** The source nearest to (x, y), if one is within a few px. */
  sourceAt(x: number, y: number): AuraSource | null {
    return this.sources.find((s) => Math.abs(s.x - x) < 2 && Math.abs(s.y - y) < 2) ?? null;
  }

  /** Give off a source's auras at once, `times` as many as it gives off in a second. */
  burst(source: AuraSource, times = 1): void {
    for (const kind of source.aura) {
      if (kind === 'gleam') continue;
      this.emit(source, kind, Math.ceil(PER_SEC[kind] * source.rate * times));
    }
  }

  /** Something locked in at (x, y): a dust puff and sparks in `color`. */
  puff(x: number, y: number, color: number, dustY = y): void {
    const k = this.intensity();
    this.emitters.dust.setParticleTint(0xb8ad9a);
    this.emitters.dust.explode(Math.round(8 * k), x, dustY);
    this.emitters.spark.setParticleTint(color);
    this.emitters.spark.explode(Math.round(10 * k), x, y);
  }

  private tick(): void {
    const k = this.intensity();
    const dt = TICK_MS / 1000;
    this.arcs.clear();
    for (const s of this.sources) {
      for (const kind of s.aura) {
        if (kind === 'gleam') continue;
        const owed = (s.owed[kind] ?? 0) + PER_SEC[kind] * s.rate * k * dt;
        const n = Math.floor(owed);
        s.owed[kind] = owed - n;
        if (n > 0) this.emit(s, kind, n);
        // Cosmetic randomness only (not gameplay).
        if (kind === 'arc' && Math.random() < ARC_CHANCE * s.rate * k) this.drawArc(s);
      }
    }
  }

  private emit(s: AuraSource, kind: Exclude<AuraKind, 'gleam'>, n: number): void {
    const e = this.emitters;
    // Cosmetic randomness only (not gameplay).
    const rx = () => s.x + (Math.random() - 0.5) * s.w * 0.9;
    const ry = () => s.y + (Math.random() - 0.5) * s.h;
    for (let j = 0; j < n; j++) {
      switch (kind) {
        case 'flame':
          e.flame.setParticleTint(Math.random() < 0.35 ? 0xffd27a : s.color);
          e.flame.emitParticleAt(rx(), s.y - s.h / 2 + 2, 1);
          break;
        case 'drip':
          e.drip.setParticleTint(s.color);
          e.drip.emitParticleAt(rx(), s.y + s.h / 2, 1);
          break;
        case 'frost':
          e.frost.setParticleTint(lighten(s.color, 0.5));
          e.frost.emitParticleAt(rx(), ry(), 1);
          if (Math.random() < 0.35) {
            e.glint.setParticleTint(0xeaf8ff);
            e.glint.emitParticleAt(rx(), ry(), 1);
          }
          break;
        case 'arc':
          e.spark.setParticleTint(Math.random() < 0.5 ? 0xffffff : s.color);
          e.spark.emitParticleAt(rx(), ry(), 1);
          break;
      }
    }
  }

  /** A short jagged bolt across or out of a lightning source (shown for one tick). */
  private drawArc(s: AuraSource): void {
    // Cosmetic randomness only (not gameplay).
    const up = Math.random() < 0.4;
    const x0 = s.x - s.w / 2 + 4;
    const x1 = up ? s.x + (Math.random() - 0.5) * s.w * 0.6 : s.x + s.w / 2 - 4;
    const y0 = s.y + (Math.random() - 0.5) * s.h * 0.6;
    const y1 = up ? s.y - s.h / 2 - 14 - Math.random() * 10 : s.y + (Math.random() - 0.5) * s.h * 0.6;
    const steps = 5;
    const pts: Phaser.Math.Vector2[] = [];
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      const jitter = j === 0 || j === steps ? 0 : (Math.random() - 0.5) * 12;
      pts.push(new Phaser.Math.Vector2(x0 + (x1 - x0) * t + jitter * 0.4, y0 + (y1 - y0) * t + jitter));
    }
    this.arcs.lineStyle(3, s.color, 0.6).strokePoints(pts, false);
    this.arcs.lineStyle(1.2, 0xffffff, 0.95).strokePoints(pts, false);
  }
}

/** Mix a colour towards `to` by `k` (0..1). */
export function mixColor(c: number, to: number, k: number): number {
  const ch = (shift: number) => {
    const a = (c >> shift) & 255;
    const b = (to >> shift) & 255;
    return Math.round(a + (b - a) * k) << shift;
  };
  return ch(16) | ch(8) | ch(0);
}
export const darken = (c: number, k: number): number => mixColor(c, 0x000000, k);
export const lighten = (c: number, k: number): number => mixColor(c, 0xffffff, k);
