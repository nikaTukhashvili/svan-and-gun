/**
 * The village market's drawings: an icon per buff (by its stat) for the ware cards, and the stall
 * itself (striped awning, posts, hanging sign, plank counter). Drawn in code like the rest of the
 * Phase 1 art. Cosmetic only.
 */
import Phaser from 'phaser';
import { fillDiamond, Ornate } from '../../ui/theme';

type G = Phaser.GameObjects.Graphics;
const V = Phaser.Math.Vector2;

/** Each buff's colour, by stat: the medallion behind the icon and the card's accents. */
export const BUFF_COLORS: Readonly<Record<string, number>> = {
  maxHp: 0xd8524a,
  defence: 0x8aa0b8,
  moveSpeed: 0x6cc28a,
  fireRate: 0xf2b632,
  damage: 0xe0763a,
  pickupRadius: 0x6aa6e8,
  hpRegen: 0xe87aa0,
  scrapGain: 0xb8a070,
  rerolls: 0xa98be0,
  revives: 0xf6d690,
};

export function buffColor(stat: string): number {
  return BUFF_COLORS[stat] ?? Ornate.gold;
}

function heart(g: G, x: number, y: number, s: number): void {
  g.fillCircle(x - s * 0.24, y - s * 0.12, s * 0.27);
  g.fillCircle(x + s * 0.24, y - s * 0.12, s * 0.27);
  g.fillTriangle(x - s * 0.5, y - s * 0.04, x + s * 0.5, y - s * 0.04, x, y + s * 0.5);
}

/** The buff's icon centred on (x, y), about `s` px across, in `color` (with dark details). */
export function drawBuffIcon(g: G, stat: string, x: number, y: number, s: number, color: number): void {
  const ink = 0x1a120c;
  g.fillStyle(color, 1);
  g.lineStyle(Math.max(2, s * 0.08), color, 1);
  switch (stat) {
    case 'maxHp':
      heart(g, x, y, s);
      g.fillStyle(0xffffff, 0.35).fillCircle(x - s * 0.28, y - s * 0.2, s * 0.09);
      break;
    case 'defence': {
      const pts = [
        new V(x - s * 0.4, y - s * 0.42),
        new V(x + s * 0.4, y - s * 0.42),
        new V(x + s * 0.38, y + s * 0.02),
        new V(x, y + s * 0.5),
        new V(x - s * 0.38, y + s * 0.02),
      ];
      g.fillPoints(pts, true);
      g.fillStyle(ink, 0.55);
      g.fillRect(x - s * 0.04, y - s * 0.36, s * 0.08, s * 0.72);
      g.fillRect(x - s * 0.3, y - s * 0.12, s * 0.6, s * 0.08);
      break;
    }
    case 'moveSpeed': {
      // A boot with speed lines.
      g.fillRect(x - s * 0.12, y - s * 0.42, s * 0.28, s * 0.6);
      g.fillRoundedRect(x - s * 0.12, y + s * 0.08, s * 0.54, s * 0.26, s * 0.1);
      g.fillStyle(ink, 0.5).fillRect(x - s * 0.12, y + s * 0.3, s * 0.54, s * 0.06);
      g.lineStyle(Math.max(2, s * 0.07), color, 0.8);
      for (let i = 0; i < 3; i++)
        g.lineBetween(x - s * 0.5, y - s * 0.3 + i * s * 0.22, x - s * 0.22, y - s * 0.3 + i * s * 0.22);
      break;
    }
    case 'fireRate':
      // Three cartridges.
      for (let i = -1; i <= 1; i++) {
        const cx = x + i * s * 0.28;
        g.fillStyle(color, 1).fillRect(cx - s * 0.1, y - s * 0.1, s * 0.2, s * 0.5);
        g.fillStyle(0xc87a3a, 1).fillTriangle(
          cx - s * 0.1,
          y - s * 0.1,
          cx + s * 0.1,
          y - s * 0.1,
          cx,
          y - s * 0.46,
        );
        g.fillStyle(ink, 0.45).fillRect(cx - s * 0.1, y + s * 0.3, s * 0.2, s * 0.05);
      }
      break;
    case 'damage': {
      // A flame.
      g.fillPoints(
        [
          new V(x, y - s * 0.5),
          new V(x + s * 0.22, y - s * 0.12),
          new V(x + s * 0.36, y + s * 0.18),
          new V(x + s * 0.2, y + s * 0.46),
          new V(x - s * 0.2, y + s * 0.46),
          new V(x - s * 0.36, y + s * 0.18),
          new V(x - s * 0.16, y - s * 0.06),
        ],
        true,
      );
      g.fillStyle(0xffe08a, 1).fillEllipse(x, y + s * 0.24, s * 0.26, s * 0.36);
      break;
    }
    case 'pickupRadius':
      // A horseshoe magnet.
      g.lineStyle(s * 0.2, color, 1);
      g.beginPath();
      g.arc(x, y - s * 0.02, s * 0.3, Math.PI, 0, true);
      g.strokePath();
      g.fillRect(x - s * 0.4, y - s * 0.02, s * 0.2, s * 0.32);
      g.fillRect(x + s * 0.2, y - s * 0.02, s * 0.2, s * 0.32);
      g.fillStyle(0xe8e6e3, 1);
      g.fillRect(x - s * 0.4, y + s * 0.3, s * 0.2, s * 0.14);
      g.fillRect(x + s * 0.2, y + s * 0.3, s * 0.2, s * 0.14);
      break;
    case 'hpRegen':
      heart(g, x - s * 0.06, y + s * 0.04, s * 0.8);
      g.fillStyle(0xffffff, 1);
      g.fillRect(x + s * 0.22, y - s * 0.46, s * 0.08, s * 0.32);
      g.fillRect(x + s * 0.1, y - s * 0.34, s * 0.32, s * 0.08);
      break;
    case 'scrapGain': {
      // A cog.
      const teeth = 8;
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * Math.PI * 2;
        g.fillCircle(x + Math.cos(a) * s * 0.36, y + Math.sin(a) * s * 0.36, s * 0.1);
      }
      g.fillCircle(x, y, s * 0.34);
      g.fillStyle(ink, 0.7).fillCircle(x, y, s * 0.12);
      break;
    }
    case 'rerolls':
      // Two dice.
      for (const [dx, dy, r] of [
        [-0.16, 0.08, -0.2],
        [0.18, -0.12, 0.25],
      ] as const) {
        const cx = x + dx * s;
        const cy = y + dy * s;
        const h = s * 0.25;
        const c = Math.cos(r);
        const si = Math.sin(r);
        const p = (u: number, v: number) => new V(cx + u * c - v * si, cy + u * si + v * c);
        g.fillStyle(color, 1).fillPoints([p(-h, -h), p(h, -h), p(h, h), p(-h, h)], true);
        g.fillStyle(ink, 0.8);
        for (const [u, v] of [
          [-0.5, -0.5],
          [0.5, 0.5],
          [0, 0],
        ] as const) {
          const q = p(u * h, v * h);
          g.fillCircle(q.x, q.y, s * 0.045);
        }
      }
      break;
    case 'revives':
      // A rising feather of light: the second wind.
      g.fillEllipse(x, y - s * 0.04, s * 0.32, s * 0.86);
      g.fillStyle(ink, 0.5);
      g.fillRect(x - s * 0.02, y - s * 0.4, s * 0.04, s * 0.86);
      g.fillStyle(0xffffff, 0.6);
      fillDiamond(g, x + s * 0.3, y - s * 0.32, s * 0.06, s * 0.1);
      fillDiamond(g, x - s * 0.32, y - s * 0.12, s * 0.05, s * 0.08);
      break;
    default:
      fillDiamond(g, x, y, s * 0.36);
  }
}

