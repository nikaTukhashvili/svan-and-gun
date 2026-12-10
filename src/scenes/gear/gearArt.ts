/**
 * Gear icons drawn in code (docs/VISUAL_PLAN.md, V5c), one per slot kind: the round felt Svan hat
 * with its cross, a cloak (burka), a chokha with gazyri cartridge loops, a ring with a gem and a
 * tall boot. In the item's rarity colour; an empty slot gets the same shape as a faint outline.
 */
import Phaser from 'phaser';
import type { ItemSlotKind } from '../../data/types';
import { darken, lighten } from '../fx/AuraEmitter';

const OUTLINE = 0x0b0c0f;
const EMPTY = 0x3a404b;
const BRASS = 0xc8a050;

const V = (x: number, y: number) => new Phaser.Math.Vector2(x, y);

/** Draw the `kind` icon centred on (x, y), fitting an `s` × `s` box. `color` null: an empty slot. */
export function drawGearIcon(
  g: Phaser.GameObjects.Graphics,
  kind: ItemSlotKind,
  x: number,
  y: number,
  s: number,
  color: number | null,
): void {
  const empty = color === null;
  const c = color ?? EMPTY;
  const body = empty ? 0x000000 : darken(c, 0.25);
  const fill = (alpha = 1) => g.fillStyle(body, empty ? 0 : alpha);
  const line = (w = 2) => g.lineStyle(w, empty ? EMPTY : OUTLINE, empty ? 0.8 : 1);
  const accent = (alpha = 1) => g.fillStyle(lighten(c, 0.45), empty ? 0 : alpha);

  switch (kind) {
    case 'hat': {
      // A round felt cap with a flat band and the Svan cross on top.
      fill().fillEllipse(x, y - s * 0.02, s * 0.8, s * 0.64);
      line().strokeEllipse(x, y - s * 0.02, s * 0.8, s * 0.64);
      g.fillStyle(empty ? 0 : darken(c, 0.55), empty ? 0 : 1).fillRect(
        x - s * 0.42,
        y + s * 0.14,
        s * 0.84,
        s * 0.14,
      );
      line().strokeRect(x - s * 0.42, y + s * 0.14, s * 0.84, s * 0.14);
      if (!empty) {
        g.lineStyle(2, lighten(c, 0.5), 0.9);
        g.lineBetween(x - s * 0.28, y - s * 0.06, x + s * 0.28, y - s * 0.06);
        g.lineBetween(x, y - s * 0.3, x, y + s * 0.12);
      }
      break;
    }
    case 'cloak': {
      // A burka: narrow at the shoulders, wide and square at the hem, a dark collar.
      const pts = [
        V(x - s * 0.2, y - s * 0.38),
        V(x + s * 0.2, y - s * 0.38),
        V(x + s * 0.44, y + s * 0.4),
        V(x - s * 0.44, y + s * 0.4),
      ];
      fill().fillPoints(pts, true);
      line().strokePoints(pts, true);
      if (!empty) {
        g.fillStyle(darken(c, 0.6), 1).fillRect(x - s * 0.22, y - s * 0.4, s * 0.44, s * 0.1);
        g.lineStyle(1, lighten(c, 0.3), 0.6);
        g.lineBetween(x - s * 0.1, y - s * 0.26, x - s * 0.18, y + s * 0.36);
        g.lineBetween(x + s * 0.1, y - s * 0.26, x + s * 0.18, y + s * 0.36);
      }
      break;
    }
    case 'chokha': {
      // A long coat, the V of the shirt and two rows of gazyri (cartridge loops) on the chest.
      const pts = [
        V(x - s * 0.3, y - s * 0.36),
        V(x + s * 0.3, y - s * 0.36),
        V(x + s * 0.38, y + s * 0.42),
        V(x - s * 0.38, y + s * 0.42),
      ];
      fill().fillPoints(pts, true);
      line().strokePoints(pts, true);
      if (!empty) {
        g.fillStyle(0xd8d0c0, 1).fillTriangle(
          x - s * 0.1,
          y - s * 0.36,
          x + s * 0.1,
          y - s * 0.36,
          x,
          y - s * 0.12,
        );
        for (let k = 0; k < 4; k++) {
          const yy = y - s * 0.26 + k * s * 0.09;
          g.fillStyle(BRASS, 1).fillRect(x - s * 0.24, yy, s * 0.1, s * 0.05);
          g.fillStyle(BRASS, 1).fillRect(x + s * 0.14, yy, s * 0.1, s * 0.05);
        }
        g.fillStyle(darken(c, 0.65), 1).fillRect(x - s * 0.34, y + s * 0.1, s * 0.68, s * 0.06);
      }
      break;
    }
    case 'ring': {
      // A band with a gem on top and a glint.
      g.lineStyle(s * 0.12, empty ? EMPTY : darken(c, 0.1), empty ? 0.8 : 1).strokeCircle(
        x,
        y + s * 0.08,
        s * 0.24,
      );
      if (!empty) {
        g.lineStyle(1.5, OUTLINE, 1).strokeCircle(x, y + s * 0.08, s * 0.31);
        const gem = [
          V(x, y - s * 0.36),
          V(x + s * 0.13, y - s * 0.2),
          V(x, y - s * 0.06),
          V(x - s * 0.13, y - s * 0.2),
        ];
        accent().fillPoints(gem, true);
        g.lineStyle(1.5, OUTLINE, 1).strokePoints(gem, true);
        g.fillStyle(0xffffff, 0.9).fillCircle(x - s * 0.04, y - s * 0.24, s * 0.035);
      }
      break;
    }
    case 'boots': {
      // A tall boot: the shaft, then the foot pointing right, a dark sole.
      const pts = [
        V(x - s * 0.22, y - s * 0.4),
        V(x + s * 0.06, y - s * 0.4),
        V(x + s * 0.06, y + s * 0.12),
        V(x + s * 0.36, y + s * 0.24),
        V(x + s * 0.36, y + s * 0.4),
        V(x - s * 0.22, y + s * 0.4),
      ];
      fill().fillPoints(pts, true);
      line().strokePoints(pts, true);
      if (!empty) {
        g.fillStyle(darken(c, 0.6), 1).fillRect(x - s * 0.22, y + s * 0.33, s * 0.58, s * 0.07);
        g.fillStyle(lighten(c, 0.3), 0.6).fillRect(x - s * 0.22, y - s * 0.4, s * 0.28, s * 0.07);
      }
      break;
    }
  }
}
