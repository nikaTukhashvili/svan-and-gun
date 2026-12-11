/**
 * The Svan's equipment, drawn (docs/VISUAL_PLAN.md, V5c).
 * - `PaperDoll` (build sheet): the Svan from the front, wearing what is equipped in its rarity
 *   colour (hat, cloak, chokha with gazyri, rings on his hands, boots); bare where a slot is empty.
 *   Around him one frame per slot (icon, name, level and rarity) with a line to the body part.
 *   Element gear gives off its element (`AuraEmitter`), legendaries glow; hovering a frame lights
 *   it, its line and the body part.
 * - `GearStrip` (chest screen): the same frames in a compact row; `pop` drops a new piece in.
 * Cosmetic only: constants in code.
 */
import Phaser from 'phaser';
import { Ornate } from '../../ui/theme';
import { UiColors } from '../../config';
import type { GameData, ItemSlotKind } from '../../data/types';
import { itemName, slotName, type Equipment, type Item } from '../../systems/items';
import { gearStyle, type GearStyle } from '../../ui/gearStyle';
import { rarityCss } from '../../ui/itemText';
import { sfxFor } from '../audio/Sfx';
import { AuraEmitter, darken, lighten, type AuraSource } from '../fx/AuraEmitter';
import { TextureKeys } from '../placeholderTextures';
import { drawGearIcon } from './gearArt';

const FONT = 'system-ui, sans-serif';
const OUTLINE = 0x0b0c0f;
/** Frame colours: the warm walnut and gold of the framed screens (`ui/theme.ts`). */
const PANEL = Ornate.plate;
const EMPTY = 0x5a4630;
const EMPTY_HOVER = 0x8a6a40;
const SKIN = 0xe8b98f;
const HAIR = 0x3b2a1e;
const SHIRT = 0xd8d0c0;
const TROUSERS = 0x2a2a30;
const BRASS = 0xc8a050;
const LEGEND_GOLD = 0xffcf6a;

/** Build sheet frames: size, and how far the side ones sit from the figure's centre line. */
const FRAME_W = 150;
const FRAME_H = 70;
const FRAME_SIDE = 146;
/** The figure's offset below the frames' top line. */
const FIGURE_DY = 10;

const V = (x: number, y: number) => new Phaser.Math.Vector2(x, y);
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Where each kind of gear sits on the doll (relative to its centre line and top) and its size. */
const ANCHORS: Record<ItemSlotKind, { x: number; y: number; w: number; h: number }> = {
  hat: { x: 0, y: 74, w: 54, h: 34 },
  cloak: { x: -44, y: 134, w: 40, h: 60 },
  chokha: { x: 0, y: 170, w: 74, h: 96 },
  ring: { x: -48, y: 210, w: 16, h: 16 },
  boots: { x: 0, y: 274, w: 60, h: 36 },
};

/** Equipment position `i` and what it holds, with the doll anchor (rings: left hand, then right). */
interface SlotInfo {
  i: number;
  kind: ItemSlotKind;
  item: Item | null;
  style: GearStyle | null;
  anchor: { x: number; y: number; w: number; h: number };
}

function slotInfos(gd: GameData, equipment: Readonly<Equipment>): SlotInfo[] {
  let rings = 0;
  return gd.items.equipment.map((kind, i) => {
    const item = equipment[i] ?? null;
    const a = { ...ANCHORS[kind] };
    if (kind === 'ring') a.x = rings++ === 0 ? -48 : 48;
    return { i, kind, item, style: item ? gearStyle(gd, item) : null, anchor: a };
  });
}

