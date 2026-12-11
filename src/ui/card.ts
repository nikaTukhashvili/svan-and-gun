/**
 * A tactile card (docs/VISUAL_PLAN.md, V5): a drop shadow, a body with a coloured band and stroke,
 * and a face that lifts on hover and sinks while pressed. The outer container is the hit area and
 * never moves, so the card's centre stays where tests and fingers expect it; only the face moves.
 * Put the card's text into `face`.
 */
import Phaser from 'phaser';
import { fillDiamond, Ornate, UiFonts } from './theme';
import { sfxFor } from '../scenes/audio/Sfx';

const LIFT = 7;
const SINK = 2;
const BAND_H = 6;
const SHADOW_Y = 8;
const SELECTED_COLOR = 0xf6d690;
const CUT = 10;

/** A w × h rectangle centred on (0, dy) with its corners cut, shrunk by `inset`. */
function cutRect(w: number, h: number, inset: number, dy: number): Phaser.Math.Vector2[] {
  const x0 = -w / 2 + inset;
  const x1 = w / 2 - inset;
  const y0 = -h / 2 + inset + dy;
  const y1 = h / 2 - inset + dy;
  const c = Math.max(2, CUT - inset * 0.6);
  const V = Phaser.Math.Vector2;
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
}

export interface CardFrame {
  /** Outer container: position, hit area, entrance tweens. */
  root: Phaser.GameObjects.Container;
  /** Lifts on hover: add the card's content here. */
  face: Phaser.GameObjects.Container;
  /** Set the look by hand (keyboard focus, drag). */
  setState(state: 'idle' | 'hover' | 'press'): void;
  /** Selected, waiting for Confirm: it stays lifted inside a pulsing gold ring with a tag. */
  setSelected(on: boolean): void;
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
  const fill = opts.fill ?? Ornate.plate;
  const hoverFill = opts.hoverFill ?? Ornate.plateHover;
  const stroke = opts.stroke ?? 3;
  const shadow = scene.add.graphics();
  shadow.fillStyle(0x000000, 1).fillPoints(cutRect(w - 6, h, 0, 0), true);
  shadow.setPosition(0, SHADOW_Y).setAlpha(0.45);
  // The body: a dark walnut plate with cut corners, a top sheen, the card's colour as its border,
  // an inner rule and a band, and a diamond in each corner.
  const body = scene.add.graphics();
  const drawBody = (f: number) => {
    body.clear();
    body.fillStyle(f, 0.98).fillPoints(cutRect(w, h, 0, 0), true);
    for (let i = 0; i < 6; i++) {
      body.fillStyle(0xffffff, 0.012);
      body.fillRect(-w / 2 + CUT, -h / 2 + 2, w - CUT * 2, (h * 0.42 * (6 - i)) / 6);
    }
    body.fillStyle(color, 0.9).fillRect(-w / 2 + CUT, -h / 2 + 4, w - CUT * 2, BAND_H);
    body.lineStyle(stroke, color, 1).strokePoints(cutRect(w, h, 0, 0), true);
    body.lineStyle(1, color, 0.3).strokePoints(cutRect(w, h, 7, 0), true);
    body.fillStyle(color, 1);
    for (const [cx, cy] of [
      [-w / 2 + 8, -h / 2 + 8],
      [w / 2 - 8, -h / 2 + 8],
      [-w / 2 + 8, h / 2 - 8],
      [w / 2 - 8, h / 2 - 8],
    ] as const)
      fillDiamond(body, cx, cy, 3.5);
  };
  drawBody(fill);
  // A soft coloured glow just outside the border, shown on hover.
  const glow = scene.add.graphics();
  glow.lineStyle(4, color, 1).strokePoints(cutRect(w + 10, h + 10, 0, 0), true);
  glow.setAlpha(0);
  // Selection: a pulsing gold ring and a "SELECTED" tag on the top edge.
  const ring = scene.add.graphics();
  ring.lineStyle(3, SELECTED_COLOR, 1).strokePoints(cutRect(w + 16, h + 16, 0, 0), true);
  ring.setVisible(false);
  // On the root, above the face and its content; a selected card is always lifted.
  const tag = scene.add.container(0, -h / 2 - LIFT, [
    scene.add.rectangle(0, 0, 96, 20, SELECTED_COLOR).setStrokeStyle(1, 0x2a160c),
    scene.add
      .text(0, 0, 'SELECTED', {
        fontFamily: UiFonts.display,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#2a160c',
      })
      .setOrigin(0.5)
      .setLetterSpacing(2),
  ]);
  tag.setVisible(false);
  const face = scene.add.container(0, 0, [ring, glow, body]);
  const root = scene.add.container(x, y, [shadow, face, tag]).setSize(w, h);

  let tween: Phaser.Tweens.Tween | null = null;
  let state: 'idle' | 'hover' | 'press' = 'idle';
  let selected = false;
  let pulse: Phaser.Tweens.Tween | null = null;
  const setState = (asked: 'idle' | 'hover' | 'press') => {
    const next = asked === 'idle' && selected ? 'hover' : asked;
    if (next === state) return;
    state = next;
    tween?.stop();
    const fy = next === 'hover' ? -LIFT : next === 'press' ? SINK : 0;
    drawBody(next === 'idle' ? fill : hoverFill);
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
  root.once(Phaser.GameObjects.Events.DESTROY, () => {
    tween?.stop();
    pulse?.stop();
  });
  const setSelected = (on: boolean) => {
    if (on === selected) return;
    selected = on;
    ring.setVisible(on);
    tag.setVisible(on);
    pulse?.stop();
    pulse = null;
    if (on) {
      ring.setAlpha(1);
      pulse = scene.tweens.add({
        targets: ring,
        alpha: 0.35,
        duration: 520,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      setState('hover');
    } else setState('idle');
  };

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
  return { root, face, setState, setSelected };
}
