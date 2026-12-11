/**
 * The main menu's backdrop: an Upper Svaneti valley at dusk, drawn in code. A sky from indigo to
 * amber with a low sun, snowy far peaks, a ridge with Svan towers and lit windows, and a dark
 * foreground knoll with pines and the Svan looking at the sunset. Each layer is baked once into its
 * own texture (a little wider and taller than the screen) so the menu can move them for parallax.
 * Cosmetic only: the layout uses a fixed cosmetic seed, so it looks the same on every visit.
 */
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../../config';
import type { RNG } from '../../core/rng';
import { cosmeticRng } from '../fx/cosmeticRng';

type G = Phaser.GameObjects.Graphics;
const V = Phaser.Math.Vector2;

/** Extra size (px) on each side of a layer, room for the parallax. */
export const MENU_PAD = 40;
export const MENU_W = GAME_WIDTH + MENU_PAD * 2;
export const MENU_H = GAME_HEIGHT + MENU_PAD * 2;

export const MenuArtKeys = {
  sky: 'tex:menu:sky',
  far: 'tex:menu:far',
  mid: 'tex:menu:mid',
  near: 'tex:menu:near',
} as const;

/** Where the sun sits in layer coordinates. */
export const MENU_SUN = { x: MENU_W * 0.68, y: MENU_H * 0.5, r: 58 };

export interface MenuLayout {
  /** Lit tower and house windows in layer coordinates (the menu adds a flicker on top). */
  windows: { x: number; y: number }[];
}

const SKY: readonly [number, number][] = [
  [0, 0x14132a],
  [0.32, 0x352448],
  [0.5, 0x6e3550],
  [0.62, 0xc25a45],
  [0.7, 0xeb9a4c],
  [1, 0xf6c070],
];

export function lerpColor(a: number, b: number, t: number): number {
  const ch = (s: number) => {
    const x = (a >> s) & 0xff;
    const y = (b >> s) & 0xff;
    return Math.round(x + (y - x) * t) << s;
  };
  return ch(16) | ch(8) | ch(0);
}

function skyAt(t: number): number {
  for (let i = 1; i < SKY.length; i++) {
    const [t1, c1] = SKY[i]!;
    const [t0, c0] = SKY[i - 1]!;
    if (t <= t1) return lerpColor(c0, c1, (t - t0) / (t1 - t0));
  }
  return SKY[SKY.length - 1]![1];
}

/** A ridge line across the layer by midpoint displacement: `count + 1` heights. */
function ridgeLine(rng: RNG, base: number, amp: number, rough: number, count = 64): number[] {
  const ys = new Array<number>(count + 1).fill(base);
  ys[0] = base + rng.range(-amp, amp) * 0.5;
  ys[count] = base + rng.range(-amp, amp) * 0.5;
  let step = count;
  let spread = amp;
  while (step > 1) {
    const half = step / 2;
    for (let i = half; i < count; i += step)
      ys[i] = (ys[i - half]! + ys[i + half]!) / 2 + rng.range(-spread, spread);
    step = half;
    spread *= rough;
  }
  return ys;
}

const xAt = (i: number, count: number) => (i / count) * MENU_W;

function fillRidge(g: G, ys: readonly number[], color: number, alpha = 1): void {
  const n = ys.length - 1;
  const pts = ys.map((y, i) => new V(xAt(i, n), y));
  pts.push(new V(MENU_W, MENU_H), new V(0, MENU_H));
  g.fillStyle(color, alpha);
  g.fillPoints(pts, true);
}

function ridgeY(ys: readonly number[], x: number): number {
  const n = ys.length - 1;
  const f = Phaser.Math.Clamp((x / MENU_W) * n, 0, n);
  const i = Math.min(n - 1, Math.floor(f));
  return ys[i]! + (ys[i + 1]! - ys[i]!) * (f - i);
}

function make(scene: Phaser.Scene, key: string, draw: (g: G) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  draw(g);
  g.generateTexture(key, MENU_W, MENU_H);
  g.destroy();
}

/** A Svan tower: a slim, slightly tapering stone shaft, a band of slits and a pyramid slate roof. */
function tower(
  g: G,
  x: number,
  groundY: number,
  h: number,
  w: number,
  body: number,
  roof: number,
): { x: number; y: number } {
  const top = groundY - h;
  const taper = w * 0.12;
  g.fillStyle(body, 1);
  g.fillPoints(
    [
      new V(x - w / 2, groundY + 4),
      new V(x - w / 2 + taper, top),
      new V(x + w / 2 - taper, top),
      new V(x + w / 2, groundY + 4),
    ],
    true,
  );
  // The overhanging top storey and its roof.
  g.fillRect(x - w / 2 + taper - 2, top - 2, w - taper * 2 + 4, 8);
  g.fillStyle(roof, 1);
  g.fillTriangle(x - w / 2 + taper - 4, top - 1, x + w / 2 - taper + 4, top - 1, x, top - w * 0.75);
  // Slits under the roof.
  g.fillStyle(0x000000, 0.35);
  for (let i = -1; i <= 1; i++) g.fillRect(x + i * (w * 0.22) - 1, top + 9, 2, 5);
  return { x, y: top + 12 + h * 0.22 };
}