/** The stall: a striped awning with a scalloped edge across the top and posts down the sides. */
export function drawAwning(g: G, w: number, h: number): void {
  const stripe = 64;
  const red = 0x8e2b22;
  const cream = 0xe6d3ad;
  const scallop = stripe / 2;
  for (let x = 0, i = 0; x < w; x += stripe, i++) {
    const c = i % 2 === 0 ? red : cream;
    g.fillStyle(c, 1);
    g.fillRect(x, 0, stripe, h);
    g.fillCircle(x + scallop, h, scallop);
  }
  // Shade: darker toward the top (the fold), a soft line where the fabric meets the frame.
  for (let i = 0; i < 10; i++) {
    g.fillStyle(0x000000, 0.045);
    g.fillRect(0, 0, w, h * (1 - i / 10));
  }
  g.fillStyle(0x3a2414, 1).fillRect(0, 0, w, 10);
  g.fillStyle(0x000000, 0.25).fillRect(0, 10, w, 3);
}

/** A wooden post from the awning to the counter. */
export function drawPost(g: G, x: number, top: number, bottom: number): void {
  g.fillStyle(0x3d2616, 1).fillRect(x - 11, top, 22, bottom - top);
  g.fillStyle(0x5a3a22, 1).fillRect(x - 11, top, 7, bottom - top);
  g.fillStyle(0x000000, 0.3).fillRect(x + 7, top, 4, bottom - top);
}

/** The counter: planks along the bottom with a lighter top edge. */
export function drawCounter(g: G, y: number, w: number, h: number): void {
  g.fillStyle(0x4a2e1a, 1).fillRect(0, y, w, h);
  g.fillStyle(0x6e4a2c, 1).fillRect(0, y, w, 8);
  g.fillStyle(0x000000, 0.35).fillRect(0, y + 8, w, 3);
  for (let i = 0; i < 3; i++) {
    const py = y + 22 + i * ((h - 22) / 3);
    g.fillStyle(0x000000, 0.25).fillRect(0, py, w, 2);
  }
  for (let x = 90, k = 0; x < w; x += 170 + (k % 3) * 30, k++) {
    g.fillStyle(0x000000, 0.22).fillRect(x, y + 11, 2, h);
  }
}

/** The hanging signboard: two ropes and a board with a gold frame, centred on (cx, cy). */
export function drawSign(g: G, cx: number, cy: number, w: number, h: number, ropeTop: number): void {
  g.lineStyle(3, 0x8a7350, 1);
  g.lineBetween(cx - w * 0.38, ropeTop, cx - w * 0.38, cy - h / 2);
  g.lineBetween(cx + w * 0.38, ropeTop, cx + w * 0.38, cy - h / 2);
  g.fillStyle(0x000000, 0.45).fillRoundedRect(cx - w / 2 + 4, cy - h / 2 + 6, w, h, 8);
  g.fillStyle(0x4a2e1a, 1).fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 8);
  g.fillStyle(0x5e3c22, 1).fillRect(cx - w / 2 + 6, cy - h / 2 + h * 0.48, w - 12, 2);
  g.lineStyle(2, Ornate.gold, 1).strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 8);
  g.lineStyle(1, Ornate.gold, 0.35).strokeRoundedRect(cx - w / 2 + 5, cy - h / 2 + 5, w - 10, h - 10, 5);
  g.fillStyle(Ornate.gold, 1);
  for (const sx of [-1, 1]) g.fillCircle(cx + sx * w * 0.38, cy - h / 2 + 7, 3.5);
}
