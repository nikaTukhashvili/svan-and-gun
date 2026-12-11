/**
 * Side views of the three guns for the gun select screen, pointing right: the Long Gun (a long
 * Svan rifle with silver bands), the Double Barrel (short, two fat barrels, two hammers) and the
 * Scrap SMG (patched plates, a wire stock, a long box magazine, a perforated shroud). Drawn in
 * code around (cx, cy), about 280 × 100 px at scale 1. Cosmetic only.
 */
import Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;
const V = Phaser.Math.Vector2;

const WOOD = 0x7a4e2c;
const WOOD_DARK = 0x5a3820;
const WOOD_LIGHT = 0x9a6a3e;
const METAL = 0x6e747c;
const METAL_DARK = 0x3c4047;
const METAL_LIGHT = 0xa8afb8;
const SILVER = 0xd8d4c8;
const BRASS = 0xc9a24a;

function poly(
  g: G,
  color: number,
  pts: readonly (readonly [number, number])[],
  cx: number,
  cy: number,
  s: number,
): void {
  g.fillStyle(color, 1);
  g.fillPoints(
    pts.map(([x, y]) => new V(cx + x * s, cy + y * s)),
    true,
  );
}

function rect(
  g: G,
  color: number,
  x: number,
  y: number,
  w: number,
  h: number,
  cx: number,
  cy: number,
  s: number,
): void {
  g.fillStyle(color, 1);
  g.fillRect(cx + x * s, cy + y * s, w * s, h * s);
}

function longGun(g: G, cx: number, cy: number, s: number): void {
  // Stock and wrist.
  poly(
    g,
    WOOD,
    [
      [-140, -4],
      [-62, -10],
      [-50, -6],
      [-50, 6],
      [-70, 12],
      [-140, 26],
    ],
    cx,
    cy,
    s,
  );
  poly(
    g,
    WOOD_LIGHT,
    [
      [-140, -4],
      [-62, -10],
      [-60, -6],
      [-138, 0],
    ],
    cx,
    cy,
    s,
  );
  rect(g, SILVER, -142, -5, 5, 32, cx, cy, s); // butt plate
  // Receiver, bolt and trigger.
  rect(g, METAL_DARK, -52, -9, 44, 15, cx, cy, s);
  rect(g, METAL_LIGHT, -48, -8, 36, 3, cx, cy, s);
  g.fillStyle(METAL, 1).fillCircle(cx - 28 * s, cy + 9 * s, 4 * s);
  rect(g, METAL, -34, 6, 3, 9, cx, cy, s);
  g.lineStyle(2 * s, METAL, 1).strokeCircle(cx - 32 * s, cy + 13 * s, 6 * s);
  // Forestock under the long barrel.
  poly(
    g,
    WOOD,
    [
      [-10, -2],
      [80, -2],
      [86, 4],
      [-10, 8],
    ],
    cx,
    cy,
    s,
  );
  // Barrel.
  rect(g, METAL, -10, -8, 154, 6, cx, cy, s);
  rect(g, METAL_LIGHT, -10, -8, 154, 2, cx, cy, s);
  // Silver bands, sights.
  for (const bx of [10, 46, 82]) rect(g, SILVER, bx, -9, 4, 18, cx, cy, s);
  rect(g, METAL_DARK, 138, -12, 3, 5, cx, cy, s);
  rect(g, METAL_DARK, -4, -12, 6, 4, cx, cy, s);
}