function house(g: G, x: number, groundY: number, w: number, h: number, body: number, roof: number): void {
  g.fillStyle(body, 1);
  g.fillRect(x - w / 2, groundY - h, w, h + 4);
  g.fillStyle(roof, 1);
  g.fillTriangle(x - w / 2 - 3, groundY - h + 1, x + w / 2 + 3, groundY - h + 1, x, groundY - h - w * 0.32);
}

function pine(g: G, x: number, groundY: number, h: number, color: number): void {
  g.fillStyle(color, 1);
  const w = h * 0.42;
  for (let i = 0; i < 3; i++) {
    const y0 = groundY - h * (0.25 + i * 0.27);
    const ww = w * (1 - i * 0.24);
    g.fillTriangle(x - ww / 2, y0 + h * 0.2, x + ww / 2, y0 + h * 0.2, x, y0 - h * 0.25);
  }
  g.fillRect(x - 2, groundY - h * 0.1, 4, h * 0.12);
}

/**
 * The Svan seen from the side against the sky, facing right: felt cap, beard, a flared chokha
 * and a rifle over his shoulder. (x, groundY) is between his feet.
 */
function svanSilhouette(g: G, x: number, groundY: number, s: number, color: number): void {
  g.fillStyle(color, 1);
  // Legs and boots.
  g.fillRect(x - 6 * s, groundY - 22 * s, 5 * s, 22 * s);
  g.fillRect(x + 2 * s, groundY - 22 * s, 5 * s, 22 * s);
  g.fillRect(x + 2 * s, groundY - 3 * s, 9 * s, 3 * s);
  g.fillRect(x - 6 * s, groundY - 3 * s, 8 * s, 3 * s);
  // The chokha: a coat that flares to the knees.
  g.fillPoints(
    [
      new V(x - 9 * s, groundY - 54 * s),
      new V(x + 9 * s, groundY - 54 * s),
      new V(x + 13 * s, groundY - 18 * s),
      new V(x - 14 * s, groundY - 18 * s),
    ],
    true,
  );
  // Head, beard and the round felt cap.
  g.fillCircle(x + 1 * s, groundY - 61 * s, 6.5 * s);
  g.fillTriangle(x + 1 * s, groundY - 60 * s, x + 9 * s, groundY - 58 * s, x + 4 * s, groundY - 50 * s);
  g.fillEllipse(x, groundY - 67 * s, 15 * s, 7 * s);
  g.fillRect(x - 6 * s, groundY - 70 * s, 12 * s, 4 * s);
  // The rifle: stock at his hip, barrel up past his shoulder.
  g.lineStyle(3 * s, color, 1);
  g.lineBetween(x - 10 * s, groundY - 30 * s, x - 2 * s, groundY - 92 * s);
  g.fillPoints(
    [
      new V(x - 13 * s, groundY - 22 * s),
      new V(x - 7 * s, groundY - 25 * s),
      new V(x - 8 * s, groundY - 38 * s),
      new V(x - 12 * s, groundY - 36 * s),
    ],
    true,
  );
  // An arm holding the strap.
  g.lineStyle(4 * s, color, 1);
  g.lineBetween(x + 4 * s, groundY - 50 * s, x - 6 * s, groundY - 40 * s);
}

