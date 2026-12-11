/**
 * Framed buttons for the main menu and the pause screen: a dark walnut plate with a gold border and
 * cut corners, a serif label, and diamonds at both ends that slide out and brighten when the button
 * is focused (by the mouse or the arrow keys). Press feel comes from `makePressable`.
 */
import Phaser from 'phaser';
import { sfxFor } from '../scenes/audio/Sfx';
import { makePressable, punch, shakeX } from './juice';
import { fillDiamond, Ornate, UiFonts } from './theme';

const V = Phaser.Math.Vector2;

export interface MenuButtonOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  /** A small dim label at the right end (a key hint such as "Esc"). */
  hint?: string;
  /** Red instead of gold when focused (Quit). */
  danger?: boolean;
  /** The diamonds at both ends (default true); off for small buttons in a tight row. */
  ends?: boolean;
}

export interface MenuButton {
  readonly root: Phaser.GameObjects.Container;
  setFocused(on: boolean): void;
  /** Disabled: dimmed, and a click says no (error sound and a shake) instead of running it. */
  setEnabled(on: boolean): void;
  /** Change the label (shown in capitals). */
  setLabel(label: string): void;
  /** Run it as if clicked (keyboard): the click sound, a punch and the callback. */
  activate(): void;
}

type Look = 'idle' | 'lit' | 'press';

export function createMenuButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  opts: MenuButtonOptions = {},
): MenuButton {
  const w = opts.width ?? 300;
  const h = opts.height ?? 52;
  const accent = opts.danger ? Ornate.danger : Ornate.gold;
  const accentCss = opts.danger ? '#f08a70' : Ornate.goldCss;

  const plate = scene.add.graphics();
  const text = scene.add
    .text(0, 1, label.toUpperCase(), {
      fontFamily: UiFonts.display,
      fontSize: `${opts.fontSize ?? 22}px`,
      fontStyle: 'bold',
      color: Ornate.cream,
    })
    .setOrigin(0.5)
    .setLetterSpacing(3)
    .setShadow(0, 2, '#000000', 3, false, true);
  const hint = opts.hint
    ? scene.add
        .text(w / 2 - 34, 1, opts.hint, {
          fontFamily: UiFonts.body,
          fontSize: '13px',
          color: Ornate.creamDim,
        })
        .setOrigin(0.5)
    : null;
  const left = scene.add.graphics();
  const right = scene.add.graphics();
  const root = scene.add.container(x, y, [plate, text, left, right, ...(hint ? [hint] : [])]);
  left.setVisible(opts.ends ?? true);
  right.setVisible(opts.ends ?? true);
  root.setSize(w, h);

  const cut = 10;
  const outline = (inset: number) => {
    const x0 = -w / 2 + inset;
    const y0 = -h / 2 + inset;
    const x1 = w / 2 - inset;
    const y1 = h / 2 - inset;
    const c = Math.max(2, cut - inset * 0.6);
    return [
      new V(x0 + c, y0),
      new V(x1 - c, y0),
      new V(x1, y0 + c),
      new V(x1, y1 - c),
      new V(x1 - c, y1),
      new V(x0 + c, y1),
      new V(x0, y1 - c),
      new V(x0, y0 + c),
    ];
  };

  let focused = false;
  let enabled = true;
  const run = () => {
    if (enabled) onClick();
    else {
      sfxFor(scene.game).play('error');
      shakeX(scene, root);
    }
  };
  let hovered = false;
  let pressed = false;
  let look: Look | null = null;
  let slide: Phaser.Tweens.Tween | null = null;

  const draw = (next: Look) => {
    if (next === look) return;
    look = next;
    const lit = next !== 'idle';
    plate.clear();
    plate.fillStyle(0x000000, 0.5);
    plate.fillPoints(
      outline(0).map((p) => new V(p.x + 3, p.y + 4)),
      true,
    );
    plate.fillStyle(next === 'press' ? Ornate.platePress : lit ? Ornate.plateHover : Ornate.plate, 0.96);
    plate.fillPoints(outline(0), true);
    // Top sheen.
    const sheen = next === 'press' ? 0.01 : lit ? 0.025 : 0.015;
    for (let i = 0; i < 3; i++) {
      plate.fillStyle(0xffffff, sheen);
      plate.fillRect(-w / 2 + cut, -h / 2 + 3, w - cut * 2, (h / 2 - 4) * (1 - i * 0.3));
    }
    if (lit) {
      // A soft glow of the accent behind the label.
      plate.fillStyle(accent, 0.1);
      plate.fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12);
    }
    plate.lineStyle(2, lit ? accent : Ornate.goldDark, 1);
    plate.strokePoints(outline(0), true);
    plate.lineStyle(1, accent, lit ? 0.5 : 0.22);
    plate.strokePoints(outline(5), true);

    text.setColor(lit ? accentCss : Ornate.cream);
    const tint = lit ? accent : Ornate.goldDark;
    left.setAlpha(lit ? 1 : 0.7);
    right.setAlpha(lit ? 1 : 0.7);
    left.clear();
    right.clear();
    for (const [g, dir] of [
      [left, -1],
      [right, 1],
    ] as const) {
      g.fillStyle(tint, 1);
      fillDiamond(g, 0, 0, 5, 7);
      if (lit) {
        g.fillStyle(accent, 0.8);
        g.fillTriangle(-dir * 10, -5, -dir * 10, 5, -dir * 16, 0);
      }
    }
    slide?.stop();
    const out = lit ? 22 : 12;
    slide = scene.tweens.add({
      targets: left,
      x: -w / 2 - out,
      duration: 140,
      ease: 'Quad.easeOut',
      onUpdate: () => (right.x = -left.x),
    });
  };
  left.x = -w / 2 - 12;
  right.x = w / 2 + 12;
  const restyle = () => draw(pressed ? 'press' : hovered || focused ? 'lit' : 'idle');
  restyle();
  root.once(Phaser.GameObjects.Events.DESTROY, () => slide?.stop());

  root.setInteractive({ useHandCursor: true });
  makePressable(scene, root, {
    onClick: run,
    onState: (state) => {
      hovered = state !== 'idle';
      pressed = state === 'press';
      restyle();
    },
  });

  return {
    root,
    setFocused(on) {
      focused = on;
      restyle();
    },
    setEnabled(on) {
      enabled = on;
      root.setAlpha(on ? 1 : 0.5);
    },
    setLabel(next) {
      text.setText(next.toUpperCase());
    },
    activate() {
      if (enabled) {
        sfxFor(scene.game).play('click');
        punch(scene, root, 0.94, 70);
      }
      run();
    },
  };
}

