/**
 * A tactile card (docs/VISUAL_PLAN.md, V5): a drop shadow, a body with a coloured band and stroke,
 * and a face that lifts on hover and sinks while pressed. The outer container is the hit area and
 * never moves, so the card's centre stays where tests and fingers expect it; only the face moves.
 * Put the card's text into `face`.
 */
import Phaser from 'phaser';
import { UiColors } from '../config';
import { sfxFor } from '../scenes/audio/Sfx';

const LIFT = 7;
const SINK = 2;
const BAND_H = 6;
const SHADOW_Y = 8;

export interface CardFrame {
  /** Outer container: position, hit area, entrance tweens. */
  root: Phaser.GameObjects.Container;
  /** Lifts on hover: add the card's content here. */
  face: Phaser.GameObjects.Container;
  /** Set the look by hand (keyboard focus, drag). */
  setState(state: 'idle' | 'hover' | 'press'): void;
}

export interface CardFrameOptions {
  fill?: number;
  hoverFill?: number;
  /** Stroke width of the coloured border. */
  stroke?: number;
  /** Wire hover/press looks and the hover tick (default true). */
  interactive?: boolean;
}

export function createCardFrame(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  opts: CardFrameOptions = {},
): CardFrame {
  const fill = opts.fill ?? UiColors.panel;
  const hoverFill = opts.hoverFill ?? 0x2c323d;
  const shadow = scene.add.rectangle(0, SHADOW_Y, w - 6, h, 0x000000, 0.45);
  const body = scene.add.rectangle(0, 0, w, h, fill).setStrokeStyle(opts.stroke ?? 3, color);
  const band = scene.add.rectangle(0, -h / 2 + BAND_H / 2 + 1.5, w - 3, BAND_H, color, 0.9);
  // A soft coloured glow just outside the border, shown on hover.
  const glow = scene.add
    .rectangle(0, 0, w + 10, h + 10)
    .setStrokeStyle(4, color, 1)
    .setAlpha(0);
  const face = scene.add.container(0, 0, [glow, body, band]);
  const root = scene.add.container(x, y, [shadow, face]).setSize(w, h);

  let tween: Phaser.Tweens.Tween | null = null;
  let state: 'idle' | 'hover' | 'press' = 'idle';
  const setState = (next: 'idle' | 'hover' | 'press') => {
    if (next === state) return;
    state = next;
    tween?.stop();
    const fy = next === 'hover' ? -LIFT : next === 'press' ? SINK : 0;
    body.setFillStyle(next === 'idle' ? fill : hoverFill);
    tween = scene.tweens.add({
      targets: face,
      y: fy,
      scale: next === 'press' ? 0.98 : 1,
      duration: next === 'press' ? 60 : 120,
      ease: next === 'idle' ? 'Quad.easeOut' : 'Back.easeOut',
    });
    scene.tweens.add({ targets: glow, alpha: next === 'idle' ? 0 : 0.35, duration: 120 });
    scene.tweens.add({
      targets: shadow,
      y: SHADOW_Y + (next === 'hover' ? LIFT : 0),
      alpha: next === 'hover' ? 0.32 : 0.45,
      duration: 120,
    });
  };
  root.once(Phaser.GameObjects.Events.DESTROY, () => tween?.stop());

  if (opts.interactive ?? true) {
    root.setInteractive({ useHandCursor: true });
    const sfx = sfxFor(scene.game);
    root.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
      sfx.play('hover');
      setState('hover');
    });
    root.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => setState('idle'));
    root.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => setState('press'));
    root.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => setState('hover'));
  }
  return { root, face, setState };
}