function doubleBarrel(g: G, cx: number, cy: number, s: number): void {
  // Stock with a pistol grip.
  poly(
    g,
    WOOD,
    [
      [-120, -8],
      [-46, -12],
      [-36, -6],
      [-40, 8],
      [-52, 30],
      [-66, 30],
      [-62, 12],
      [-120, 22],
    ],
    cx,
    cy,
    s,
  );
  poly(
    g,
    WOOD_LIGHT,
    [
      [-120, -8],
      [-46, -12],
      [-44, -8],
      [-118, -3],
    ],
    cx,
    cy,
    s,
  );
  rect(g, WOOD_DARK, -122, -9, 5, 32, cx, cy, s);
  // Action with two hammers.
  rect(g, METAL_DARK, -40, -14, 40, 24, cx, cy, s);
  rect(g, METAL_LIGHT, -36, -12, 30, 3, cx, cy, s);
  for (const hx of [-30, -20])
    poly(
      g,
      METAL,
      [
        [hx, -14],
        [hx + 4, -14],
        [hx - 2, -22],
        [hx - 6, -20],
      ],
      cx,
      cy,
      s,
    );
  g.lineStyle(2 * s, METAL, 1).strokeCircle(cx - 26 * s, cy + 15 * s, 6 * s);
  // Two fat barrels, stacked, sawn short.
  rect(g, METAL, 0, -14, 98, 11, cx, cy, s);
  rect(g, METAL, 0, -2, 98, 11, cx, cy, s);
  rect(g, METAL_LIGHT, 0, -14, 98, 3, cx, cy, s);
  rect(g, METAL_DARK, 0, -3, 98, 2, cx, cy, s);
  rect(g, METAL_DARK, 96, -15, 5, 25, cx, cy, s); // the sawn muzzle
  // Forend.
  poly(
    g,
    WOOD,
    [
      [2, 9],
      [56, 9],
      [52, 18],
      [6, 18],
    ],
    cx,
    cy,
    s,
  );
  rect(g, BRASS, 92, -16, 4, 3, cx, cy, s); // bead sight
}

function scrapSmg(g: G, cx: number, cy: number, s: number): void {
  // Folding wire stock.
  g.lineStyle(4 * s, METAL_DARK, 1);
  g.strokeRect(cx - 118 * s, cy - 8 * s, 52 * s, 20 * s);
  rect(g, METAL, -122, -10, 6, 24, cx, cy, s);
  // Body: mismatched scrap plates with rivets.
  rect(g, METAL_DARK, -66, -16, 104, 28, cx, cy, s);
  rect(g, 0x7a6a52, -60, -14, 34, 14, cx, cy, s);
  rect(g, 0x5c6a72, -24, -14, 40, 10, cx, cy, s);
  rect(g, 0x8a5a3a, 18, -2, 18, 12, cx, cy, s);
  g.fillStyle(METAL_LIGHT, 1);
  for (const [rx, ry] of [
    [-56, -10],
    [-30, -10],
    [-20, -10],
    [12, -8],
    [22, 6],
    [32, 6],
  ] as const)
    g.fillCircle(cx + rx * s, cy + ry * s, 1.8 * s);
  // Grip and the long box magazine.
  poly(
    g,
    WOOD_DARK,
    [
      [-46, 12],
      [-30, 12],
      [-34, 36],
      [-50, 36],
    ],
    cx,
    cy,
    s,
  );
  poly(
    g,
    METAL,
    [
      [-14, 12],
      [2, 12],
      [10, 52],
      [-6, 54],
    ],
    cx,
    cy,
    s,
  );
  for (let i = 0; i < 4; i++) rect(g, METAL_DARK, -10 + i * 1.9, 20 + i * 8, 13, 2, cx, cy, s);
  g.lineStyle(2 * s, METAL, 1).strokeCircle(cx - 22 * s, cy + 18 * s, 5 * s);
  // Perforated shroud, short barrel, brake.
  rect(g, METAL, 38, -12, 50, 18, cx, cy, s);
  g.fillStyle(0x1a1c20, 1);
  for (let i = 0; i < 5; i++) g.fillCircle(cx + (45 + i * 9) * s, cy - 3 * s, 2.6 * s);
  rect(g, METAL_DARK, 88, -7, 22, 8, cx, cy, s);
  rect(g, METAL_LIGHT, 104, -10, 8, 14, cx, cy, s);
  rect(g, BRASS, -6, -20, 12, 4, cx, cy, s); // a brass sight
}

/** The gun with this id (an unknown id gets the Long Gun's shape). */
export function drawGunProfile(g: G, id: string, cx: number, cy: number, s = 1): void {
  // A soft shadow under it, as if lying on the bench.
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(cx, cy + 34 * s, 250 * s, 18 * s);
  if (id === 'double_barrel') doubleBarrel(g, cx, cy, s);
  else if (id === 'scrap_smg') scrapSmg(g, cx, cy, s);
  else longGun(g, cx, cy, s);
}
