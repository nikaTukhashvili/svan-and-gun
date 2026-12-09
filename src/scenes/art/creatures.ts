/**
 * Creature and hero art (visual polish V2, docs/VISUAL_PLAN.md), drawn once at boot into textures.
 * Still procedural: Phase 2 art replaces these textures one by one.
 *
 * Each enemy keeps its old shape as the core of its silhouette (circle imp, triangle Ali, diamond
 * Ochopintre, hexagon Rokapi, square Devi) and its colour, so players who learned the shapes still
 * read them. Enemies are small on screen (12–26 px radius), so the art is bold shapes, not detail.
 *
 * Orientation: Ali and Ochopintre are seen from above and point along +x (EnemyView turns them to
 * face where they go). The rest face the camera and are mirrored to face their direction.
 */
import Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;
const V = Phaser.Math.Vector2;

/** Scale a colour's channels: below 1 darkens, above 1 lightens. */
export function shade(color: number, f = 0.55): number {
  const ch = (s: number) => Math.min(255, Math.round(((color >> s) & 0xff) * f));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

const INK = 0x16181c;

/** A drawing for a creature of radius `r` (px) centred at (c, c) in a texture of `size` px. */
export interface CreatureArt {
  /** Texture size as a multiple of the radius (room for horns, staffs, hair). */
  sizeK: number;
  draw(g: G, c: number, r: number, color: number): void;
}

function eye(g: G, x: number, y: number, r: number, iris = 0xffffff, pupil = INK, slit = false): void {
  g.fillStyle(iris, 1).fillCircle(x, y, r);
  if (slit) g.fillStyle(pupil, 1).fillEllipse(x, y, r * 0.5, r * 1.6);
  else g.fillStyle(pupil, 1).fillCircle(x, y + r * 0.2, r * 0.55);
}

/** A curved horn: a thick tapering stroke along a bent path. */
function horn(g: G, pts: [number, number][], width: number, color: number): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const w = width * (1 - i / pts.length);
    g.lineStyle(w, color, 1).lineBetween(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1]);
  }
}

/** Kaji Imp: a small red imp with horns, bat wings, a tail and a toothy grin. */
const kaji: CreatureArt = {
  sizeK: 3,
  draw(g, c, r, color) {
    const dark = shade(color, 0.5);
    // Tail behind, curling out to the right with an arrow tip.
    g.lineStyle(r * 0.18, dark, 1);
    g.strokePoints(
      [new V(c + r * 0.5, c + r * 0.6), new V(c + r * 1.1, c + r * 0.9), new V(c + r * 1.3, c + r * 0.4)],
      false,
    );
    g.fillStyle(dark, 1).fillTriangle(
      c + r * 1.15,
      c + r * 0.35,
      c + r * 1.45,
      c + r * 0.45,
      c + r * 1.3,
      c + r * 0.1,
    );
    // Bat wings.
    for (const s of [-1, 1]) {
      g.fillStyle(dark, 1).fillTriangle(
        c + s * r * 0.6,
        c - r * 0.3,
        c + s * r * 1.45,
        c - r * 0.75,
        c + s * r * 1.2,
        c + r * 0.35,
      );
      g.lineStyle(1.5, INK, 0.8).lineBetween(c + s * r * 0.6, c - r * 0.3, c + s * r * 1.45, c - r * 0.75);
    }
    // Horns.
    for (const s of [-1, 1])
      g.fillStyle(0xf1e3c8, 1)
        .lineStyle(1.5, INK, 1)
        .fillTriangle(
          c + s * r * 0.25,
          c - r * 0.75,
          c + s * r * 0.7,
          c - r * 0.55,
          c + s * r * 0.65,
          c - r * 1.3,
        );
    // Body and belly.
    g.fillStyle(color, 1).lineStyle(2, INK, 1).fillCircle(c, c, r).strokeCircle(c, c, r);
    g.fillStyle(shade(color, 1.35), 0.6).fillEllipse(c, c + r * 0.35, r * 1.1, r * 0.8);
    // Yellow slit eyes and a grin.
    eye(g, c - r * 0.35, c - r * 0.2, r * 0.24, 0xffd23a, INK, true);
    eye(g, c + r * 0.35, c - r * 0.2, r * 0.24, 0xffd23a, INK, true);
    g.fillStyle(INK, 1).fillEllipse(c, c + r * 0.32, r * 0.9, r * 0.32);
    for (let i = -1; i <= 1; i++)
      g.fillStyle(0xffffff, 1).fillTriangle(
        c + i * r * 0.25 - r * 0.1,
        c + r * 0.2,
        c + i * r * 0.25 + r * 0.1,
        c + r * 0.2,
        c + i * r * 0.25,
        c + r * 0.38,
      );
  },
};

