/**
 * The autumn valley (visual polish V1, docs/VISUAL_PLAN.md): ground, decoration and buildings,
 * drawn in code at boot. Seen from above; light from the top left (low evening sun), so shadows
 * fall down-right. Kept dark and low-contrast so creatures, bullets and pickups stay the loudest
 * things on screen.
 */
import Phaser from 'phaser';
import type { RNG } from '../../core/rng';
import type { ObstacleDef } from '../../data/types';
import { shade } from './creatures';

type G = Phaser.GameObjects.Graphics;
const V = Phaser.Math.Vector2;
const INK = 0x1d1a16;

export const ValleyKeys = {
  ground: 'tex:bg:ground',
  blob: 'tex:bg:blob',
  leaf: 'tex:bg:leaf',
  pebbles: 'tex:bg:pebbles',
  tuft: 'tex:bg:tuft',
  flower: 'tex:bg:flower',
  pine: 'tex:bg:pine',
  boulder: 'tex:bg:boulder',
  vignette: 'tex:bg:vignette',
  pixel: 'tex:bg:pixel',
  obstacle: (i: number) => `tex:bg:obstacle:${i}`,
} as const;

/** Ground tile size (px); it wraps seamlessly. */
export const GROUND_TILE = 512;
/** Size (px) of the plain white square used for baked bands. */
export const PIXEL = 4;
export const VIGNETTE_W = 640;
export const VIGNETTE_H = 360;
/**
 * The vignette's darkness: clear inside `inner` (share of the corner distance), then fading to
 * `edgeAlpha` in the corners. Lightened 2026-12-10 (the user found it a little strong).
 */
const VIGNETTE = { color: 0x120a06, inner: 0.55, edgeAlpha: 0.38 };

/** Autumn palette. */
export const Autumn = {
  grass: 0x6e6634,
  grassLight: 0x8a7c3e,
  grassDark: 0x4f4c28,
  rust: 0x7d4f2a,
  dirt: 0x6b5236,
  path: 0x4a3622,
  leaves: [0xc8641e, 0xd9a03a, 0xa8401e, 0xe0b24a, 0x8a5a22] as readonly number[],
  stone: 0x8c857a,
  slate: 0x4b4f57,
  wood: 0x6e4a2c,
};

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  draw(g);
  g.generateTexture(key, Math.ceil(w), Math.ceil(h));
  g.destroy();
}

/** Draw `fn` at (x, y) and at its wrapped copies, so a tile stays seamless. */
function wrapped(size: number, x: number, y: number, r: number, fn: (x: number, y: number) => void): void {
  for (const ox of [-size, 0, size])
    for (const oy of [-size, 0, size]) {
      const px = x + ox;
      const py = y + oy;
      if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
      fn(px, py);
    }
}

