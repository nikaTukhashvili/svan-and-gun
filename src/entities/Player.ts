import Phaser from 'phaser';
import { Depth } from '../scenes/depth';
import { TextureKeys } from '../scenes/placeholderTextures';

/**
 * The Svan: an Arcade circle body that collides with obstacles, drawn as the hero (art/creatures.ts)
 * holding a rifle that shows his aim. He faces his aim, and sways a little while walking.
 */
export class Player extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;
  private readonly barrel: Phaser.GameObjects.Image;
  private readonly radiusPx: number;

  constructor(scene: Phaser.Scene, x: number, y: number, radiusPx: number) {
    super(scene, x, y, TextureKeys.player);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    // Texture is a little larger than the body (outline); centre the circle in it.
    const offset = this.width / 2 - radiusPx;
    this.body.setCircle(radiusPx, offset, offset);
    this.setCollideWorldBounds(true);
    this.setDepth(Depth.player);

    this.radiusPx = radiusPx;
    // Held at the grip, a little in front of his chest.
    this.barrel = scene.add
      .image(x, y, TextureKeys.rifle)
      .setOrigin(0.12, 0.5)
      .setDepth(Depth.player + 1);
  }

  /** dx, dy: normalised direction; speed in px/s. */
  move(dx: number, dy: number, speed: number): void {
    this.body.setVelocity(dx * speed, dy * speed);
  }

  stop(): void {
    this.body.setVelocity(0, 0);
  }

  aim(angle: number): void {
    const left = Math.cos(angle) < 0;
    this.setFlipX(left);
    // Never upside down; in front of him when aiming down, behind him when aiming up.
    this.barrel
      .setPosition(this.x, this.y + this.radiusPx * 0.25)
      .setRotation(angle)
      .setFlipY(left)
      .setDepth(Math.sin(angle) > -0.2 ? Depth.player + 1 : Depth.player - 1);
  }

  /** Walk sway (cosmetic): a small side-to-side tilt while moving. */
  animate(timeMs: number, moving: boolean): void {
    this.setRotation(moving ? Math.sin(timeMs / 85) * 0.08 : 0);
  }

  /** Blink while invulnerable after a hit. */
  setBlinking(on: boolean, timeMs: number): void {
    const alpha = on ? (Math.floor(timeMs / 80) % 2 === 0 ? 0.35 : 1) : 1;
    this.setAlpha(alpha);
    this.barrel.setAlpha(alpha);
  }

  /** Dash trail: a fading copy of the Svan left behind each frame of a dash (cosmetic). */
  leaveAfterimage(): void {
    const ghost = this.scene.add
      .image(this.x, this.y, TextureKeys.player)
      .setFlipX(this.flipX)
      .setAlpha(0.45)
      .setTint(0x9fd8ff)
      .setDepth(Depth.player - 2);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scale: 0.8,
      duration: 220,
      onComplete: () => ghost.destroy(),
    });
  }

  /** Purple while slowed by a Rokapi curse. */
  setSlowed(on: boolean): void {
    if (on) this.setTint(0xb48cff);
    else this.clearTint();
  }

  override destroy(fromScene?: boolean): void {
    this.barrel.destroy(fromScene);
    super.destroy(fromScene);
  }
}