/** Ali: a hooded hag seen from above, pointing +x, long hair streaming behind, claws ahead. */
const ali: CreatureArt = {
  sizeK: 3.2,
  draw(g, c, r, color) {
    const dark = shade(color, 0.45);
    // Hair: wavy strands trailing back (-x).
    for (let i = -2; i <= 2; i++) {
      const y0 = c + i * r * 0.2;
      g.lineStyle(r * 0.16, 0x2a1a33, 1);
      g.strokePoints(
        [
          new V(c - r * 0.3, y0),
          new V(c - r * 0.9, y0 + r * 0.25 * (i % 2 === 0 ? 1 : -1)),
          new V(c - r * 1.5, y0 + i * r * 0.15),
        ],
        false,
      );
    }
    // Claws reaching forward.
    for (const s of [-1, 1]) {
      g.lineStyle(r * 0.1, 0xe8dcc8, 1);
      for (let k = 0; k < 3; k++)
        g.lineBetween(c + r * 0.55, c + s * r * (0.45 + k * 0.12), c + r * 1.2, c + s * r * (0.5 + k * 0.18));
    }
    // Cloak: the triangle, pointing +x.
    const pts = [0, 1, 2].map(
      (i) =>
        new V(c + Math.cos((i / 3) * Math.PI * 2) * r * 1.1, c + Math.sin((i / 3) * Math.PI * 2) * r * 1.1),
    );
    g.fillStyle(color, 1).lineStyle(2, INK, 1).fillPoints(pts, true).strokePoints(pts, true);
    g.fillStyle(shade(color, 1.3), 0.5).fillTriangle(pts[1]!.x, pts[1]!.y, c, c, pts[0]!.x, pts[0]!.y);
    // Hood opening with glowing eyes.
    g.fillStyle(dark, 1).fillCircle(c + r * 0.2, c, r * 0.45);
    g.fillStyle(0xff7bf2, 1)
      .fillCircle(c + r * 0.38, c - r * 0.16, r * 0.11)
      .fillCircle(c + r * 0.38, c + r * 0.16, r * 0.11);
  },
};