export interface MenuNavOptions {
  /** Index focused at the start. */
  initial?: number;
  /** False while another screen is on top (a settings overlay), so keys go to it. */
  enabled?: () => boolean;
}

/**
 * Keyboard and mouse focus over a column of menu buttons: Up/Down (or W/S) move the focus, Enter or
 * Space runs the focused one, and hovering a button focuses it. Fires at most one button per screen.
 */
export function menuNav(
  scene: Phaser.Scene,
  buttons: readonly MenuButton[],
  opts: MenuNavOptions = {},
): void {
  if (buttons.length === 0) return;
  let index = Phaser.Math.Clamp(opts.initial ?? 0, 0, buttons.length - 1);
  const sfx = sfxFor(scene.game);
  const focus = (i: number, sound: boolean) => {
    buttons[index]!.setFocused(false);
    index = (i + buttons.length) % buttons.length;
    buttons[index]!.setFocused(true);
    if (sound) sfx.play('hover');
  };
  focus(index, false);
  buttons.forEach((b, i) =>
    b.root.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
      if (i !== index) focus(i, false);
    }),
  );
  const onKey = (e: KeyboardEvent) => {
    if (opts.enabled && !opts.enabled()) return;
    switch (e.code) {
      case 'ArrowUp':
      case 'KeyW':
        focus(index - 1, true);
        break;
      case 'ArrowDown':
      case 'KeyS':
        focus(index + 1, true);
        break;
      case 'Enter':
      case 'NumpadEnter':
      case 'Space':
        buttons[index]!.activate();
        break;
    }
  };
  scene.input.keyboard?.on('keydown', onKey);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.keyboard?.off('keydown', onKey));
}