/** Every valley texture except the per-obstacle ones. */
export function generateValleyTextures(scene: Phaser.Scene, rng: RNG): void {
  // Ground: dry autumn grass with soft lighter, darker and rusty patches and short blade strokes.
  make(scene, ValleyKeys.ground, GROUND_TILE, GROUND_TILE, (g) => {
    g.fillStyle(Autumn.grass, 1).fillRect(0, 0, GROUND_TILE, GROUND_TILE);
    const tones = [Autumn.grassLight, Autumn.grassDark, Autumn.rust, Autumn.grassDark];
    for (let i = 0; i < 70; i++) {
      const x = rng.range(0, GROUND_TILE);
      const y = rng.range(0, GROUND_TILE);
      const r = rng.range(18, 70);
      const c = tones[i % tones.length]!;
      const a = rng.range(0.06, 0.14);
      wrapped(GROUND_TILE, x, y, r, (px, py) => {
        for (let k = 0; k < 3; k++)
          g.fillStyle(c, a).fillEllipse(px, py, r * (1 - k * 0.25) * 2, r * (1 - k * 0.25) * 1.5);
      });
    }
    for (let i = 0; i < 1400; i++) {
      const x = rng.range(0, GROUND_TILE);
      const y = rng.range(0, GROUND_TILE);
      const len = rng.range(3, 7);
      const lean = rng.range(-2, 2);
      const c = i % 3 === 0 ? Autumn.grassLight : i % 3 === 1 ? Autumn.grassDark : 0x9a8a48;
      wrapped(GROUND_TILE, x, y, 8, (px, py) =>
        g.lineStyle(1, c, 0.35).lineBetween(px, py, px + lean, py - len),
      );
    }
  });
  make(scene, ValleyKeys.pixel, PIXEL, PIXEL, (g) => g.fillStyle(0xffffff, 1).fillRect(0, 0, PIXEL, PIXEL));
  // Soft white blob, tinted per use (patches, paths, mist).
  make(scene, ValleyKeys.blob, 128, 128, (g) => {
    // Many thin steps, so stretched patches show no rings.
    for (let i = 0; i < 60; i++) g.fillStyle(0xffffff, 0.018).fillCircle(64, 64, 64 - i);
  });
  // A fallen leaf (white, tinted).
  make(scene, ValleyKeys.leaf, 10, 7, (g) => {
    g.fillStyle(0xffffff, 1).fillEllipse(5, 3.5, 9, 5);
    g.lineStyle(1, 0x000000, 0.25).lineBetween(1, 3.5, 9, 3.5);
  });
  make(scene, ValleyKeys.pebbles, 18, 12, (g) => {
    for (const [x, y, r] of [
      [5, 6, 3.5],
      [11, 4, 2.5],
      [13, 8, 2],
    ] as const) {
      g.fillStyle(0x6a645a, 1).fillCircle(x, y, r);
      g.fillStyle(0x9a9284, 1).fillCircle(x - r * 0.3, y - r * 0.3, r * 0.5);
    }
  });
  make(scene, ValleyKeys.tuft, 16, 14, (g) => {
    for (let i = -3; i <= 3; i++)
      g.lineStyle(1.5, i % 2 === 0 ? 0xa89448 : 0x7d6e34, 1).lineBetween(8, 13, 8 + i * 2, 2 + Math.abs(i));
  });
  make(scene, ValleyKeys.flower, 8, 8, (g) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.fillStyle(0xffffff, 1).fillCircle(4 + Math.cos(a) * 2, 4 + Math.sin(a) * 2, 1.6);
    }
    g.fillStyle(0xf2c23a, 1).fillCircle(4, 4, 1.3);
  });
  // A pine from above: layered star shapes, darker at the rim, lit top-left.
  make(scene, ValleyKeys.pine, 84, 84, (g) => {
    const star = (r: number, n: number, rot: number) =>
      Array.from({ length: n * 2 }, (_, i) => {
        const a = rot + (i / (n * 2)) * Math.PI * 2;
        const rr = i % 2 === 0 ? r : r * 0.68;
        return new V(42 + Math.cos(a) * rr, 42 + Math.sin(a) * rr);
      });
    g.fillStyle(0x1f2e22, 1).fillPoints(star(40, 9, 0), true);
    g.fillStyle(0x2c4230, 1).fillPoints(star(31, 8, 0.3), true);
    g.fillStyle(0x3b5638, 1).fillPoints(star(21, 7, 0.1), true);
    g.fillStyle(0x58704a, 0.7).fillCircle(36, 36, 9);
  });
  // A rim boulder.
  make(scene, ValleyKeys.boulder, 64, 56, (g) => {
    const pts = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2;
      const r = 26 + Math.sin(i * 2.7) * 4;
      return new V(32 + Math.cos(a) * r, 28 + Math.sin(a) * r * 0.85);
    });
    g.fillStyle(0x5e5a54, 1).lineStyle(2, INK, 0.8).fillPoints(pts, true).strokePoints(pts, true);
    g.fillStyle(0x7d776e, 1).fillEllipse(26, 22, 30, 20);
    g.fillStyle(0x5c6a3a, 0.7).fillEllipse(38, 36, 16, 8);
  });
  // Vignette: transparent middle, dark warm edges (drawn small, stretched over the screen). A
  // smooth radial gradient on a canvas: stacked stroked ellipses showed as soft rings.
  if (!scene.textures.exists(ValleyKeys.vignette)) {
    const tex = scene.textures.createCanvas(ValleyKeys.vignette, VIGNETTE_W, VIGNETTE_H)!;
    const ctx = tex.getContext();
    // A circle squashed to the screen's shape: scale y, then draw in the scaled space. There the
    // screen is a W x W square, so the corner distance (r) is W / sqrt 2.
    const r = VIGNETTE_W / Math.SQRT2;
    const squash = VIGNETTE_H / VIGNETTE_W;
    ctx.save();
    ctx.translate(VIGNETTE_W / 2, VIGNETTE_H / 2);
    ctx.scale(1, squash);
    const grad = ctx.createRadialGradient(0, 0, r * VIGNETTE.inner, 0, 0, r);
    const [cr, cg, cb] = [(VIGNETTE.color >> 16) & 255, (VIGNETTE.color >> 8) & 255, VIGNETTE.color & 255];
    grad.addColorStop(0, `rgba(${cr},${cg},${cb},0)`);
    grad.addColorStop(0.6, `rgba(${cr},${cg},${cb},${VIGNETTE.edgeAlpha * 0.45})`);
    grad.addColorStop(1, `rgba(${cr},${cg},${cb},${VIGNETTE.edgeAlpha})`);
    ctx.fillStyle = grad;
    ctx.fillRect(-VIGNETTE_W / 2, -VIGNETTE_H / 2 / squash, VIGNETTE_W, VIGNETTE_H / squash);
    ctx.restore();
    tex.refresh();
  }
}