/** Ochopintre: a goat-legged forest spirit from above, pointing +x: horns, hooves, the chest horn. */
const ochopintre: CreatureArt = {
  sizeK: 3,
  draw(g, c, r, color) {
    const dark = shade(color, 0.5);
    // Hooves at the four sides.
    for (const [dx, dy] of [
      [-0.35, -0.85],
      [-0.35, 0.85],
      [0.35, -0.8],
      [0.35, 0.8],
    ] as const)
      g.fillStyle(0x2b2118, 1).fillEllipse(c + dx * r, c + dy * r, r * 0.35, r * 0.25);
    // Furry body: the diamond with shaggy stripes.
    const body = [0, 1, 2, 3].map(
      (i) => new V(c + Math.cos((i / 4) * Math.PI * 2) * r, c + Math.sin((i / 4) * Math.PI * 2) * r * 0.85),
    );
    g.fillStyle(color, 1).lineStyle(2, INK, 1).fillPoints(body, true).strokePoints(body, true);
    g.lineStyle(1.5, dark, 0.8);
    for (let i = -2; i <= 1; i++)
      g.lineBetween(c + i * r * 0.22, c - r * 0.45, c + i * r * 0.22 - r * 0.12, c + r * 0.45);
    // The chest horn (the folklore detail), pointing forward.
    g.fillStyle(0xf1e3c8, 1)
      .lineStyle(1.5, INK, 1)
      .fillTriangle(c + r * 0.55, c - r * 0.12, c + r * 0.55, c + r * 0.12, c + r * 1.35, c);
    // Goat head with curved horns sweeping back.
    g.fillStyle(0xb08d5a, 1)
      .lineStyle(1.5, INK, 1)
      .fillEllipse(c + r * 0.35, c, r * 0.7, r * 0.6)
      .strokeEllipse(c + r * 0.35, c, r * 0.7, r * 0.6);
    for (const s of [-1, 1])
      horn(
        g,
        [
          [c + r * 0.25, c + s * r * 0.2],
          [c - r * 0.1, c + s * r * 0.6],
          [c - r * 0.55, c + s * r * 0.7],
          [c - r * 0.8, c + s * r * 0.45],
        ],
        r * 0.22,
        0x5a4632,
      );
    eye(g, c + r * 0.5, c - r * 0.16, r * 0.11, 0xffd23a);
    eye(g, c + r * 0.5, c + r * 0.16, r * 0.11, 0xffd23a);
  },
};

/** Rokapi: a robed caster with a hood, glowing eyes and a staff with a green orb. */
const rokapi: CreatureArt = {
  sizeK: 3,
  draw(g, c, r, color) {
    const dark = shade(color, 0.45);
    // Staff on the right with its orb.
    g.lineStyle(r * 0.16, 0x5a3b26, 1).lineBetween(c + r * 0.95, c + r * 1.05, c + r * 0.95, c - r * 1.15);
    g.fillStyle(0x9cff6a, 0.35).fillCircle(c + r * 0.95, c - r * 1.2, r * 0.42);
    g.fillStyle(0xc8ff9a, 1)
      .lineStyle(1.5, INK, 1)
      .fillCircle(c + r * 0.95, c - r * 1.2, r * 0.22)
      .strokeCircle(c + r * 0.95, c - r * 1.2, r * 0.22);
    // Robe: the hexagon, with a dark hem.
    const robe = [0, 1, 2, 3, 4, 5].map(
      (i) =>
        new V(
          c + Math.cos(Math.PI / 6 + (i / 6) * Math.PI * 2) * r,
          c + Math.sin(Math.PI / 6 + (i / 6) * Math.PI * 2) * r,
        ),
    );
    g.fillStyle(color, 1).lineStyle(2, INK, 1).fillPoints(robe, true).strokePoints(robe, true);
    g.fillStyle(dark, 1).fillRect(c - r * 0.85, c + r * 0.55, r * 1.7, r * 0.18);
    // Hood and shadowed face.
    g.fillStyle(dark, 1).fillCircle(c, c - r * 0.3, r * 0.62);
    g.fillStyle(0x1a0f0a, 1).fillEllipse(c, c - r * 0.22, r * 0.8, r * 0.62);
    g.fillStyle(0x9cff6a, 1)
      .fillCircle(c - r * 0.18, c - r * 0.28, r * 0.1)
      .fillCircle(c + r * 0.18, c - r * 0.28, r * 0.1);
    g.fillStyle(0xc08a66, 1).fillTriangle(
      c - r * 0.06,
      c - r * 0.18,
      c + r * 0.06,
      c - r * 0.18,
      c + r * 0.12,
      c,
    );
    // A hand on the staff.
    g.fillStyle(0xc08a66, 1)
      .lineStyle(1, INK, 1)
      .fillCircle(c + r * 0.95, c - r * 0.1, r * 0.17)
      .strokeCircle(c + r * 0.95, c - r * 0.1, r * 0.17);
  },
};