/** One equipment frame: panel, icon, slot name, item name, level and rarity. */
function drawFrame(
  scene: Phaser.Scene,
  gd: GameData,
  s: SlotInfo,
  w: number,
  h: number,
  iconSize: number,
  compact: boolean,
): {
  box: Phaser.GameObjects.Container;
  panel: Phaser.GameObjects.Rectangle;
  glow: Phaser.GameObjects.Rectangle;
} {
  const color = s.style?.color ?? EMPTY;
  const glow = scene.add
    .rectangle(0, 0, w + 8, h + 8)
    .setStrokeStyle(4, color, 1)
    .setAlpha(s.style ? 0.25 : 0);
  const panel = scene.add.rectangle(0, 0, w, h, PANEL, 1).setStrokeStyle(2, color);
  const g = scene.add.graphics();
  const ix = -w / 2 + iconSize / 2 + 8;
  // A dark well behind the icon.
  g.fillStyle(Ornate.ink, 1).fillRoundedRect(
    ix - iconSize / 2 - 3,
    -iconSize / 2 - 3,
    iconSize + 6,
    iconSize + 6,
    5,
  );
  drawGearIcon(g, s.kind, ix, 0, iconSize, s.style?.color ?? null);
  const tx = ix + iconSize / 2 + 8;
  const tw = w / 2 - tx - 4;
  const text = (y: number, str: string, size: number, col: string, bold = false) =>
    scene.add
      .text(tx, y, str, {
        fontFamily: FONT,
        fontSize: `${size}px`,
        color: col,
        fontStyle: bold ? 'bold' : 'normal',
      })
      .setOrigin(0, 0.5)
      .setWordWrapWidth(tw);
  const parts: Phaser.GameObjects.GameObject[] = [glow, panel, g];
  const slot = slotName(gd, s.i).toUpperCase();
  if (!s.item || !s.style) {
    parts.push(text(compact ? -8 : -h / 2 + 12, slot, 10, UiColors.textDim, true));
    parts.push(text(compact ? 9 : 4, 'empty', 12, '#5b6270'));
  } else {
    const rarity = rarityCss(s.style.rarity);
    if (!compact) parts.push(text(-h / 2 + 12, slot, 10, UiColors.textDim, true));
    const name = text(compact ? -8 : 0, itemName(gd, s.item.id), 12, UiColors.text, true);
    // Long names ("Boots of the Mountain Runner") step down a size to stay on two lines.
    if (name.height > 32) name.setFontSize(10);
    parts.push(name);
    parts.push(
      text(
        compact ? 10 : h / 2 - 11,
        `Lv ${s.item.level} · ${capitalize(s.style.rarity)}`,
        compact ? 10 : 11,
        rarity,
      ),
    );
  }
  const box = scene.add.container(0, 0, parts);
  if (s.style?.glow)
    scene.tweens.add({
      targets: glow,
      alpha: 0.7,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  return { box, panel, glow };
}

export interface PaperDollOptions {
  cx: number;
  top: number;
  intensity: () => number;
  depth: number;
}

export class PaperDoll {
  private readonly auras: AuraEmitter;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly gd: GameData,
    private readonly opts: PaperDollOptions,
  ) {
    this.auras = new AuraEmitter(scene, opts.intensity, opts.depth + 2);
  }

  draw(equipment: Readonly<Equipment>): void {
    const { cx, depth } = this.opts;
    // The figure sits a little below the frames' top line, clear of the hat frame.
    const top = this.opts.top + FIGURE_DY;
    const slots = slotInfos(this.gd, equipment);
    const lines = this.scene.add.graphics().setDepth(depth);
    const figure = this.scene.add.graphics().setDepth(depth + 1);
    const highlight = this.scene.add
      .graphics()
      .setDepth(depth + 1)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.drawSvan(figure, cx, top, slots);

    // Legendary pieces shimmer on the body.
    for (const s of slots) {
      if (!s.style?.glow) continue;
      const a = s.anchor;
      const shine = this.scene.add
        .image(cx + a.x, top + a.y, TextureKeys.fxDot)
        .setTint(LEGEND_GOLD)
        .setDisplaySize(a.w * 2.2, a.h * 2.2)
        .setAlpha(0.12)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(depth + 1);
      this.scene.tweens.add({
        targets: shine,
        alpha: 0.35,
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Element gear gives off its element from where it sits.
    const sources: AuraSource[] = [];
    for (const s of slots)
      if (s.style && s.style.aura.length > 0)
        sources.push({
          x: cx + s.anchor.x,
          y: top + s.anchor.y,
          w: s.anchor.w,
          h: s.anchor.h,
          color: s.style.color,
          aura: s.style.aura,
          rate: 1 + Math.min(1.5, ((s.item?.level ?? 1) - 1) * 0.15),
        });
    this.auras.setSources(sources);

    // Frames around the figure, each with a line to its body part.
    const w = FRAME_W;
    const h = FRAME_H;
    const at = this.framePositions(cx, this.opts.top);
    const sfx = sfxFor(this.scene.game);
    slots.forEach((s, i) => {
      const [fx, fy] = at[i] ?? [cx, top];
      const ax = cx + s.anchor.x;
      const ay = top + s.anchor.y;
      // The line leaves the frame from the side (or edge) facing the body part.
      const ex = Math.abs(fx - ax) < w / 2 ? fx : fx + Math.sign(ax - fx) * (w / 2);
      const ey = Math.abs(fx - ax) < w / 2 ? fy + Math.sign(ay - fy) * (h / 2) : fy;
      const color = s.style?.color ?? EMPTY;
      const drawLine = (alpha: number) => {
        lines.lineStyle(2, color, alpha).lineBetween(ex, ey, ax, ay);
        lines.fillStyle(color, alpha).fillCircle(ax, ay, 3);
      };
      drawLine(s.style ? 0.45 : 0.25);
      const { box, panel, glow } = drawFrame(this.scene, this.gd, s, w, h, 40, false);
      box
        .setPosition(fx, fy)
        .setDepth(depth + 3)
        .setSize(w, h)
        .setInteractive();
      box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
        sfx.play('hover');
        panel.setStrokeStyle(3, s.style ? lighten(color, 0.3) : EMPTY_HOVER);
        glow.setAlpha(s.style ? 0.8 : 0.3);
        highlight.clear();
        highlight.lineStyle(3, color, 0.9).lineBetween(ex, ey, ax, ay);
        highlight.fillStyle(color, 0.35).fillEllipse(ax, ay, s.anchor.w * 1.5, s.anchor.h * 1.5);
        this.scene.tweens.add({ targets: box, scale: 1.04, duration: 90, ease: 'Quad.easeOut' });
      });
      box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
        panel.setStrokeStyle(2, color);
        glow.setAlpha(s.style ? 0.25 : 0);
        highlight.clear();
        this.scene.tweens.add({ targets: box, scale: 1, duration: 90, ease: 'Quad.easeOut' });
      });
    });
  }

  /** Frame centres around the doll, by equipment position (hat, cloak, chokha, ring, ring, boots). */
  private framePositions(cx: number, top: number): [number, number][] {
    return [
      [cx, top + 22],
      [cx - FRAME_SIDE, top + 146],
      [cx + FRAME_SIDE, top + 146],
      [cx - FRAME_SIDE, top + 240],
      [cx + FRAME_SIDE, top + 240],
      [cx, top + 352],
    ];
  }

  /** The Svan from the front, dressed in whatever is equipped. */
  private drawSvan(g: Phaser.GameObjects.Graphics, cx: number, top: number, slots: SlotInfo[]): void {
    const worn = (kind: ItemSlotKind) => slots.find((s) => s.kind === kind && s.style)?.style ?? null;
    const hat = worn('hat');
    const cloak = worn('cloak');
    const chokha = worn('chokha');
    const boots = worn('boots');
    const X = (x: number) => cx + x;
    const Y = (y: number) => top + y;

    // Ground shadow.
    g.fillStyle(0x000000, 0.35).fillEllipse(X(0), Y(298), 120, 18);

    // Cloak behind the body: from the shoulders, flaring to the knees.
    if (cloak) {
      const c = cloak.color;
      const back = [V(X(-46), Y(118)), V(X(46), Y(118)), V(X(70), Y(252)), V(X(-70), Y(252))];
      g.fillStyle(darken(c, 0.55), 1)
        .fillPoints(back, true)
        .lineStyle(2, OUTLINE, 1)
        .strokePoints(back, true);
      g.lineStyle(2, darken(c, 0.35), 0.8);
      g.lineBetween(X(-58), Y(150), X(-64), Y(246));
      g.lineBetween(X(58), Y(150), X(64), Y(246));
    }

    // Legs (trousers), then boots or bare dark feet.
    g.fillStyle(TROUSERS, 1).fillRect(X(-26), Y(226), 22, 60).fillRect(X(4), Y(226), 22, 60);
    g.lineStyle(2, OUTLINE, 1).strokeRect(X(-26), Y(226), 22, 60).strokeRect(X(4), Y(226), 22, 60);
    if (boots) {
      const c = boots.color;
      for (const side of [-1, 1]) {
        // Each boot's toe points outward.
        const x0 = side < 0 ? -28 : 2;
        const x1 = x0 + 26;
        const toe = side < 0 ? x0 - 8 : x1 + 8;
        const boot =
          side < 0
            ? [
                V(X(x0), Y(250)),
                V(X(x1), Y(250)),
                V(X(x1), Y(296)),
                V(X(toe), Y(296)),
                V(X(toe), Y(290)),
                V(X(x0), Y(284)),
              ]
            : [
                V(X(x0), Y(250)),
                V(X(x1), Y(250)),
                V(X(x1), Y(284)),
                V(X(toe), Y(290)),
                V(X(toe), Y(296)),
                V(X(x0), Y(296)),
              ];
        g.fillStyle(darken(c, 0.3), 1)
          .fillPoints(boot, true)
          .lineStyle(2, OUTLINE, 1)
          .strokePoints(boot, true);
        g.fillStyle(lighten(c, 0.3), 0.7).fillRect(X(x0 + 1), Y(251), 24, 5);
      }
    } else {
      g.fillStyle(HAIR, 1).fillRect(X(-28), Y(284), 26, 12).fillRect(X(2), Y(284), 26, 12);
      g.lineStyle(2, OUTLINE, 1).strokeRect(X(-28), Y(284), 26, 12).strokeRect(X(2), Y(284), 26, 12);
    }

    // Torso: the shirt, and the chokha over it.
    const shirt = [V(X(-36), Y(120)), V(X(36), Y(120)), V(X(38), Y(232)), V(X(-38), Y(232))];
    g.fillStyle(SHIRT, 1).fillPoints(shirt, true).lineStyle(2, OUTLINE, 1).strokePoints(shirt, true);
    const sleeve = chokha ? darken(chokha.color, 0.3) : SHIRT;
    if (chokha) {
      const c = chokha.color;
      const coat = [
        V(X(-42), Y(118)),
        V(X(-8), Y(118)),
        V(X(0), Y(150)),
        V(X(8), Y(118)),
        V(X(42), Y(118)),
        V(X(48), Y(240)),
        V(X(-48), Y(240)),
      ];
      g.fillStyle(darken(c, 0.3), 1).fillPoints(coat, true).lineStyle(2, OUTLINE, 1).strokePoints(coat, true);
      g.fillStyle(lighten(c, 0.2), 0.5).fillTriangle(X(-42), Y(118), X(-24), Y(118), X(-46), Y(232));
      // Gazyri: brass-capped cartridge loops in two rows on the chest.
      for (let k = 0; k < 5; k++) {
        const yy = Y(130 + k * 9);
        for (const x of [-34, 18]) {
          g.fillStyle(darken(c, 0.55), 1).fillRect(X(x), yy, 16, 6);
          g.fillStyle(BRASS, 1)
            .fillRect(X(x + 3), yy + 1, 4, 4)
            .fillRect(X(x + 9), yy + 1, 4, 4);
        }
      }
      // Belt with a silver buckle.
      g.fillStyle(0x1a1410, 1).fillRect(X(-46), Y(186), 92, 8);
      g.fillStyle(0xc9ccd1, 1).fillRect(X(-6), Y(185), 12, 10);
    } else {
      g.fillStyle(0x1a1410, 1).fillRect(X(-38), Y(190), 76, 7);
    }

    // Arms and hands.
    for (const side of [-1, 1]) {
      const x = side < 0 ? -54 : 40;
      g.fillStyle(sleeve, 1).fillRect(X(x), Y(122), 14, 80);
      g.lineStyle(2, OUTLINE, 1).strokeRect(X(x), Y(122), 14, 80);
      g.fillStyle(SKIN, 1).fillCircle(X(side * 48), Y(210), 8);
      g.lineStyle(2, OUTLINE, 1).strokeCircle(X(side * 48), Y(210), 8);
    }
    // Rings on the hands (left ring slot on his left as you look, then right).
    for (const s of slots) {
      if (s.kind !== 'ring' || !s.style) continue;
      const x = X(s.anchor.x);
      g.lineStyle(3, s.style.color, 1).strokeCircle(x, Y(210), 5);
      g.fillStyle(lighten(s.style.color, 0.5), 1).fillCircle(x, Y(204), 2.5);
    }

    // Head: neck, face, beard and moustache, eyes.
    g.fillStyle(SKIN, 1).fillRect(X(-8), Y(104), 16, 16);
    g.fillStyle(SKIN, 1).fillCircle(X(0), Y(92), 21);
    g.lineStyle(2, OUTLINE, 1).strokeCircle(X(0), Y(92), 21);
    const beard = [V(X(-19), Y(96)), V(X(19), Y(96)), V(X(12), Y(118)), V(X(0), Y(124)), V(X(-12), Y(118))];
    g.fillStyle(HAIR, 1).fillPoints(beard, true);
    g.fillStyle(HAIR, 1).fillEllipse(X(-7), Y(98), 14, 5).fillEllipse(X(7), Y(98), 14, 5);
    g.fillStyle(OUTLINE, 1).fillCircle(X(-7), Y(88), 2.2).fillCircle(X(7), Y(88), 2.2);
    g.lineStyle(2, HAIR, 1).lineBetween(X(-12), Y(82), X(-3), Y(83)).lineBetween(X(3), Y(83), X(12), Y(82));

    // The Svan hat, or bare dark hair.
    if (hat) {
      const c = hat.color;
      g.fillStyle(darken(c, 0.25), 1).fillEllipse(X(0), Y(72), 54, 34);
      g.lineStyle(2, OUTLINE, 1).strokeEllipse(X(0), Y(72), 54, 34);
      g.fillStyle(darken(c, 0.55), 1).fillRect(X(-26), Y(78), 52, 7);
      g.lineStyle(2, lighten(c, 0.5), 0.9)
        .lineBetween(X(-16), Y(68), X(16), Y(68))
        .lineBetween(X(0), Y(58), X(0), Y(78));
    } else {
      g.fillStyle(HAIR, 1).slice(X(0), Y(88), 21, Math.PI, 0, false).fillPath();
    }
  }
}

