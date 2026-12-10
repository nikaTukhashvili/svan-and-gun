/**
 * Shared particle bursts for the visual polish (docs/VISUAL_PLAN.md, V0). One pooled emitter per
 * kind; `burst()` tints it and explodes `count × intensity` particles at a point. The intensity
 * comes from the "Reduce effects" setting (1 = full, less = fewer particles), read on every burst
 * so changing the setting mid-run applies at once. Cosmetic only: Phaser's own random drives the
 * spread, never the gameplay RNG.
 *
 * Visual constants live here and in the other scene files (decided 2026-12-10): they are not
 * gameplay numbers, so they stay out of public/data.
 */
import Phaser from 'phaser';
import { Depth } from '../depth';
import { TextureKeys } from '../placeholderTextures';

export type ParticleKind = 'spark' | 'puff' | 'debris' | 'ember';

/** Effect strength with "Reduce effects" on. */
export const REDUCED_INTENSITY = 0.5;

const CONFIGS: Record<
  ParticleKind,
  { texture: string; config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig }
> = {
  // Quick bright streaks: hits, impacts.
  spark: {
    texture: TextureKeys.fxDot,
    config: {
      speed: { min: 120, max: 320 },
      lifespan: { min: 120, max: 260 },
      scale: { start: 0.45, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
    },
  },
  // Soft clouds: deaths, dust, smoke.
  puff: {
    texture: TextureKeys.fxDot,
    config: {
      speed: { min: 20, max: 90 },
      lifespan: { min: 350, max: 600 },
      scale: { start: 0.9, end: 2.2 },
      alpha: { start: 0.55, end: 0 },
    },
  },
  // Chunks that fly out and drop: deaths, broken props.
  debris: {
    texture: TextureKeys.fxChip,
    config: {
      speed: { min: 90, max: 240 },
      lifespan: { min: 380, max: 650 },
      scale: { start: 1.1, end: 0.4 },
      alpha: { start: 1, end: 0 },
      rotate: { min: 0, max: 360 },
      gravityY: 380,
    },
  },
  // Glowing bits that drift up: fire.
  ember: {
    texture: TextureKeys.fxDot,
    config: {
      speed: { min: 15, max: 60 },
      angle: { min: 240, max: 300 },
      lifespan: { min: 500, max: 900 },
      scale: { start: 0.4, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
    },
  },
};

export class Particles {
  private readonly emitters: Record<ParticleKind, Phaser.GameObjects.Particles.ParticleEmitter>;
  /** Particles emitted so far (test hook). */
  emitted = 0;

  constructor(
    scene: Phaser.Scene,
    /** 0..1: 1 = full effects; REDUCED_INTENSITY with "Reduce effects" on. */
    private readonly intensity: () => number,
    /** Draw depth of the emitters; overlay scenes pass one above their UI. */
    depth: number = Depth.effects - 1,
  ) {
    const make = (kind: ParticleKind) =>
      scene.add
        .particles(0, 0, CONFIGS[kind].texture, { ...CONFIGS[kind].config, emitting: false })
        .setDepth(depth);
    this.emitters = {
      spark: make('spark'),
      puff: make('puff'),
      debris: make('debris'),
      ember: make('ember'),
    };
  }

  /** True when ambient and decorative effects (trails, falling leaves) should run. */
  get full(): boolean {
    return this.intensity() >= 1;
  }

  burst(kind: ParticleKind, x: number, y: number, count: number, tint = 0xffffff): void {
    const n = Math.round(count * this.intensity());
    if (n <= 0) return;
    const e = this.emitters[kind];
    e.setParticleTint(tint);
    e.explode(n, x, y);
    this.emitted += n;
  }
}
