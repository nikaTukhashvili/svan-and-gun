/**
 * The gun drawn on the level-up screen and the build sheet (docs/VISUAL_PLAN.md, V5b): a wooden
 * stock (the Core), a metal barrel with a recessed chamber per barrel slot, and a thinner muzzle
 * tube with a collar per muzzle slot. Modules sit in their chambers as glowing cartridges with
 * level pips, and every filled chamber gives off its element (`moduleStyle`): Ember flames,
 * Venom drips, Frost mist, Thunder arcs; hybrids both parents'; grey modules a metal gleam.
 *
 * Slot centres and sizes follow the same layout maths as the old row of boxes, so drag targets and
 * tests stay put. `draw()` rebuilds the gun; the aura emitters and their timer live as long as the
 * view, so a redraw does not blink the effects. Cosmetic only: Phaser's random, constants in code.
 */
import Phaser from 'phaser';
import { UiColors } from '../../config';
import type { GameData } from '../../data/types';
import type { ModSlot } from '../../systems/build';
import { modDef } from '../../systems/fusion';
import type { BarrelLayout } from '../../systems/modPipeline';
import { muzzleDef } from '../../systems/muzzle';
import { barrelSlotTag, levelText, muzzleColor, tierText } from '../../ui/cardText';
import { moduleStyle } from '../../ui/moduleStyle';
import { AuraEmitter, darken, lighten, type AuraSource } from '../fx/AuraEmitter';
import { TextureKeys } from '../placeholderTextures';

const FONT = 'system-ui, sans-serif';

// Palette: dark gun metal, warm walnut, brass trim.
const METAL = 0x2b2f36;
const METAL_LIGHT = 0x4a505a;
const METAL_DARK = 0x16181c;
const OUTLINE = 0x0b0c0f;
const BAND = 0x6a717d;
const RIVET = 0x8a919c;
const WOOD = 0x4a3526;
const WOOD_LIGHT = 0x6b4d36;
const WOOD_DARK = 0x2e2118;
const BRASS = 0xc8a050;
const CHAMBER = 0x0d0f12;
const PIP_OFF = 0x2a2f38;

export interface GunViewSizes {
  /** Centre line of the gun. */
  y: number;
  slotH: number;
  coreW: number;
  muzzleW: number;
  muzzleGap: number;
  /** Space between the Core, the barrel and the muzzle. */
  partGap: number;
  /** Space between barrel chambers. */
  gap: number;
  /** Widest a barrel chamber gets. */
  maxBoxW: number;
  /** Room kept free at the screen's sides (both together). */
  margin: number;
  screenW: number;
  /** Text size of the chamber labels. */
  fontSize: number;
}

export interface GunSlotView {
  kind: 'barrel' | 'muzzle';
  i: number;
  x: number;
  w: number;
  /** Hit and highlight box over the slot (no fill; its stroke shows a highlight). */
  rect: Phaser.GameObjects.Rectangle;
  /** The module's or piece's name and level (null: empty). */
  label: Phaser.GameObjects.Text | null;
  /** The cartridge or collar (null: empty), for slot-in and upgrade animations. */
  cartridge: Phaser.GameObjects.Container | null;
  color: number;
}

export interface GunDrawInput {
  gunName: string;
  barrel: readonly (ModSlot | null)[];
  muzzle: readonly ({ id: string; level: number } | null)[];
  layout: BarrelLayout;
  /** Per-slot strength (×1.25 under a crit chamber...); null hides it. */
  strength: readonly number[] | null;
  /** A slot outlined red (about to be replaced). */
  selected?: { kind: 'barrel' | 'muzzle'; i: number } | null;
}

