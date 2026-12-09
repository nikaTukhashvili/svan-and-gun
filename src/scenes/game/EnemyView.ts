import Phaser from 'phaser';
import { u } from '../../core/math';
import type { EnemySystem } from '../../systems/enemies';
import { Depth } from '../depth';
import type { Particles } from '../fx/Particles';
import { ELITE_RING_RADIUS, FACING_SHAPES, SHADOW_WIDTH, TextureKeys } from '../placeholderTextures';

/** Shadow width as a multiple of the enemy's radius, and how far below its centre it sits. */
const SHADOW_SCALE = 2.3;
const SHADOW_DROP = 0.75;
/** Spawn-in: the creature grows out of the ground over this long (ms), with a dust puff. */
const SPAWN_MS = 280;
const DUST = 0x8a6e4b;
/** Idle life: bob speed (rad/s), squash amount, waddle tilt (rad); hit squash. */
const BOB_SPEED = 9;
const BOB = 0.06;
const WADDLE = 0.08;
const HIT_SQUASH = 0.16;

/**
 * Hit / wind-up flash (white), frozen (ice fill), chilled (blue tint), burning (orange tint),
 * poisoned (green tint) or plain. Burning and poisoned at once alternate between the two.
 */
type Look = 'flash' | 'frozen' | 'chilled' | 'burning' | 'poisoned' | 'plain';

/**
 * One sprite (+ elite ring and shadow) per enemy pool slot, mirrored from EnemySystem every frame.
 * Wind-ups flash white (Phaser 4: setTint + TintModes.FILL; setTintFill no longer exists).
 *
 * Life (visual polish V2, all cosmetic, from the clock and the uid): creatures bob and squash,
 * waddle while walking, squash when hit, and grow out of a dust puff when they spawn. Top-down
 * creatures (Ali, Ochopintre) turn to face where they go; the rest are mirrored to face it.
 * Elites wear a slowly turning crown ring.
 */
export class EnemyView {
  private readonly images: Phaser.GameObjects.Image[] = [];
  private readonly rings: Phaser.GameObjects.Image[] = [];
  private readonly shadows: Phaser.GameObjects.Image[] = [];
  private readonly uids: number[] = [];
  private readonly looks: Look[] = [];
  /** Clock time (ms) each slot's creature appeared, for the spawn-in. */
  private readonly spawnedAt: number[] = [];

  constructor(
    scene: Phaser.Scene,
    private readonly system: EnemySystem,
    private readonly particles?: Particles,
  ) {
    for (let i = 0; i < system.capacity; i++) {
      this.shadows.push(scene.add.image(0, 0, TextureKeys.shadow).setVisible(false).setDepth(Depth.shadows));
      this.rings.push(
        scene.add
          .image(0, 0, TextureKeys.eliteRing)
          .setVisible(false)
          .setDepth(Depth.enemies - 1),
      );
      this.images.push(scene.add.image(0, 0, TextureKeys.player).setVisible(false).setDepth(Depth.enemies));
      this.uids.push(0);
      this.looks.push('plain');
      this.spawnedAt.push(0);
    }
  }

  sync(timeMs: number): void {
    const blinkOn = Math.floor(timeMs / 70) % 2 === 0;
    const burnTurn = Math.floor(timeMs / 220) % 2 === 0;
    const t = timeMs / 1000;
    for (const e of this.system.enemies) {
      const img = this.images[e.index]!;
      const ring = this.rings[e.index]!;
      const shadow = this.shadows[e.index]!;
      if (!e.active) {
        if (img.visible) {
          img.setVisible(false);
          ring.setVisible(false);
          shadow.setVisible(false);
        }
        continue;
      }

      if (this.uids[e.index] !== e.uid) {
        // A new enemy in this slot.
        this.uids[e.index] = e.uid;
        img
          .setTexture(e.isBoss ? TextureKeys.boss : TextureKeys.enemy(e.def.id))
          .setRotation(0)
          .setFlipX(false)
          .setAlpha(1)
          .setVisible(true);
        this.spawnedAt[e.index] = timeMs;
        this.particles?.burst('puff', e.x, e.y + e.radius * 0.6, e.isBoss ? 18 : e.elite ? 8 : 4, DUST);
        ring.setVisible(e.elite).setScale((e.radius + 6) / ELITE_RING_RADIUS);
        shadow.setVisible(true).setScale((e.radius * SHADOW_SCALE) / SHADOW_WIDTH);
        this.setLook(e.index, 'plain');
      }

      // Size: elites are drawn larger (config.enemies.elite.scale); grow in after spawning.
      const base = e.radius / u(e.def.radius);
      const k = Math.min(1, (timeMs - this.spawnedAt[e.index]!) / SPAWN_MS);
      const grow = k * (2 - k);
      // Bob and squash (less while standing), a hit squash; frozen creatures hold still.
      const moving = e.vx * e.vx + e.vy * e.vy > 4;
      const phase = t * BOB_SPEED + e.uid * 1.7;
      const frozen = e.frozenTime > 0;
      let sy = frozen ? 1 : 1 + Math.sin(phase) * BOB * (moving ? 1 : 0.5);
      let sx = 2 - sy;
      if (e.hitFlash > 0 && !frozen) {
        sx *= 1 + HIT_SQUASH;
        sy *= 1 - HIT_SQUASH;
      }
      img.setScale(base * grow * sx, base * grow * sy);
      img.setPosition(e.x, e.y);
      shadow.setPosition(e.x, e.y + e.radius * SHADOW_DROP);
      if (e.elite) {
        const pulse = 0.75 + 0.25 * Math.sin(t * 4 + e.uid);
        ring
          .setPosition(e.x, e.y)
          .setRotation(t * 0.8)
          .setAlpha(pulse);
      }
      if (FACING_SHAPES.has(e.def.visual.shape)) {
        const fx = e.state === 'windup' ? e.dirX : e.vx;
        const fy = e.state === 'windup' ? e.dirY : e.vy;
        if (fx * fx + fy * fy > 1) img.setRotation(Math.atan2(fy, fx));
      } else {
        if (e.vx < -1) img.setFlipX(true);
        else if (e.vx > 1) img.setFlipX(false);
        img.setRotation(moving && !frozen ? Math.sin(phase) * WADDLE : 0);
      }
      const flash = e.hitFlash > 0 || (e.state === 'windup' && blinkOn);
      const burning = e.burnStacks > 0;
      const poisoned = e.poisonTime > 0;
      this.setLook(
        e.index,
        flash
          ? 'flash'
          : e.frozenTime > 0
            ? 'frozen'
            : e.chillStacks > 0
              ? 'chilled'
              : burning && (!poisoned || burnTurn)
                ? 'burning'
                : poisoned
                  ? 'poisoned'
                  : 'plain',
      );
      img.setAlpha(e.state === 'stunned' ? 0.55 : 1);
    }
  }

  private setLook(i: number, look: Look): void {
    if (this.looks[i] === look) return;
    this.looks[i] = look;
    const img = this.images[i]!;
    if (look === 'flash') img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else if (look === 'frozen') img.setTint(0xbfe8ff).setTintMode(Phaser.TintModes.FILL);
    else if (look === 'chilled') img.setTint(0x8fd0ff).setTintMode(Phaser.TintModes.MULTIPLY);
    else if (look === 'burning') img.setTint(0xff8a50).setTintMode(Phaser.TintModes.MULTIPLY);
    else if (look === 'poisoned') img.setTint(0x8fe070).setTintMode(Phaser.TintModes.MULTIPLY);
    else img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
  }
}