/** Bakes the four layers (once) and returns the layout the menu animates over them. */
export function generateMenuBackdrop(scene: Phaser.Scene): MenuLayout {
  const rng = cosmeticRng(1907);
  const layout: MenuLayout = { windows: [] };

  // Sky: banded gradient, stars that fade toward the horizon, the low sun and its glow.
  const stars = Array.from({ length: 140 }, () => ({
    x: rng.range(0, MENU_W),
    y: rng.range(0, MENU_H * 0.45),
    r: rng.range(0.6, 1.6),
    a: rng.range(0.3, 1),
  }));
  // Everything random is drawn before the bakes, so the layout is the same whether or not the
  // textures already exist (a second visit to the menu).
  const clouds = Array.from({ length: 7 }, () => ({
    y: MENU_H * rng.range(0.42, 0.62),
    w: rng.range(160, 420),
    a: rng.range(0.18, 0.35),
    x: rng.range(0, MENU_W),
    h: rng.range(4, 9),
  }));
  make(scene, MenuArtKeys.sky, (g) => {
    const bands = 120;
    for (let i = 0; i < bands; i++) {
      g.fillStyle(skyAt(i / bands), 1);
      g.fillRect(0, (MENU_H * i) / bands, MENU_W, MENU_H / bands + 1);
    }
    for (const s of stars) {
      g.fillStyle(0xfff4e0, s.a * (1 - s.y / (MENU_H * 0.45)));
      g.fillCircle(s.x, s.y, s.r);
    }
    for (let i = 40; i >= 1; i--) {
      g.fillStyle(0xffb868, 0.014 + 0.0006 * (40 - i));
      g.fillCircle(MENU_SUN.x, MENU_SUN.y, MENU_SUN.r + i * 8);
    }
    g.fillStyle(0xffe2a8, 1);
    g.fillCircle(MENU_SUN.x, MENU_SUN.y, MENU_SUN.r);
    g.fillStyle(0xfff4d6, 1);
    g.fillCircle(MENU_SUN.x, MENU_SUN.y, MENU_SUN.r * 0.82);
    // Thin cloud streaks across the sun.
    for (const c of clouds) {
      g.fillStyle(0x7a3a4c, c.a);
      g.fillEllipse(c.x, c.y, c.w, c.h);
    }
  });

  // Far peaks: hazy violet with snow lit pink by the sun, and a second, paler range behind.
  const back = ridgeLine(rng, MENU_H * 0.5, 110, 0.55);
  const far = ridgeLine(rng, MENU_H * 0.6, 150, 0.52);
  make(scene, MenuArtKeys.far, (g) => {
    fillRidge(g, back, 0x8a5a78, 0.55);
    fillRidge(g, far, 0x5b3d5e);
    const snowLine = MENU_H * 0.56;
    const n = far.length - 1;
    const top: Phaser.Math.Vector2[] = [];
    const bottom: Phaser.Math.Vector2[] = [];
    far.forEach((y, i) => {
      const depth = Math.max(0, snowLine - y) * 0.7 * (0.75 + (0.5 * ((i * 7919) % 13)) / 13);
      top.push(new V(xAt(i, n), y));
      bottom.push(new V(xAt(i, n), y + depth));
    });
    g.fillStyle(0xf0c6c0, 0.9);
    g.fillPoints([...top, ...bottom.reverse()], true);
    // A rim of light on the crest.
    g.lineStyle(1.5, 0xffd8c0, 0.5);
    g.strokePoints(top, false);
  });

  // Middle ridge with the village: towers and houses standing on the crest, both sides of the sun.
  const mid = ridgeLine(rng, MENU_H * 0.74, 60, 0.5);
  const midBody = 0x2c1f2e;
  const towers: { x: number; h: number; w: number }[] = [];
  for (const [from, to, count] of [
    [0.06, 0.34, 6],
    [0.78, 0.96, 4],
  ] as const)
    for (let i = 0; i < count; i++)
      towers.push({
        x: MENU_W * (from + ((to - from) * (i + rng.range(0.2, 0.8))) / count),
        h: rng.range(70, 120),
        w: rng.range(16, 22),
      });
  const houses = Array.from({ length: 14 }, () => ({
    x: rng.pick([rng.range(0.04, 0.38), rng.range(0.76, 0.98)]) * MENU_W,
    w: rng.range(22, 34),
    h: rng.range(14, 20),
    lit: rng.next() < 0.5,
  }));
  for (const t of towers) {
    const gy = ridgeY(mid, t.x);
    if (rng.next() < 0.6) layout.windows.push({ x: t.x, y: gy - t.h + 12 + t.h * 0.22 });
  }
  for (const h of houses)
    if (h.lit) layout.windows.push({ x: h.x + h.w * 0.15, y: ridgeY(mid, h.x) - h.h * 0.45 });
  make(scene, MenuArtKeys.mid, (g) => {
    for (const h of houses) house(g, h.x, ridgeY(mid, h.x), h.w, h.h, midBody, 0x231826);
    for (const t of towers) tower(g, t.x, ridgeY(mid, t.x), t.h, t.w, midBody, 0x1f1622);
    fillRidge(g, mid, midBody);
    g.fillStyle(0xffb050, 1);
    for (const w of layout.windows) g.fillRect(w.x - 1.5, w.y - 2, 3, 4);
  });

  // Foreground: a dark knoll with pines and the Svan.
  const near = ridgeLine(rng, MENU_H * 0.9, 28, 0.5);
  const pines = Array.from({ length: 26 }, () => ({ x: rng.range(0, MENU_W), h: rng.range(40, 90) }));
  make(scene, MenuArtKeys.near, (g) => {
    const ink = 0x140d12;
    // The knoll he stands on rises on the left.
    const knollX = MENU_W * 0.2;
    const ys = near.map((y, i) => {
      const x = xAt(i, near.length - 1);
      const d = (x - knollX) / 170;
      return y - 46 * Math.exp(-d * d);
    });
    for (const p of pines) if (Math.abs(p.x - knollX) > 120) pine(g, p.x, ridgeY(ys, p.x) + 6, p.h, ink);
    fillRidge(g, ys, ink);
    svanSilhouette(g, knollX, ridgeY(ys, knollX) + 2, 1.45, ink);
  });

  return layout;
}

/**
 * The valley as a quiet backdrop for the other screens (market, gun select, high scores,
 * settings): the sky, the peaks and the village, still, under a dark wash of `darkness`.
 */
export function addValleyBackdrop(scene: Phaser.Scene, darkness: number, dy = 30): void {
  generateMenuBackdrop(scene);
  for (const key of [MenuArtKeys.sky, MenuArtKeys.far, MenuArtKeys.mid])
    scene.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2 + dy, key);
  scene.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0a0608, darkness);
}
