/**
 * The look of the framed screens (main menu, pause): fonts, the gold-on-dark-walnut palette and
 * the small drawn ornaments they share. Cosmetic constants live in code (decided 2026-12-10).
 */
import Phaser from 'phaser';

export const UiFonts = {
  /** Titles and framed buttons: a bookish serif that every desktop and phone has. */
  display: '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif',
  body: 'system-ui, sans-serif',
} as const;

export const Ornate = {
  gold: 0xd9a441,
  goldLight: 0xf6d690,
  goldDark: 0x7a5420,
  ink: 0x120d0a,
  plate: 0x211912,
  plateLight: 0x2e2318,
  plateHover: 0x3a2b1c,
  platePress: 0x17110c,
  danger: 0xc8503a,
  cream: '#f1e4c8',
  creamDim: '#b9a888',
  goldCss: '#f2c463',
} as const;

const V = Phaser.Math.Vector2;

/** A small diamond (rhombus) centred on (x, y). */
export function fillDiamond(g: Phaser.GameObjects.Graphics, x: number, y: number, rx: number, ry = rx): void {
  g.fillPoints([new V(x, y - ry), new V(x + rx, y), new V(x, y + ry), new V(x - rx, y)], true);
}

/**
 * The divider under a title: two gold rules that thin out toward their ends, a diamond at each
 * inner end and the Svan cap's cross in the middle.
 */
export function drawOrnament(g: Phaser.GameObjects.Graphics, cx: number, y: number, half: number): void {
  const steps = 12;
  const gap = 26;
  for (let i = 0; i < steps; i++) {
    const a = 0.9 * (1 - i / steps);
    const x0 = gap + ((half - gap) * i) / steps;
    const w = (half - gap) / steps;
    g.fillStyle(Ornate.gold, a);
    g.fillRect(cx + x0, y - 1, w, 2);
    g.fillRect(cx - x0 - w, y - 1, w, 2);
  }
  g.fillStyle(Ornate.gold, 1);
  fillDiamond(g, cx - gap + 4, y, 4);
  fillDiamond(g, cx + gap - 4, y, 4);
  // The cross: a diamond with four short arms.
  fillDiamond(g, cx, y, 9);
  g.fillStyle(Ornate.ink, 1);
  fillDiamond(g, cx, y, 5);
  g.fillStyle(Ornate.goldLight, 1);
  g.fillRect(cx - 1, y - 4, 2, 8);
  g.fillRect(cx - 4, y - 1, 8, 2);
}

/** A warm gold gradient for a title text (top light, bottom deep). */
export function goldFill(text: Phaser.GameObjects.Text): Phaser.GameObjects.Text {
  const h = text.height;
  const grad = text.context.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.15, '#fff1c8');
  grad.addColorStop(0.55, '#f2c463');
  grad.addColorStop(0.95, '#b9782c');
  return text.setFill(grad);
}

/**
 * A framed panel: a soft shadow, a dark plate, a gold double border with cut corners and a
 * diamond on each corner.
 */
export function drawPanel(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  w: number,
  h: number,
): void {
  const x = cx - w / 2;
  const y = cy - h / 2;
  const cut = 14;
  const outline = (inset: number) => {
    const c = Math.max(2, cut - inset * 0.6);
    return [
      new V(x + inset + c, y + inset),
      new V(x + w - inset - c, y + inset),
      new V(x + w - inset, y + inset + c),
      new V(x + w - inset, y + h - inset - c),
      new V(x + w - inset - c, y + h - inset),
      new V(x + inset + c, y + h - inset),
      new V(x + inset, y + h - inset - c),
      new V(x + inset, y + inset + c),
    ];
  };
  g.fillStyle(0x000000, 0.45);
  g.fillPoints(
    outline(0).map((p) => new V(p.x + 6, p.y + 8)),
    true,
  );
  g.fillStyle(Ornate.plate, 0.97);
  g.fillPoints(outline(0), true);
  // A lighter band at the top, as if lit from above.
  for (let i = 0; i < 8; i++) {
    g.fillStyle(Ornate.plateLight, 0.08);
    g.fillRect(x + cut, y + 4, w - cut * 2, 12 + i * 10);
  }
  g.lineStyle(2, Ornate.gold, 1);
  g.strokePoints(outline(0), true);
  g.lineStyle(1, Ornate.gold, 0.35);
  g.strokePoints(outline(7), true);
  g.fillStyle(Ornate.gold, 1);
  for (const [px, py] of [
    [x + 7, y + 7],
    [x + w - 7, y + 7],
    [x + 7, y + h - 7],
    [x + w - 7, y + h - 7],
  ] as const)
    fillDiamond(g, px, py, 4);
}

/** A screen title: gold serif with a dark stroke and shadow, and the ornament under it. */
export function createScreenTitle(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  size = 40,
): Phaser.GameObjects.Text {
  const title = scene.add
    .text(x, y, label, {
      fontFamily: UiFonts.display,
      fontSize: `${size}px`,
      fontStyle: 'bold',
      color: Ornate.cream,
    })
    .setOrigin(0.5)
    .setLetterSpacing(Math.round(size / 10));
  goldFill(title).setStroke('#1a0e06', 6).setShadow(0, 4, '#000000', 6, true, true);
  drawOrnament(scene.add.graphics(), x, y + size * 0.95, 200);
  return title;
}

/** Gold title look for a text made elsewhere (overlay screens: level-up, chest, build, results). */
export function styleTitle(text: Phaser.GameObjects.Text, stroke = 5): Phaser.GameObjects.Text {
  return goldFill(text).setStroke('#1a0e06', stroke).setShadow(0, 3, '#000000', 5, true, true);
}