export class GunView {
  /** Everything drawn for the gun (rebuilt by `draw`). */
  readonly layer: Phaser.GameObjects.Container;
  private readonly auras: AuraEmitter;
  private gleams: Phaser.Tweens.Tween[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly gd: GameData,
    private readonly size: GunViewSizes,
    /** 0..1 from the "Reduce effects" setting. */
    intensity: () => number,
    depth: number,
  ) {
    this.layer = scene.add.container(0, 0).setDepth(depth);
    this.auras = new AuraEmitter(scene, intensity, depth + 1);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  destroy(): void {
    for (const t of this.gleams) t.stop();
    this.gleams = [];
  }

  /** Draw the gun; returns the slots, left to right (barrel first, then muzzle). */
  draw(input: GunDrawInput): GunSlotView[] {
    for (const t of this.gleams) t.stop();
    this.gleams = [];
    this.layer.removeAll(true);
    const sources: AuraSource[] = [];

    const s = this.size;
    const n = input.barrel.length;
    const m = input.muzzle.length;
    const muzzleRowW = m * s.muzzleW + Math.max(0, m - 1) * s.muzzleGap;
    const boxW = Math.min(
      s.maxBoxW,
      Math.floor((s.screenW - s.margin - s.coreW - 2 * s.partGap - muzzleRowW - (n - 1) * s.gap) / n),
    );
    const rowW = n * boxW + (n - 1) * s.gap;
    const total = s.coreW + s.partGap + rowW + s.partGap + muzzleRowW;
    const left = (s.screenW - total) / 2;
    const y = s.y;
    const h = s.slotH;
    const barrelX0 = left + s.coreW + s.partGap;
    const barrelX1 = barrelX0 + rowW;
    const muzzleX0 = barrelX1 + s.partGap;
    const muzzleX1 = muzzleX0 + muzzleRowW;

    const g = this.scene.add.graphics();
    this.layer.add(g);
    this.drawChassis(g, left, barrelX0, barrelX1, muzzleX0, muzzleX1, y, h);
    this.layer.add([
      this.text(left + s.coreW / 2, y - 12, 'CORE', 11, '#d9c3a0', 'bold').setOrigin(0.5),
      this.text(left + s.coreW / 2, y + 10, input.gunName, 12, UiColors.text, 'bold')
        .setOrigin(0.5)
        .setWordWrapWidth(s.coreW - 10)
        .setAlign('center'),
      this.text(barrelX0, y - h / 2 - 26, 'BARREL', 12, UiColors.textDim, 'bold'),
      this.text(muzzleX0, y - h / 2 - 26, 'MUZZLE', 12, UiColors.textDim, 'bold'),
    ]);

    const slots: GunSlotView[] = [];
    input.barrel.forEach((slot, i) => {
      const cx = barrelX0 + boxW / 2 + i * (boxW + s.gap);
      slots.push(this.drawChamber(g, cx, y, boxW, h, slot, i, input, sources));
    });
    input.muzzle.forEach((piece, i) => {
      const cx = muzzleX0 + s.muzzleW / 2 + i * (s.muzzleW + s.muzzleGap);
      slots.push(this.drawCollar(cx, y, s.muzzleW, h, piece, i, input));
    });
    this.auras.setSources(sources);
    return slots;
  }

  /** A cartridge for module `id` at `tier`, centred on (0, 0), sized for a `w` × `h` chamber. */
  makeCartridge(id: string, tier: number, w: number, h: number): Phaser.GameObjects.Container {
    const style = moduleStyle(this.gd, id, tier);
    const cw = w - 16;
    const ch = Math.round(h * 0.5);
    const c = style.color;
    const glow = this.scene.add
      .image(0, 0, TextureKeys.fxDot)
      .setTint(c)
      .setDisplaySize(cw * 1.25, ch * 2.4)
      .setAlpha(0.35)
      .setBlendMode(Phaser.BlendModes.ADD);
    if (style.pulse)
      this.scene.tweens.add({
        targets: glow,
        alpha: 0.7,
        duration: 650,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    const g = this.scene.add.graphics();
    const r = ch / 2;
    g.fillStyle(OUTLINE, 1).fillRoundedRect(-cw / 2 - 2, -ch / 2 - 2, cw + 4, ch + 4, r + 2);
    g.fillStyle(darken(c, 0.55), 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, r);
    g.fillStyle(c, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch * 0.62, { tl: r, tr: r, bl: 4, br: 4 });
    // The bright core and a glassy highlight.
    g.fillStyle(lighten(c, 0.55), 0.9).fillRect(-cw / 2 + r, -1.5, cw - 2 * r, 3);
    g.fillStyle(0xffffff, 0.28).fillRoundedRect(-cw / 2 + 5, -ch / 2 + 3, cw - 10, 4, 2);
    // Brass end caps.
    g.fillStyle(BRASS, 1).fillRect(-cw / 2 + 2, -ch / 2 + 2, 5, ch - 4);
    g.fillStyle(BRASS, 1).fillRect(cw / 2 - 7, -ch / 2 + 2, 5, ch - 4);
    g.fillStyle(0x000000, 0.35).fillRect(-cw / 2 + 6, -ch / 2 + 2, 1, ch - 4);
    g.fillStyle(0x000000, 0.35).fillRect(cw / 2 - 7, -ch / 2 + 2, 1, ch - 4);
    const def = modDef(this.gd, id);
    const label = this.text(
      0,
      0,
      `${def.name}\n${tierText(this.gd, { id, tier })}`,
      this.size.fontSize,
      '#ffffff',
      'bold',
    )
      .setOrigin(0.5)
      .setAlign('center')
      .setStroke('#0b0c0f', 3)
      .setWordWrapWidth(w - 6);
    const box = this.scene.add.container(0, 0, [glow, g, label]);
    box.setData('label', label);
    if (style.aura.includes('gleam')) this.addGleam(box, cw, ch);
    return box;
  }

  /**
   * Give off one chamber's auras at once, `times` as strong as a second's worth (a burst for a
   * landing or an upgrade).
   */
  burst(slot: GunSlotView, times = 1): void {
    const src = this.auras.sourceAt(slot.x, this.size.y);
    if (src) this.auras.burst(src, times);
  }

  /** A cartridge or collar locked in: a dust puff and sparks at the slot. */
  lockPuff(slot: GunSlotView): void {
    this.auras.puff(slot.x, this.size.y, slot.color, this.size.y + this.size.slotH * 0.3);
  }

  // ---------- drawing ----------

  private drawChassis(
    g: Phaser.GameObjects.Graphics,
    left: number,
    barrelX0: number,
    barrelX1: number,
    muzzleX0: number,
    muzzleX1: number,
    y: number,
    h: number,
  ): void {
    const s = this.size;
    const tubeH = h * 0.8;
    // Stock: a walnut wedge behind the receiver, and a grip below it.
    const stock = [
      new Phaser.Math.Vector2(left + 10, y - h / 2 + 4),
      new Phaser.Math.Vector2(left + s.coreW, y - h / 2),
      new Phaser.Math.Vector2(left + s.coreW, y + h / 2),
      new Phaser.Math.Vector2(left - 6, y + h / 2 + 10),
      new Phaser.Math.Vector2(left - 12, y + h / 2 - 6),
    ];
    g.fillStyle(WOOD, 1).fillPoints(stock, true).lineStyle(2, OUTLINE, 1).strokePoints(stock, true);
    g.lineStyle(1, WOOD_LIGHT, 0.6);
    for (let k = 0; k < 4; k++) {
      const yy = y - h / 2 + 10 + k * (h / 4.5);
      g.lineBetween(left + 4, yy + 3, left + s.coreW - 6, yy);
    }
    const grip = [
      new Phaser.Math.Vector2(left + s.coreW * 0.55, y + h / 2),
      new Phaser.Math.Vector2(left + s.coreW - 4, y + h / 2),
      new Phaser.Math.Vector2(left + s.coreW * 0.72, y + h / 2 + 24),
      new Phaser.Math.Vector2(left + s.coreW * 0.42, y + h / 2 + 22),
    ];
    g.fillStyle(WOOD_DARK, 1).fillPoints(grip, true).lineStyle(2, OUTLINE, 1).strokePoints(grip, true);
    // Trigger guard.
    g.lineStyle(3, BAND, 1).beginPath();
    g.arc(left + s.coreW + 6, y + h / 2 + 2, 12, Math.PI * 0.5, Math.PI, false);
    g.strokePath();

    // Receiver: metal block joining the stock to the barrel.
    const rx0 = left + s.coreW - 6;
    g.fillStyle(METAL, 1).fillRect(rx0, y - h / 2, barrelX0 - rx0, h);
    g.fillStyle(METAL_LIGHT, 1).fillRect(rx0, y - h / 2, barrelX0 - rx0, 4);
    g.lineStyle(2, OUTLINE, 1).strokeRect(rx0, y - h / 2, barrelX0 - rx0, h);

    // Barrel tube under the chambers.
    const bx0 = barrelX0 - 8;
    const bx1 = barrelX1 + 8;
    g.fillStyle(METAL, 1).fillRect(bx0, y - tubeH / 2, bx1 - bx0, tubeH);
    g.fillStyle(METAL_LIGHT, 1).fillRect(bx0, y - tubeH / 2, bx1 - bx0, 4);
    g.fillStyle(METAL_DARK, 1).fillRect(bx0, y + tubeH / 2 - 7, bx1 - bx0, 7);
    g.lineStyle(2, OUTLINE, 1).strokeRect(bx0, y - tubeH / 2, bx1 - bx0, tubeH);
    // Bands at both ends.
    for (const bx of [bx0 - 3, bx1 - 5]) {
      g.fillStyle(BAND, 1).fillRect(bx, y - tubeH / 2 - 4, 8, tubeH + 8);
      g.lineStyle(1, OUTLINE, 1).strokeRect(bx, y - tubeH / 2 - 4, 8, tubeH + 8);
    }

    // Link from the barrel to the muzzle, then the thinner muzzle tube with a crown at its end.
    const mh = tubeH * 0.62;
    g.fillStyle(METAL_DARK, 1).fillRect(bx1 + 4, y - mh / 2, muzzleX0 - bx1, mh);
    g.lineStyle(2, OUTLINE, 1).strokeRect(bx1 + 4, y - mh / 2, muzzleX0 - bx1, mh);
    if (muzzleX1 > muzzleX0) {
      g.fillStyle(METAL, 1).fillRect(muzzleX0 - 4, y - mh / 2, muzzleX1 - muzzleX0 + 8, mh);
      g.fillStyle(METAL_LIGHT, 1).fillRect(muzzleX0 - 4, y - mh / 2, muzzleX1 - muzzleX0 + 8, 3);
      g.lineStyle(2, OUTLINE, 1).strokeRect(muzzleX0 - 4, y - mh / 2, muzzleX1 - muzzleX0 + 8, mh);
      const crown = [
        new Phaser.Math.Vector2(muzzleX1 + 4, y - mh / 2 - 6),
        new Phaser.Math.Vector2(muzzleX1 + 14, y - mh / 2 - 10),
        new Phaser.Math.Vector2(muzzleX1 + 14, y + mh / 2 + 10),
        new Phaser.Math.Vector2(muzzleX1 + 4, y + mh / 2 + 6),
      ];
      g.fillStyle(BAND, 1).fillPoints(crown, true).lineStyle(2, OUTLINE, 1).strokePoints(crown, true);
      g.fillStyle(0x000000, 1).fillRect(muzzleX1 + 12, y - 4, 3, 8); // the bore
    }
  }

  private drawChamber(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    y: number,
    w: number,
    h: number,
    slot: ModSlot | null,
    i: number,
    input: GunDrawInput,
    sources: AuraSource[],
  ): GunSlotView {
    const iw = w - 8;
    const ih = Math.round(h * 0.66);
    // The recessed window: dark inside, a shadow along the top, a lit lip along the bottom.
    g.fillStyle(CHAMBER, 1).fillRoundedRect(cx - iw / 2, y - ih / 2, iw, ih, 6);
    g.fillStyle(0x000000, 0.6).fillRect(cx - iw / 2 + 4, y - ih / 2, iw - 8, 4);
    g.fillStyle(METAL_LIGHT, 0.9).fillRect(cx - iw / 2 + 4, y + ih / 2 - 2, iw - 8, 2);
    g.lineStyle(2, OUTLINE, 1).strokeRoundedRect(cx - iw / 2, y - ih / 2, iw, ih, 6);
    // Rivets beside the window.
    g.fillStyle(RIVET, 1)
      .fillCircle(cx - w / 2 + 1, y - h * 0.32, 1.8)
      .fillCircle(cx - w / 2 + 1, y + h * 0.32, 1.8);

    let cartridge: Phaser.GameObjects.Container | null = null;
    let label: Phaser.GameObjects.Text | null = null;
    let color = 0x3a404b;
    if (slot) {
      const style = moduleStyle(this.gd, slot.id, slot.tier);
      color = style.color;
      cartridge = this.makeCartridge(slot.id, slot.tier, w, h).setPosition(cx, y);
      label = cartridge.getData('label') as Phaser.GameObjects.Text;
      this.layer.add(cartridge);
      this.drawPips(cx, y - h / 2 + 5, slot.tier, this.gd.config.slots.maxLevel, color);
      sources.push({
        x: cx,
        y,
        w: w - 16,
        h: Math.round(h * 0.5),
        color: style.color,
        aura: style.aura,
        rate: style.rate,
      });
    } else {
      // An empty chamber: a faint dashed "insert here" outline.
      const dash = this.scene.add.graphics();
      dash.lineStyle(1, 0x5b6270, 0.6);
      const dw = iw - 16;
      const dh = ih - 14;
      for (let x = -dw / 2; x < dw / 2; x += 8) {
        dash.lineBetween(cx + x, y - dh / 2, cx + Math.min(x + 4, dw / 2), y - dh / 2);
        dash.lineBetween(cx + x, y + dh / 2, cx + Math.min(x + 4, dw / 2), y + dh / 2);
      }
      this.layer.add([dash, this.text(cx, y, 'empty', this.size.fontSize, '#5b6270').setOrigin(0.5)]);
    }

    const k = input.strength?.[i] ?? 1;
    if (slot && Math.abs(k - 1) > 1e-6)
      this.layer.add(
        this.text(
          cx,
          y + h / 2 + 8,
          `×${Math.round(k * 100) / 100}`,
          12,
          k > 1 ? '#7be08a' : '#ff7a6b',
          'bold',
        )
          .setOrigin(0.5)
          .setStroke('#0b0c0f', 3),
      );
    const tag = barrelSlotTag(input.layout, i);
    if (tag)
      this.layer.add(
        this.text(cx, y - h / 2 - 10, tag, 11, UiColors.accent, 'bold')
          .setOrigin(0.5)
          .setStroke('#0b0c0f', 3),
      );
    const selected = input.selected?.kind === 'barrel' && input.selected.i === i;
    const rect = this.hitRect(cx, y, w, h, selected);
    return { kind: 'barrel', i, x: cx, w, rect, label, cartridge, color };
  }

  private drawCollar(
    cx: number,
    y: number,
    w: number,
    h: number,
    piece: { id: string; level: number } | null,
    i: number,
    input: GunDrawInput,
  ): GunSlotView {
    const color = piece ? muzzleColor(this.gd, piece.id) : 0x3a404b;
    const cw = w - 10;
    const ch = Math.round(h * 0.74);
    const g = this.scene.add.graphics();
    g.fillStyle(OUTLINE, 1).fillRoundedRect(-cw / 2 - 2, -ch / 2 - 2, cw + 4, ch + 4, 5);
    if (piece) {
      g.fillStyle(darken(color, 0.5), 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 4);
      g.fillStyle(color, 0.85).fillRoundedRect(-cw / 2, -ch / 2, cw, ch * 0.55, {
        tl: 4,
        tr: 4,
        bl: 0,
        br: 0,
      });
      // Knurled ridges.
      g.lineStyle(1, 0x000000, 0.35);
      for (let x = -cw / 2 + 6; x < cw / 2 - 3; x += 6) g.lineBetween(x, -ch / 2 + 2, x, ch / 2 - 2);
      g.fillStyle(0xffffff, 0.22).fillRect(-cw / 2 + 3, -ch / 2 + 3, cw - 6, 3);
    } else {
      g.fillStyle(0x262a31, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 4);
    }
    const label = this.text(
      0,
      0,
      piece ? `${muzzleDef(this.gd, piece.id).name}\n${levelText(this.gd, piece.level)}` : 'empty',
      Math.min(12, this.size.fontSize),
      piece ? '#ffffff' : '#5b6270',
      piece ? 'bold' : 'normal',
    )
      .setOrigin(0.5)
      .setAlign('center')
      .setWordWrapWidth(w - 8);
    if (piece) label.setStroke('#0b0c0f', 3);
    const collar = this.scene.add.container(cx, y, [g, label]);
    this.layer.add(collar);
    const selected = input.selected?.kind === 'muzzle' && input.selected.i === i;
    const rect = this.hitRect(cx, y, w, h, selected);
    return {
      kind: 'muzzle',
      i,
      x: cx,
      w,
      rect,
      label: piece ? label : null,
      cartridge: piece ? collar : null,
      color,
    };
  }

  /** Three lamps over a chamber, lit up to the module's level. */
  private drawPips(cx: number, y: number, tier: number, max: number, color: number): void {
    const g = this.scene.add.graphics();
    for (let k = 0; k < max; k++) {
      const x = cx + (k - (max - 1) / 2) * 11;
      g.fillStyle(OUTLINE, 1).fillCircle(x, y, 4.2);
      g.fillStyle(k < tier ? lighten(color, 0.35) : PIP_OFF, 1).fillCircle(x, y, 3);
    }
    this.layer.add(g);
  }

  private hitRect(
    cx: number,
    y: number,
    w: number,
    h: number,
    selected: boolean,
  ): Phaser.GameObjects.Rectangle {
    const rect = this.scene.add.rectangle(cx, y, w, h);
    rect.setStrokeStyle(4, selected ? 0xe0533d : 0xf2b632, selected ? 1 : 0);
    this.layer.add(rect);
    return rect;
  }

  /** A soft white bar sweeping across a grey cartridge now and then. */
  private addGleam(box: Phaser.GameObjects.Container, cw: number, ch: number): void {
    const bar = this.scene.add
      .rectangle(-cw / 2 + 8, 0, 8, ch - 4, 0xffffff, 0.35)
      .setAngle(12)
      .setBlendMode(Phaser.BlendModes.ADD);
    box.addAt(bar, 2);
    this.gleams.push(
      this.scene.tweens.add({
        targets: bar,
        x: cw / 2 - 8,
        duration: 520,
        delay: Phaser.Math.Between(0, 900),
        repeat: -1,
        repeatDelay: 1700,
        ease: 'Sine.easeInOut',
      }),
    );
  }

  private text(
    x: number,
    y: number,
    s: string,
    size: number,
    color: string,
    style = 'normal',
  ): Phaser.GameObjects.Text {
    return this.scene.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: style });
  }
}