/** One Devi head: a lumpy face with small eyes, a wide mouth and tusks. */
function deviHead(g: G, x: number, y: number, hr: number, skin: number, crown = false): void {
  g.fillStyle(skin, 1).lineStyle(2, INK, 1).fillCircle(x, y, hr).strokeCircle(x, y, hr);
  g.fillStyle(shade(skin, 1.3), 0.5).fillCircle(x - hr * 0.3, y - hr * 0.35, hr * 0.35);
  g.fillStyle(shade(skin, 0.6), 1).fillRect(x - hr * 0.6, y - hr * 0.35, hr * 1.2, hr * 0.14); // heavy brow
  eye(g, x - hr * 0.32, y - hr * 0.05, hr * 0.17, 0xffe9b0);
  eye(g, x + hr * 0.32, y - hr * 0.05, hr * 0.17, 0xffe9b0);
  g.fillStyle(INK, 1).fillEllipse(x, y + hr * 0.45, hr * 0.9, hr * 0.32);
  for (const s of [-1, 1])
    g.fillStyle(0xf1e3c8, 1).fillTriangle(
      x + s * hr * 0.35,
      y + hr * 0.45,
      x + s * hr * 0.2,
      y + hr * 0.45,
      x + s * hr * 0.3,
      y + hr * 0.05,
    );
  if (crown) {
    for (let i = -2; i <= 2; i++)
      g.fillStyle(0xf2b632, 1)
        .lineStyle(1.5, INK, 1)
        .fillTriangle(
          x + i * hr * 0.3 - hr * 0.14,
          y - hr * 0.8,
          x + i * hr * 0.3 + hr * 0.14,
          y - hr * 0.8,
          x + i * hr * 0.3,
          y - hr * (1.35 - Math.abs(i) * 0.12),
        );
    g.fillStyle(0xf2b632, 1).fillRect(x - hr * 0.8, y - hr * 0.95, hr * 1.6, hr * 0.22);
  }
}

/** A Devi: the many-headed giant of Georgian myth. Brute: 3 heads; the Chieftain: 5, a crown, a club. */
function devi(heads: number, chieftain: boolean): CreatureArt {
  return {
    sizeK: 3,
    draw(g, c, r, color) {
      const skin = shade(color, 1.15);
      if (chieftain) {
        // Club over the right shoulder.
        g.lineStyle(r * 0.16, 0x5a3b26, 1).lineBetween(c + r * 0.9, c + r * 0.6, c + r * 1.3, c - r * 0.9);
        g.fillStyle(0x6b4a2e, 1)
          .lineStyle(2, INK, 1)
          .fillCircle(c + r * 1.32, c - r * 0.95, r * 0.28)
          .strokeCircle(c + r * 1.32, c - r * 0.95, r * 0.28);
      }
      // Arms with fists.
      for (const s of [-1, 1]) {
        g.fillStyle(skin, 1)
          .lineStyle(2, INK, 1)
          .fillEllipse(c + s * r * 0.95, c + r * 0.15, r * 0.45, r * 0.9)
          .strokeEllipse(c + s * r * 0.95, c + r * 0.15, r * 0.45, r * 0.9);
        g.fillStyle(shade(skin, 0.85), 1).fillCircle(c + s * r * 1.0, c + r * 0.65, r * 0.25);
      }
      // Torso: the square, rounded, with a fur loincloth (or mantle) and a belt.
      g.fillStyle(color, 1)
        .lineStyle(2, INK, 1)
        .fillRoundedRect(c - r * 0.8, c - r * 0.55, r * 1.6, r * 1.45, r * 0.3)
        .strokeRoundedRect(c - r * 0.8, c - r * 0.55, r * 1.6, r * 1.45, r * 0.3);
      g.fillStyle(shade(color, 1.3), 0.4).fillEllipse(c - r * 0.2, c - r * 0.1, r * 0.8, r * 0.5);
      g.fillStyle(chieftain ? 0x3b2a20 : 0x4a3a2a, 1).fillRect(c - r * 0.8, c + r * 0.4, r * 1.6, r * 0.22);
      if (chieftain)
        for (let i = -3; i <= 3; i++)
          g.fillStyle(0xd8c8a8, 1).fillTriangle(
            c + i * r * 0.22 - r * 0.08,
            c - r * 0.55,
            c + i * r * 0.22 + r * 0.08,
            c - r * 0.55,
            c + i * r * 0.22,
            c - r * 0.3,
          );
      // Heads along the shoulders: the middle one is biggest (and crowned on the Chieftain).
      const hr = r * (heads > 3 ? 0.27 : 0.36);
      const spread = r * (heads > 3 ? 0.36 : 0.52);
      const order = Array.from({ length: heads }, (_, i) => i - (heads - 1) / 2).sort(
        (a, b) => Math.abs(b) - Math.abs(a),
      );
      for (const i of order) {
        const mid = i === 0;
        deviHead(
          g,
          c + i * spread,
          c - r * 0.6 + Math.abs(i) * r * 0.12,
          mid ? hr * 1.15 : hr,
          skin,
          chieftain && mid,
        );
      }
    },
  };
}

