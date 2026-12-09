/**
 * The valley's mood (visual polish V1): falling leaves, low drifting mist, a soft vignette, and
 * the light: late-afternoon gold at the start of a run, warming to orange and then a deep rosy
 * dusk as the boss nears. Leaves and mist stop with "Reduce effects"; the vignette and the light
 * stay (they cost nothing and carry the mood). Cosmetic only.
 */
import Phaser from 'phaser';
import { Autumn, ValleyKeys, VIGNETTE_H, VIGNETTE_W } from '../art/valley';
import { Depth } from '../depth';
import { LIGHT_START, lightAt } from '../fx/light';
import { cosmeticRng } from '../fx/cosmeticRng';

const MIST_BLOBS = 3;

export class Ambience {
  /** All null with `?lite` (tests without a GPU): nothing is drawn. */
  private readonly leaves: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private readonly mist: Phaser.GameObjects.Image[] = [];
  private readonly light: Phaser.GameObjects.Rectangle | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    /** Run time (s) when the boss arrives; the light reaches dusk then. */
    private readonly bossAtSec: number,
    /** False with "Reduce effects": no leaves or mist. */
    private readonly full: () => boolean,
    lite = false,
  ) {
    if (lite) return;
    const cam = scene.cameras.main;
    const rng = cosmeticRng();
    this.leaves = scene.add
      .particles(0, 0, ValleyKeys.leaf, {
        // Anywhere over the view (a little wider, and from above it), relative to the emitter.
        emitZone: {
          type: 'random',
          source: {
            getRandomPoint: (p: Phaser.Types.Math.Vector2Like) => {
              p.x = rng.range(-80, cam.width + 80);
              p.y = rng.range(-80, cam.height);
            },
          },
        },
        lifespan: 5200,
        speedX: { min: -10, max: 30 },
        speedY: { min: 18, max: 42 },
        rotate: { start: 0, end: 420 },
        scale: { min: 0.9, max: 1.5 },
        alpha: { start: 0.95, end: 0 },
        tint: [...Autumn.leaves],
        frequency: 160,
        quantity: 1,
      })
      .setDepth(Depth.effects - 2);
    for (let i = 0; i < MIST_BLOBS; i++) {
      this.mist.push(
        scene.add
          .image(
            (cam.width / MIST_BLOBS) * (i + 0.5),
            cam.height * (0.3 + 0.5 * ((i * 0.37) % 1)),
            ValleyKeys.blob,
          )
          .setScrollFactor(0)
          .setScale(7 + (i % 3) * 2, 3 + (i % 2))
          .setTint(0xe8d8c0)
          .setAlpha(0.07)
          .setDepth(Depth.effects - 3),
      );
    }
    this.light = scene.add
      .rectangle(0, 0, cam.width, cam.height, LIGHT_START)
      .setOrigin(0)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setDepth(Depth.overlay - 2);
    scene.add
      .image(0, 0, ValleyKeys.vignette)
      .setOrigin(0)
      .setScrollFactor(0)
      .setScale(cam.width / VIGNETTE_W, cam.height / VIGNETTE_H)
      .setDepth(Depth.overlay - 1);
  }

  update(timeSec: number, dt: number): void {
    if (!this.leaves || !this.light) return;
    const view = this.scene.cameras.main.worldView;
    const full = this.full();
    this.leaves.setPosition(view.x, view.y);
    if (full !== this.leaves.emitting) {
      if (full) this.leaves.start();
      else this.leaves.stop();
    }
    const w = this.scene.cameras.main.width;
    for (const [i, m] of this.mist.entries()) {
      m.setVisible(full);
      m.x += (6 + i * 2) * dt;
      if (m.x - m.displayWidth / 2 > w) m.x = -m.displayWidth / 2;
    }
    this.light.setFillStyle(lightAt(this.bossAtSec > 0 ? timeSec / this.bossAtSec : 0));
  }
}