/** The texture for one map obstacle, at its size in px (`w`, `h` for rects; `r` for circles). */
export function generateObstacleTexture(
  scene: Phaser.Scene,
  key: string,
  o: ObstacleDef,
  px: { w: number; h: number },
  seed: number,
): void {
  const pad = 6;
  make(scene, key, px.w + pad * 2, px.h + pad * 2, (g) => {
    g.translateCanvas(pad, pad);
    switch (o.kind) {
      case 'tower':
        drawTower(g, px.w);
        break;
      case 'house':
        drawHouse(g, px.w, px.h, false);
        break;
      case 'church':
        drawHouse(g, px.w, px.h, true);
        break;
      case 'rock':
        drawRock(g, px.w, seed);
        break;
      case 'fence':
        drawFence(g, px.w, px.h);
        break;
    }
  });
}

/** A Svan tower from above: a square stone tower with a pyramid slate roof and battlements. */
function drawTower(g: G, d: number): void {
  const c = d / 2;
  const s = d * 0.74; // half-diagonal ≈ the collision radius
  const x0 = c - s / 2;
  const y0 = c - s / 2;
  g.fillStyle(Autumn.stone, 1)
    .lineStyle(2.5, INK, 1)
    .fillRect(x0 - 6, y0 - 6, s + 12, s + 12)
    .strokeRect(x0 - 6, y0 - 6, s + 12, s + 12);
  // Battlements along the top of the wall.
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    for (const [x, y] of [
      [x0 - 6 + (s + 12) * t, y0 - 6],
      [x0 - 6 + (s + 12) * t, y0 + s + 6],
      [x0 - 6, y0 - 6 + (s + 12) * t],
      [x0 + s + 6, y0 - 6 + (s + 12) * t],
    ] as const)
      g.fillStyle(shade(Autumn.stone, 1.2), 1).fillRect(x - 3, y - 3, 6, 6);
  }
  // Pyramid roof: four facets, lit from the top left.
  const corners = [new V(x0, y0), new V(x0 + s, y0), new V(x0 + s, y0 + s), new V(x0, y0 + s)];
  const tones = [1.25, 0.95, 0.65, 0.85];
  for (let i = 0; i < 4; i++) {
    const a = corners[i]!;
    const b = corners[(i + 1) % 4]!;
    g.fillStyle(shade(Autumn.slate, tones[i]), 1).fillTriangle(a.x, a.y, b.x, b.y, c, c);
  }
  g.lineStyle(1.5, INK, 0.8);
  for (const p of corners) g.lineBetween(p.x, p.y, c, c);
  g.strokePoints(corners, true);
  g.fillStyle(0x2a2a2e, 1).fillCircle(c, c, 3.5);
}

