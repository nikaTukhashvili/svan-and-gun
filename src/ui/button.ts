import Phaser from 'phaser';
import { UiColors } from '../config';
import { sfxFor } from '../scenes/audio/Sfx';
import { makePressable, shakeX } from './juice';

export interface ButtonOptions {
  width?: number;
  fontSize?: number;
  enabled?: boolean;
  /** Disabled, but a click on it says no (error sound and a shake) instead of doing nothing. */
  refuse?: boolean;
}

/**
 * Text button: a box with a label. Hover highlights and grows it with a soft tick, holding squashes
 * it, and the release springs back, clicks and runs the callback (`makePressable`).
 */
export function createButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  opts: ButtonOptions = {},
): Phaser.GameObjects.Text {
  const enabled = opts.enabled ?? true;
  const text = scene.add
    .text(x, y, label, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: `${opts.fontSize ?? 28}px`,
      color: enabled ? UiColors.text : UiColors.textDim,
      backgroundColor: '#1f232b',
      padding: { x: 24, y: 10 },
      fixedWidth: opts.width ?? 280,
      align: 'center',
    })
    .setOrigin(0.5);

  if (enabled) {
    text.setInteractive({ useHandCursor: true });
    makePressable(scene, text, {
      onClick,
      onState: (state) => {
        if (state === 'idle') text.setBackgroundColor('#1f232b').setColor(UiColors.text);
        else if (state === 'hover') text.setBackgroundColor('#2c323d').setColor(UiColors.accent);
        else text.setBackgroundColor('#171a20').setColor(UiColors.accent);
      },
    });
  } else if (opts.refuse) {
    text.setInteractive();
    text.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      sfxFor(scene.game).play('error');
      shakeX(scene, text);
    });
  }
  return text;
}