/** Art per enemy id; ids without art fall back to the plain shape with eyes. */
export const CREATURES: Readonly<Record<string, CreatureArt>> = {
  kaji,
  ali,
  ochopintre,
  rokapi,
  devi_brute: devi(3, false),
  devi_chieftain: devi(5, true),
};

/**
 * The Svan: the hero, facing the camera (mirrored to face his aim). A round grey Svan felt cap
 * with its dark cross pattern, a dark beard, and a black chokha with gazyri (cartridge holders)
 * across the chest and a dagger at the belt.
 */
export const SVAN: CreatureArt = {
  sizeK: 2.8,
  draw(g, c, r) {
    const chokha = 0x4b3a2f;
    const skin = 0xe8b98f;
    const hair = 0x3b2a1e;
    // Chokha: broad shoulders, wide at the hem, with a lighter edge.
    const coat = [
      new V(c - r * 0.85, c - r * 0.05),
      new V(c + r * 0.85, c - r * 0.05),
      new V(c + r * 1.0, c + r * 1.05),
      new V(c - r * 1.0, c + r * 1.05),
    ];
    g.fillStyle(chokha, 1).lineStyle(2, INK, 1).fillPoints(coat, true).strokePoints(coat, true);
    g.fillStyle(shade(chokha, 1.35), 0.5).fillTriangle(
      c - r * 0.85,
      c - r * 0.05,
      c - r * 0.2,
      c - r * 0.05,
      c - r * 0.95,
      c + r * 0.9,
    );
    // The V of a light shirt (akhalukhi) at the collar.
    g.fillStyle(0xd8d0c0, 1).fillTriangle(
      c - r * 0.22,
      c - r * 0.05,
      c + r * 0.22,
      c - r * 0.05,
      c,
      c + r * 0.4,
    );
    // Gazyri: cartridge holders in two rows on the chest.
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const x = c + s * r * 0.52;
        const y = c + r * 0.1 + i * r * 0.2;
        g.fillStyle(0xe6dcc4, 1).fillRect(x - r * 0.2, y, r * 0.4, r * 0.12);
        g.fillStyle(0x9a8a6a, 1).fillRect(x - r * 0.05, y, r * 0.1, r * 0.12);
      }
    // Belt with a silver dagger (khanjali).
    g.fillStyle(0x2a201a, 1).fillRect(c - r * 0.92, c + r * 0.72, r * 1.84, r * 0.13);
    g.fillStyle(0xc9ced6, 1)
      .lineStyle(1, INK, 1)
      .fillRect(c - r * 0.07, c + r * 0.7, r * 0.14, r * 0.4);
    // Hands at his sides.
    for (const s of [-1, 1])
      g.fillStyle(skin, 1)
        .lineStyle(1.5, INK, 1)
        .fillCircle(c + s * r * 0.98, c + r * 0.62, r * 0.17)
        .strokeCircle(c + s * r * 0.98, c + r * 0.62, r * 0.17);
    // Head: face, brows, eyes, a short dark beard and a moustache.
    const hy = c - r * 0.5;
    g.fillStyle(skin, 1)
      .lineStyle(2, INK, 1)
      .fillCircle(c, hy, r * 0.52)
      .strokeCircle(c, hy, r * 0.52);
    g.fillStyle(hair, 1).fillEllipse(c, hy + r * 0.32, r * 0.86, r * 0.42);
    g.fillStyle(skin, 1).fillEllipse(c, hy + r * 0.22, r * 0.3, r * 0.14);
    g.fillStyle(hair, 1)
      .fillEllipse(c - r * 0.13, hy + r * 0.13, r * 0.28, r * 0.1)
      .fillEllipse(c + r * 0.13, hy + r * 0.13, r * 0.28, r * 0.1);
    g.fillStyle(0xffffff, 1)
      .fillCircle(c - r * 0.19, hy - r * 0.05, r * 0.1)
      .fillCircle(c + r * 0.19, hy - r * 0.05, r * 0.1);
    g.fillStyle(INK, 1)
      .fillCircle(c - r * 0.18, hy - r * 0.03, r * 0.06)
      .fillCircle(c + r * 0.18, hy - r * 0.03, r * 0.06);
    g.fillStyle(hair, 1)
      .fillRect(c - r * 0.32, hy - r * 0.2, r * 0.22, r * 0.06)
      .fillRect(c + r * 0.1, hy - r * 0.2, r * 0.22, r * 0.06);
    // Svan cap (svanuri kudi): a round grey felt cap sitting on the crown, with a dark braided cross.
    const cy = hy - r * 0.42;
    g.fillStyle(0xb5ab98, 1)
      .lineStyle(2, INK, 1)
      .fillEllipse(c, cy, r * 1.1, r * 0.46)
      .strokeEllipse(c, cy, r * 1.1, r * 0.46);
    g.fillStyle(0x8f8574, 1).fillEllipse(c, cy + r * 0.12, r * 1.0, r * 0.14);
    g.lineStyle(r * 0.1, 0x2e2a26, 1)
      .lineBetween(c - r * 0.42, cy - r * 0.02, c + r * 0.42, cy - r * 0.02)
      .lineBetween(c, cy - r * 0.2, c, cy + r * 0.14);
  },
};

/** The Svan's rifle: a long barrel and a wooden stock, pointing along +x from the grip. */
export function drawRifle(g: G, length: number, h: number): void {
  const wood = 0x7a4f2e;
  const steel = 0x3a4048;
  g.fillStyle(wood, 1).lineStyle(1.5, INK, 1);
  g.fillPoints(
    [new V(0, h * 0.3), new V(length * 0.38, h * 0.38), new V(length * 0.38, h * 0.7), new V(0, h * 0.95)],
    true,
  );
  g.strokePoints(
    [new V(0, h * 0.3), new V(length * 0.38, h * 0.38), new V(length * 0.38, h * 0.7), new V(0, h * 0.95)],
    true,
  );
  g.fillStyle(steel, 1)
    .fillRect(length * 0.3, h * 0.35, length * 0.7, h * 0.28)
    .strokeRect(length * 0.3, h * 0.35, length * 0.7, h * 0.28);
  g.fillStyle(0xc9ced6, 1).fillRect(length * 0.3, h * 0.35, length * 0.7, h * 0.07);
  g.fillStyle(0xb08d5a, 1).fillRect(length * 0.42, h * 0.62, length * 0.08, h * 0.25); // trigger guard
}