/** A stone house (or the church) from above: stone walls, a gabled slate roof, a chimney. */
function drawHouse(g: G, w: number, h: number, church: boolean): void {
  const wall = church ? 0x9a9080 : Autumn.stone;
  const roof = church ? 0x6a3a2e : Autumn.slate;
  g.fillStyle(wall, 1).lineStyle(2.5, INK, 1).fillRect(0, 0, w, h).strokeRect(0, 0, w, h);
  const inset = Math.min(w, h) * 0.08;
  const along = w >= h; // the ridge runs along the long side
  const rx = inset;
  const ry = inset;
  const rw = w - inset * 2;
  const rh = h - inset * 2;
  // Two roof halves: the one facing the light is lighter.
  if (along) {
    g.fillStyle(shade(roof, 1.25), 1).fillRect(rx, ry, rw, rh / 2);
    g.fillStyle(shade(roof, 0.8), 1).fillRect(rx, ry + rh / 2, rw, rh / 2);
    g.lineStyle(1, INK, 0.35);
    for (let y = ry + 5; y < ry + rh; y += 5) g.lineBetween(rx, y, rx + rw, y);
    g.lineStyle(3, shade(roof, 0.55), 1).lineBetween(rx, ry + rh / 2, rx + rw, ry + rh / 2);
  } else {
    g.fillStyle(shade(roof, 1.25), 1).fillRect(rx, ry, rw / 2, rh);
    g.fillStyle(shade(roof, 0.8), 1).fillRect(rx + rw / 2, ry, rw / 2, rh);
    g.lineStyle(1, INK, 0.35);
    for (let x = rx + 5; x < rx + rw; x += 5) g.lineBetween(x, ry, x, ry + rh);
    g.lineStyle(3, shade(roof, 0.55), 1).lineBetween(rx + rw / 2, ry, rx + rw / 2, ry + rh);
  }
  g.lineStyle(1.5, INK, 1).strokeRect(rx, ry, rw, rh);
  if (church) {
    // The drum and dome of a Georgian church, with a cross on top.
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(w, h) * 0.26;
    g.fillStyle(0xa89c88, 1).lineStyle(2, INK, 1).fillCircle(cx, cy, r).strokeCircle(cx, cy, r);
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2;
      const a1 = ((i + 1) / 8) * Math.PI * 2;
      g.fillStyle(shade(roof, 0.7 + 0.5 * (0.5 + 0.5 * Math.cos(a0 + 2.4))), 1).fillTriangle(
        cx,
        cy,
        cx + Math.cos(a0) * r * 0.85,
        cy + Math.sin(a0) * r * 0.85,
        cx + Math.cos(a1) * r * 0.85,
        cy + Math.sin(a1) * r * 0.85,
      );
    }
    g.lineStyle(3, 0xd9c890, 1)
      .lineBetween(cx - r * 0.35, cy, cx + r * 0.35, cy)
      .lineBetween(cx, cy - r * 0.5, cx, cy + r * 0.5);
  } else {
    // Chimney with a dark top.
    const cx = along ? rx + rw * 0.78 : rx + rw * 0.25;
    const cy = along ? ry + rh * 0.25 : ry + rh * 0.78;
    g.fillStyle(0x6e675e, 1)
      .lineStyle(1.5, INK, 1)
      .fillRect(cx - 5, cy - 5, 10, 10)
      .strokeRect(cx - 5, cy - 5, 10, 10);
    g.fillStyle(0x1d1a16, 1).fillRect(cx - 2.5, cy - 2.5, 5, 5);
  }
}

/** A rock from above: an irregular outline, a lit face, cracks and moss. */
function drawRock(g: G, d: number, seed: number): void {
  const c = d / 2;
  const r = d / 2;
  const n = 11;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 0.86 + 0.12 * Math.sin(i * 2.3 + seed) + 0.04 * Math.cos(i * 5.1 + seed * 0.7);
    return new V(c + Math.cos(a) * r * k, c + Math.sin(a) * r * k);
  });
  g.fillStyle(0x5f5b55, 1).lineStyle(2.5, INK, 1).fillPoints(pts, true).strokePoints(pts, true);
  const lit = pts.map((p) => new V(c + (p.x - c) * 0.72 - r * 0.12, c + (p.y - c) * 0.68 - r * 0.14));
  g.fillStyle(0x7f7a71, 1).fillPoints(lit, true);
  g.fillStyle(0x9a958a, 0.8).fillEllipse(c - r * 0.3, c - r * 0.35, r * 0.6, r * 0.35);
  g.lineStyle(1.5, INK, 0.6)
    .lineBetween(c - r * 0.1, c - r * 0.1, c + r * 0.3, c + r * 0.25)
    .lineBetween(c + r * 0.3, c + r * 0.25, c + r * 0.25, c + r * 0.55);
  g.fillStyle(0x5c6a34, 0.75).fillEllipse(c + r * 0.3, c + r * 0.55, r * 0.7, r * 0.3);
}

/** A wooden fence from above: two rails and posts. */
function drawFence(g: G, w: number, h: number): void {
  const along = w >= h;
  const len = along ? w : h;
  const thick = along ? h : w;
  const post = thick * 0.8;
  g.lineStyle(1.5, INK, 1);
  for (const k of [0.25, 0.75]) {
    const t = thick * k;
    if (along)
      g.fillStyle(Autumn.wood, 1)
        .fillRect(0, t - 2, len, 4)
        .strokeRect(0, t - 2, len, 4);
    else
      g.fillStyle(Autumn.wood, 1)
        .fillRect(t - 2, 0, 4, len)
        .strokeRect(t - 2, 0, 4, len);
  }
  for (let p = 0; p <= len; p += 30) {
    const at = Math.min(p, len - post / 2);
    if (along)
      g.fillStyle(shade(Autumn.wood, 0.8), 1)
        .fillRect(at - post / 2, thick / 2 - post / 2, post, post)
        .strokeRect(at - post / 2, thick / 2 - post / 2, post, post);
    else
      g.fillStyle(shade(Autumn.wood, 0.8), 1)
        .fillRect(thick / 2 - post / 2, at - post / 2, post, post)
        .strokeRect(thick / 2 - post / 2, at - post / 2, post, post);
  }
}
