/**
 * Tactile UI helpers (docs/VISUAL_PLAN.md, V5): press feel for buttons and cards, staggered
 * entrances, punches and shakes. Cosmetic only; the constants live here (visual numbers stay in
 * code, decided 2026-12-10).
 */
import Phaser from 'phaser';
import { sfxFor } from '../scenes/audio/Sfx';
import { getSave } from '../scenes/meta';

type Tweenable = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Transform & { alpha: number; setAlpha(a: number): unknown };

const HOVER_MS = 90;
const PRESS_MS = 60;
const RELEASE_MS = 200;

export interface PressableOptions {
  onClick: () => void;
  /** Scale while hovered (1 = none). */
  hoverScale?: number;
  /** Scale while held down. */
  pressScale?: number;
  /** Called on hover in/out and press, to restyle (colours) alongside the scale. */
  onState?: (state: 'idle' | 'hover' | 'press') => void;
}

/**
 * Press feel for an interactive object: it grows a little on hover (with a soft tick), squashes
 * while held and springs back on release, which plays `click` and runs `onClick`. A release only
 * counts if the press started on this object, so a click carried over from the previous screen
 * does not fire it.
 */
export function makePressable(scene: Phaser.Scene, target: Tweenable, opts: PressableOptions): void {
  const base = target.scaleX;
  const hover = opts.hoverScale ?? 1.04;
  const press = opts.pressScale ?? 0.95;
  let pressed = false;
  let tween: Phaser.Tweens.Tween | null = null;
  const to = (scale: number, duration: number, ease: string) => {
    tween?.stop();
    tween = scene.tweens.add({ targets: target, scale: base * scale, duration, ease });
  };
  target.once(Phaser.GameObjects.Events.DESTROY, () => tween?.stop());
  const sfx = sfxFor(scene.game);

  target.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
    sfx.play('hover');
    opts.onState?.('hover');
    to(hover, HOVER_MS, 'Quad.easeOut');
  });
  target.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
    pressed = false;
    opts.onState?.('idle');
    to(1, HOVER_MS, 'Quad.easeOut');
  });
  target.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
    pressed = true;
    opts.onState?.('press');
    to(press, PRESS_MS, 'Quad.easeOut');
  });
  target.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
    if (!pressed) return;
    pressed = false;
    opts.onState?.('hover');
    to(hover, RELEASE_MS, 'Back.easeOut');
    sfx.play('click');
    opts.onClick();
  });
}

/** Slide and fade a row of things in, one after another. Returns when the last one lands (ms). */
export function dealIn(
  scene: Phaser.Scene,
  targets: readonly Tweenable[],
  opts: { stagger?: number; dy?: number; duration?: number; delay?: number } = {},
): number {
  const stagger = opts.stagger ?? 60;
  const dy = opts.dy ?? 36;
  const duration = opts.duration ?? 260;
  const delay = opts.delay ?? 0;
  targets.forEach((t, i) => {
    const y = t.y;
    t.y = y + dy;
    t.setAlpha(0);
    scene.tweens.add({
      targets: t,
      y,
      alpha: 1,
      duration,
      delay: delay + i * stagger,
      ease: 'Back.easeOut',
    });
  });
  return delay + Math.max(0, targets.length - 1) * stagger + duration;
}

/**
 * Fade and grow a column of things in, one after another. Unlike `dealIn` nothing moves, so a
 * button is clickable at its place from the first frame.
 */
export function popIn(scene: Phaser.Scene, targets: readonly Tweenable[], stagger = 45): void {
  targets.forEach((t, i) => {
    const scale = t.scaleX;
    t.setAlpha(0);
    t.setScale(scale * 0.9);
    scene.tweens.add({
      targets: t,
      alpha: 1,
      scale,
      duration: 220,
      delay: i * stagger,
      ease: 'Back.easeOut',
    });
  });
}

/** A quick scale pop. */
export function punch(scene: Phaser.Scene, target: Tweenable, amount = 1.12, duration = 120): void {
  const base = target.scaleX;
  scene.tweens.add({ targets: target, scale: base * amount, duration, yoyo: true, ease: 'Quad.easeOut' });
}

/** A short sideways shake: "no". */
export function shakeX(scene: Phaser.Scene, target: Tweenable, px = 7): void {
  const x = target.x;
  scene.tweens.add({
    targets: target,
    x: x + px,
    duration: 45,
    yoyo: true,
    repeat: 2,
    ease: 'Sine.easeInOut',
    onComplete: () => (target.x = x),
  });
}

/** Particle strength from the "Reduce effects" setting, for `new Particles(scene, ...)`. */
export function effectsIntensity(scene: Phaser.Scene, reduced: number): () => number {
  return () => (getSave(scene).state.settings.reduceEffects ? reduced : 1);
}

/** True when the player allows screen shake. */
export function shakeAllowed(scene: Phaser.Scene): boolean {
  return getSave(scene).state.settings.screenShake;
}

export type UiFxKind = 'pick' | 'mutation' | 'chest';
const UI_FX_KEY = 'uiFx';

/** Note that a UI animation played (the e2e hook reads it). */
export function recordUiFx(scene: Phaser.Scene, kind: UiFxKind): void {
  const prev = scene.registry.get(UI_FX_KEY) as { last: UiFxKind | null; count: number } | undefined;
  scene.registry.set(UI_FX_KEY, { last: kind, count: (prev?.count ?? 0) + 1 });
}

export function readUiFx(game: Phaser.Game): { last: UiFxKind | null; count: number } {
  return (
    (game.registry.get(UI_FX_KEY) as { last: UiFxKind | null; count: number } | undefined) ?? {
      last: null,
      count: 0,
    }
  );
}