export interface GearStripOptions {
  y: number;
  w: number;
  h: number;
  gap: number;
  screenW: number;
  depth: number;
  intensity: () => number;
}

/** A compact row of equipment frames (chest screen). */
export class GearStrip {
  private boxes: Phaser.GameObjects.Container[] = [];
  private readonly auras: AuraEmitter;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly gd: GameData,
    private readonly opts: GearStripOptions,
  ) {
    this.auras = new AuraEmitter(scene, opts.intensity, opts.depth + 1);
  }

  /** Draw the row (replacing what was there); returns the frames' containers. */
  draw(equipment: Readonly<Equipment>): Phaser.GameObjects.Container[] {
    for (const b of this.boxes) b.destroy();
    const { y, w, h, gap, screenW, depth } = this.opts;
    const slots = slotInfos(this.gd, equipment);
    const total = slots.length * w + (slots.length - 1) * gap;
    this.boxes = slots.map((s, i) => {
      const x = (screenW - total) / 2 + w / 2 + i * (w + gap);
      return drawFrame(this.scene, this.gd, s, w, h, 30, true).box.setPosition(x, y).setDepth(depth);
    });
    return this.boxes;
  }

  /** A new piece in frame `i` drops in and locks with a clack, a puff and sparks in `color`. */
  pop(i: number, color: number): void {
    const b = this.boxes[i];
    if (!b) return;
    const y = b.y;
    b.y = y - 30;
    b.setAlpha(0);
    this.scene.tweens.add({
      targets: b,
      y,
      alpha: 1,
      duration: 150,
      ease: 'Quad.easeIn',
      onComplete: () => {
        sfxFor(this.scene.game).play('lock');
        this.auras.puff(b.x, y, color);
        this.scene.tweens.add({ targets: b, scaleY: 0.88, scaleX: 1.04, duration: 60, yoyo: true });
      },
    });
  }
}
