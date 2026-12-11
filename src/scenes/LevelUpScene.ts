import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKeys, UiColors } from '../config';
import type { CardPathDef, GameData, GunDef } from '../data/types';
import { needsSlot, type Card, type ModSlot, type RunBuild, type SupportLevels } from '../systems/build';
import { firstEmpty, modDef, type FusionEvent } from '../systems/fusion';
import type { Pipeline } from '../systems/modPipeline';
import { isMuzzleId, muzzleDef, type MuzzleEvent } from '../systems/muzzle';
import {
  describeCard,
  describeEvents,
  describeMuzzleEvent,
  levelText,
  modColor,
  modDescription,
  muzzleColor,
  muzzleDescription,
  muzzleEffects,
  pathContents,
} from '../ui/cardText';
import { createCardFrame, type CardFrame } from '../ui/card';
import { createMenuButton, type MenuButton } from '../ui/menuButton';
import { Ornate, styleTitle, UiFonts } from '../ui/theme';
import { dealIn, effectsIntensity, recordUiFx, shakeAllowed } from '../ui/juice';
import { getGameData } from './gameData';
import { sfxFor, type Sfx } from './audio/Sfx';
import { Particles, REDUCED_INTENSITY } from './fx/Particles';
import { TextureKeys } from './placeholderTextures';
import { GunView, type GunSlotView } from './gun/GunView';

/** What GameScene gives the level-up screen. The screen draws; the controller owns the rules. */
export interface LevelUpController {
  title(): string;
  /** How many more choices are queued after this one. */
  queuedAfter(): number;
  build(): Readonly<RunBuild>;
  /** Barrel layout and per-slot strength for the slot view. */
  pipeline(): Pipeline;
  gun(): GunDef;
  support(): Readonly<SupportLevels>;
  /** Level-up paths (Favor of the Gods, Gunsmith). */
  paths(): readonly CardPathDef[];
  /** The path picked for this choice, or null while the player still has to pick one. */
  path(): string | null;
  /** Pick a path: the hand is then drawn from it. */
  choosePath(id: string): void;
  cards(): Card[];
  rerollsLeft(): number;
  reroll(): void;
  /**
   * Apply a card. A new module or muzzle piece comes with the slot it goes in (see needsSlot);
   * upgrade and Mutation cards need none. Returns the barrel steps (empty for other cards).
   */
  pick(card: Card, slot?: number): FusionEvent[];
  /** What dropping a module card on `slot` would do (upgrade / place / replace; empty: nothing). */
  previewPlace(slot: number, modId: string): FusionEvent[];
  /** What dropping a muzzle card on muzzle slot `slot` would do (null: nothing, it is maxed). */
  previewMuzzle(slot: number, muzzleId: string): MuzzleEvent | null;
  /** True while there is another choice to make. */
  hasMore(): boolean;
  close(): void;
  /**
   * Workbench mode (Training Ground): instead of 3 cards, every module and muzzle id here can be
   * dragged onto the gun as often as wanted, and the screen stays open until closed (Esc / Done).
   */
  palette?(): readonly string[];
  /** Workbench mode: a module dragged off the gun is removed. */
  remove?(slot: number): void;
  /** Workbench mode: a muzzle piece dragged off the gun is removed. */
  removeMuzzle?(slot: number): void;
}

/** Where a slot is: in the barrel or the muzzle. */
export type SlotKind = 'barrel' | 'muzzle';
interface SlotRef {
  kind: SlotKind;
  i: number;
}

type PlaceCard = Extract<Card, { type: 'module' | 'muzzle' }>;

const FONT = UiFonts.display;
const CARD_W = 340;
const CARD_H = 290;
const CARD_Y = 270;
const BARREL_Y = 585;
const SLOT_H = 76;
const CORE_W = 92;
const MUZZLE_W = 84;
const MUZZLE_GAP = 6;
/** Space between the core, the barrel and the muzzle. */
const PART_GAP = 22;
/** Pointer travel (px) before a press becomes a drag. */
const DRAG_START = 8;
/** Workbench palette chips. */
const CHIP_W = 150;
const CHIP_H = 46;
/** How long an upgrade or mutation flash stays. */
const STEP_MS = 320;
/** A picked card flying down into its slot. */
const FLY_MS = 240;
/** Mutation animation: parents charge, then fly together, then the fuse lands, then it ends. */
const MUTATE_CHARGE_MS = 350;
const MUTATE_FLY_MS = 350;
const MUTATE_HOLD_MS = 550;
const css = (c: number) => '#' + c.toString(16).padStart(6, '0');
const same = (a: SlotRef | null, b: SlotRef | null) => !!a && !!b && a.kind === b.kind && a.i === b.i;

interface DragBase {
  x0: number;
  y0: number;
  moved: boolean;
  ghost: Phaser.GameObjects.Container | null;
}
/** A card, or (workbench only) a fitted module or piece being dragged off the gun. */
type Drag =
  | (DragBase & { kind: 'card'; card: Card })
  | (DragBase & { kind: 'module'; from: number })
  | (DragBase & { kind: 'piece'; from: number });

type SlotView = GunSlotView;

/**
 * Level-up workbench (Colossatron-style): game paused. First pick a PATH (Favor of the Gods or
 * Gunsmith), then 1 of 3 cards from it (reroll stays in the path). Below: the gun, core → barrel
 * → muzzle.
 * The barrel and the muzzle are sets (where something sits changes nothing):
 * - A click or a number only SELECTS a path or card; Confirm (Enter, or the same number again)
 *   takes it, so a stray click from the fight never picks. Dragging onto the gun takes it at once.
 * - An UPGRADE card (something the player owns) or a MUTATION applies when confirmed.
 * - A NEW module or muzzle piece clicked goes into the first empty slot of its row. With the row
 *   full, the player picks the slot to replace (click or number; asks for confirmation).
 * - Any of them can also be DRAGGED onto its row; the slot under the pointer shows what happens.
 * - Workbench mode (Training Ground, `controller.palette`): a palette of every module and muzzle
 *   piece instead of cards, no limit, drag something off the gun to remove it, Esc / Done closes.
 */
export class LevelUpScene extends Phaser.Scene {
  private ctl!: LevelUpController;
  private gd!: GameData;
  private root!: Phaser.GameObjects.Container;
  private placing: PlaceCard | null = null;
  private confirmReplace: SlotRef | null = null;
  private drag: Drag | null = null;
  private slots: SlotView[] = [];
  private hoverSlot: SlotRef | null = null;
  private animating = false;
  private tip: Phaser.GameObjects.Text | null = null;
  private sfx!: Sfx;
  /** Above `root`: things that outlive a redraw (a card in flight, rings, the mutation banner). */
  private fx!: Phaser.GameObjects.Container;
  private particles!: Particles;
  /** The cards (or paths) on screen, in order, for the pick animation. */
  private views: CardFrame[] = [];
  private viewCards: Card[] = [];
  /** What was dealt in last: a redraw of the same hand does not deal it again. */
  private dealtKey: string | null = null;
  /** The next pick came from a click or a key (the card flies to its slot), not a drop. */
  private flight = false;
  /** Finishes the running mutation animation at once (a key or click skips it). */
  private skipAnim: (() => void) | null = null;
  /** The drawn gun (outside `root`, so its auras run on through redraws). */
  private gun!: GunView;
  /** What the next slot flash lands: a new module (or a replace of `old`), or an upgrade. */
  private landing: { kind: FusionEvent['kind']; old: ModSlot | null } | null = null;
  /** The hand was picked from and left: redraws until the next choice leave it out. */
  private handGone = false;
  /**
   * The path or card picked out of the hand (index into `views`), waiting for Confirm, and the deal
   * it belongs to. A click or a number only selects, so a stray click from the fight never picks.
   */
  private selected = -1;
  private selectedDeal: string | null = null;
  private confirmBtn: MenuButton | null = null;

  constructor() {
    super(SceneKeys.LevelUp);
  }

  init(data: { controller: LevelUpController }): void {
    this.ctl = data.controller;
    this.placing = null;
    this.confirmReplace = null;
    this.drag = null;
    this.slots = [];
    this.hoverSlot = null;
    this.animating = false;
    this.views = [];
    this.viewCards = [];
    this.dealtKey = null;
    this.flight = false;
    this.skipAnim = null;
    this.handGone = false;
    this.landing = null;
    this.selected = -1;
    this.selectedDeal = null;
    this.confirmBtn = null;
  }

  create(): void {
    this.gd = getGameData(this);
    this.sfx = sfxFor(this.game);
    // The run hides the OS cursor behind its crosshair; cards need a visible pointer.
    this.input.setDefaultCursor('default');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.setDefaultCursor('none'));
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0a0608, 0.8);
    this.tweens.add({ targets: dim, alpha: { from: 0, to: 1 }, duration: 150 });
    this.root = this.add.container(0, 0);
    this.fx = this.add.container(0, 0).setDepth(20);
    this.particles = new Particles(this, effectsIntensity(this, REDUCED_INTENSITY), 30);
    this.gun = new GunView(
      this,
      this.gd,
      {
        y: BARREL_Y,
        slotH: SLOT_H,
        coreW: CORE_W,
        muzzleW: MUZZLE_W,
        muzzleGap: MUZZLE_GAP,
        partGap: PART_GAP,
        gap: 8,
        maxBoxW: 124,
        margin: 60,
        screenW: GAME_WIDTH,
        fontSize: 12,
      },
      effectsIntensity(this, REDUCED_INTENSITY),
      5,
    );
    this.render();
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (this.animating) this.skipAnim?.();
    });

    this.input.on(Phaser.Input.Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => this.onPointerMove(p));
    this.input.on(Phaser.Input.Events.POINTER_UP, (p: Phaser.Input.Pointer) => this.onPointerUp(p));
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, (p: Phaser.Input.Pointer) => this.onPointerUp(p));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
  }

  /** Slot centres in game coordinates (e2e tests drag onto them). */
  slotCenters(): { y: number; barrel: number[]; muzzle: number[]; busy: boolean } {
    const xs = (kind: SlotKind) => this.slots.filter((s) => s.kind === kind).map((s) => s.x);
    return { y: BARREL_Y, barrel: xs('barrel'), muzzle: xs('muzzle'), busy: this.animating };
  }

  // ---------- drawing ----------

  /**
   * Redraw everything. `barrel` overrides the build's barrel (merge animation steps); `flash`
   * flashes one slot (a merge or a muzzle upgrade).
   */
  private render(barrel?: readonly (ModSlot | null)[], flash: SlotRef | null = null): void {
    this.root.removeAll(true);
    this.views = [];
    this.viewCards = [];
    this.confirmBtn = null;
    const cx = GAME_WIDTH / 2;

    if (this.placing) {
      const t = describeCard(this.gd, this.placing, this.ctl.build());
      const where = this.placing.type === 'muzzle' ? 'a muzzle slot' : 'a barrel slot';
      const how = 'An empty slot takes it; on another one it replaces it.';
      this.root.add(this.text(cx, 70, `Place ${t.name}`, 36, css(t.color), 'bold').setOrigin(0.5));
      this.root.add(
        this.text(cx, 190, t.body, 18, Ornate.cream).setOrigin(0.5).setWordWrapWidth(900).setAlign('center'),
      );
      this.root.add(
        this.text(cx, 300, `Click ${where} (or press its number). ${how}`, 16, Ornate.creamDim).setOrigin(
          0.5,
        ),
      );
      this.root.add(
        createMenuButton(this, cx, 370, 'Back', () => this.cancelPlacing(), {
          width: 220,
          height: 46,
          fontSize: 18,
          hint: 'Esc',
        }).root,
      );
    } else if (this.ctl.palette) {
      this.drawPalette(this.ctl.palette());
    } else if (this.handGone) {
      // A pick is landing: the next choice (if any) deals in when it is done.
    } else if (this.ctl.path() === null) {
      this.drawPaths();
    } else {
      const more = this.ctl.queuedAfter();
      this.root.add(styleTitle(this.text(cx, 60, this.ctl.title(), 38, Ornate.cream, 'bold').setOrigin(0.5)));
      if (more > 0)
        this.root.add(this.text(cx, 98, `${more} more after this`, 16, Ornate.creamDim).setOrigin(0.5));
      const cards = this.ctl.cards();
      cards.forEach((card, i) =>
        this.drawCard(card, cx + (i - (cards.length - 1) / 2) * (CARD_W + 30), CARD_Y, i),
      );
      const left = this.ctl.rerollsLeft();
      this.dealOnce(`hand|${more}|${left}|${JSON.stringify(cards)}`);
      const reroll = createMenuButton(this, cx - 170, 450, `Reroll (${left})`, () => this.doReroll(), {
        width: 240,
        height: 48,
        fontSize: 20,
        hint: 'R',
      });
      reroll.setEnabled(left > 0);
      this.root.add(reroll.root);
      this.addConfirm(cx + 170, 450);
    }
    this.restoreSelection();
    this.drawGun(barrel ?? this.ctl.build().barrel, flash);
  }

  /** The Confirm button under the hand: takes the selected path or card. */
  private addConfirm(x: number, y: number): void {
    this.confirmBtn = createMenuButton(this, x, y, 'Confirm', () => this.confirmSelected(), {
      width: 240,
      height: 48,
      fontSize: 20,
      hint: 'Enter',
    });
    this.root.add(this.confirmBtn.root);
  }

  /** Keep the selection through a redraw of the same deal; a new deal starts with none. */
  private restoreSelection(): void {
    if (this.selectedDeal !== this.dealtKey || this.selected >= this.views.length) this.selected = -1;
    this.views.forEach((v, i) => v.setSelected(i === this.selected));
    this.confirmBtn?.setEnabled(this.selected >= 0);
  }

  /** Select path or card `i` of the hand (a click or its number). Its number again confirms. */
  private select(i: number): void {
    if (this.animating || i < 0 || i >= this.views.length) return;
    if (i === this.selected) return;
    this.sfx.play('hover');
    this.selected = i;
    this.selectedDeal = this.dealtKey;
    this.views.forEach((v, j) => v.setSelected(j === i));
    this.confirmBtn?.setEnabled(true);
  }

  /** Take the selected path or card. */
  private confirmSelected(): void {
    if (this.animating || this.selected < 0) return;
    const i = this.selected;
    this.selected = -1;
    this.selectedDeal = null;
    if (this.ctl.path() === null) {
      const path = this.ctl.paths()[i];
      if (path) this.pickPath(path.id);
      return;
    }
    const card = this.viewCards[i];
    if (!card) return;
    this.flight = true;
    this.choose(card);
  }

  /** Step 1: pick a path. Each panel lists what its cards can be. */
  private drawPaths(): void {
    const cx = GAME_WIDTH / 2;
    const more = this.ctl.queuedAfter();
    this.root.add(styleTitle(this.text(cx, 60, this.ctl.title(), 38, Ornate.cream, 'bold').setOrigin(0.5)));
    this.root.add(
      this.text(
        cx,
        98,
        more > 0 ? `Choose a path  ·  ${more} more after this` : 'Choose a path',
        16,
        Ornate.creamDim,
      ).setOrigin(0.5),
    );
    const paths = this.ctl.paths();
    const w = 470;
    const h = 300;
    paths.forEach((path, i) => {
      const x = cx + (i - (paths.length - 1) / 2) * (w + 40);
      const color = parseInt(path.color.slice(1), 16);
      const frame = createCardFrame(this, x, CARD_Y + 5, w, h, color);
      frame.root.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.select(i));
      const top = -h / 2;
      frame.face.add([
        this.text(0, top + 22, `[${i + 1}]  PATH`, 13, path.color, 'bold').setOrigin(0.5),
        this.text(0, top + 60, path.name, 30, path.color, 'bold').setOrigin(0.5),
        this.text(0, top + 100, path.description, 15, Ornate.cream)
          .setOrigin(0.5, 0)
          .setWordWrapWidth(w - 50)
          .setAlign('center'),
        this.text(
          -w / 2 + 30,
          top + 150,
          pathContents(this.gd, path)
            .map((l) => `•  ${l}`)
            .join('\n'),
          14,
          Ornate.creamDim,
        )
          .setWordWrapWidth(w - 60)
          .setLineSpacing(6),
      ]);
      this.root.add(frame.root);
      this.views.push(frame);
    });
    this.dealOnce(`paths|${more}`);
    this.addConfirm(cx, CARD_Y + 5 + h / 2 + 42);
  }

  /** Deal the cards (or paths) on screen in, unless this exact hand was dealt already. */
  private dealOnce(key: string): void {
    if (key === this.dealtKey) return;
    this.dealtKey = key;
    this.sfx.play('deal');
    dealIn(
      this,
      this.views.map((v) => v.root),
      { stagger: 70 },
    );
  }

  private pickPath(id: string): void {
    if (this.animating || this.ctl.path() !== null) return;
    this.sfx.play('select');
    const i = this.ctl.paths().findIndex((p) => p.id === id);
    const color = parseInt((this.ctl.paths()[i]?.color ?? '#ffffff').slice(1), 16);
    this.releaseViews(i, null, color);
    this.ctl.choosePath(id);
    this.render();
  }

  /** Workbench: every module and muzzle piece as a draggable chip, grouped, plus Done. */
  private drawPalette(ids: readonly string[]): void {
    const cx = GAME_WIDTH / 2;
    this.root.add(styleTitle(this.text(cx, 40, 'Workbench', 32, Ornate.cream, 'bold').setOrigin(0.5)));
    this.root.add(
      this.text(
        cx,
        76,
        'Drag modules onto the barrel and pieces onto the muzzle (as many as you like)  ·  drag one off the gun to remove it',
        15,
        Ornate.creamDim,
      ).setOrigin(0.5),
    );
    const group = (id: string) => (isMuzzleId(this.gd, id) ? 'muzzle' : modDef(this.gd, id).family);
    let y = 110;
    for (const g of ['element', 'hybrid', 'grey', 'muzzle'] as const) {
      const row = ids.filter((id) => group(id) === g);
      if (row.length === 0) continue;
      const gap = 10;
      const w = row.length * CHIP_W + (row.length - 1) * gap;
      row.forEach((id, i) => this.drawChip(id, cx - w / 2 + CHIP_W / 2 + i * (CHIP_W + gap), y + CHIP_H / 2));
      y += CHIP_H + 12;
    }
    this.root.add(
      createMenuButton(this, cx, 425, 'Done', () => this.closeScreen(), {
        width: 220,
        height: 46,
        fontSize: 18,
        hint: 'Esc',
      }).root,
    );
  }

  private drawChip(id: string, x: number, y: number): void {
    const muzzle = isMuzzleId(this.gd, id);
    const color = muzzle ? muzzleColor(this.gd, id) : modColor(this.gd, id);
    const name = muzzle ? muzzleDef(this.gd, id).name : modDef(this.gd, id).name;
    const chip = this.add.rectangle(x, y, CHIP_W, CHIP_H, color, 0.3).setStrokeStyle(2, color);
    chip.setInteractive({ useHandCursor: true });
    chip.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
      if (!this.drag)
        this.showTip(
          muzzle ? muzzleDescription(this.gd, id) : modDescription(this.gd, id, 1),
          Ornate.creamDim,
        );
    });
    chip.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      if (this.animating) return;
      const card: Card = muzzle
        ? { type: 'muzzle', muzzleId: id, owned: false }
        : { type: 'module', modId: id, family: modDef(this.gd, id).family, upgrades: false };
      this.drag = { kind: 'card', card, x0: p.x, y0: p.y, moved: false, ghost: null };
    });
    this.root.add([chip, this.text(x, y, name, 14, Ornate.cream, 'bold').setOrigin(0.5)]);
  }

  private drawCard(card: Card, x: number, y: number, index: number): void {
    const t = describeCard(this.gd, card, this.ctl.build());
    const frame = createCardFrame(this, x, y, CARD_W, CARD_H, t.color);
    frame.root.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      if (this.animating) return;
      this.drag = { kind: 'card', card, x0: p.x, y0: p.y, moved: false, ghost: null };
    });
    const top = -CARD_H / 2;
    const hint = needsSlot(card)
      ? `click to select, or drag onto the ${card.type === 'muzzle' ? 'muzzle' : 'barrel'}`
      : 'click to select, then Confirm';
    frame.face.add([
      this.text(0, top + 22, `[${index + 1}]  ${t.label}`, 13, css(t.color), 'bold').setOrigin(0.5),
      this.text(0, top + 60, t.name, 26, Ornate.cream, 'bold').setOrigin(0.5),
      this.text(0, top + 98, t.body, 15, Ornate.cream)
        .setOrigin(0.5, 0)
        .setWordWrapWidth(CARD_W - 36)
        .setAlign('center'),
      this.text(0, CARD_H / 2 - 18, hint, 12, Ornate.creamDim).setOrigin(0.5),
    ]);
    this.root.add(frame.root);
    this.views.push(frame);
    this.viewCards.push(card);
  }

  /**
   * The cards (or paths) leave: the picked one flies to `to` (its slot) or pops away with a burst,
   * the others drop and fade. They move to the fx layer, so the redraw that follows keeps them.
   * Returns how long until the picked card lands (0 when it does not fly).
   */
  private releaseViews(picked: number, to: { x: number; y: number } | null, color: number): number {
    this.views.forEach((f, i) => {
      const r = f.root;
      this.root.remove(r);
      this.fx.add(r);
      r.disableInteractive();
      this.tweens.killTweensOf(r);
      r.setAlpha(1);
      const destroy = () => r.destroy();
      if (i === picked) {
        this.particles.burst('spark', r.x, r.y, 26, color);
        if (to)
          this.tweens.add({
            targets: r,
            x: to.x,
            y: to.y,
            scale: 0.22,
            alpha: 0.4,
            duration: FLY_MS,
            ease: 'Cubic.easeIn',
            onComplete: destroy,
          });
        else
          this.tweens.add({
            targets: r,
            scale: 1.12,
            alpha: 0,
            duration: FLY_MS,
            ease: 'Quad.easeOut',
            onComplete: destroy,
          });
      } else this.tweens.add({ targets: r, y: r.y + 50, alpha: 0, duration: 180, onComplete: destroy });
    });
    this.views = [];
    this.viewCards = [];
    return to ? FLY_MS : 0;
  }

  /** Where `card` sits in the hand on screen (-1: not there). */
  private viewIndex(card: Card): number {
    const key = JSON.stringify(card);
    return this.viewCards.findIndex((c) => c === card || JSON.stringify(c) === key);
  }

  private slotPos(kind: SlotKind, i: number): { x: number; y: number } | null {
    const s = this.slots.find((v) => v.kind === kind && v.i === i);
    return s ? { x: s.x, y: BARREL_Y } : null;
  }

  /**
   * The gun (`GunView`): the stock with the Core, the barrel's chambers with their cartridges and
   * auras, and the muzzle's collars. Its slot boxes take the clicks and drops; `flash` lands
   * something in one slot (see `land`).
   */
  private drawGun(barrel: readonly (ModSlot | null)[], flash: SlotRef | null): void {
    const build = this.ctl.build();
    const pipeline = this.ctl.pipeline();
    this.slots = this.gun.draw({
      gunName: this.ctl.gun().name,
      barrel,
      muzzle: build.muzzle,
      layout: pipeline.layout,
      strength: barrel === build.barrel ? pipeline.strength : null,
      selected: this.confirmReplace,
    });
    for (const v of this.slots) {
      this.makeSlotInteractive(v.rect, { kind: v.kind, i: v.i }, v.cartridge !== null);
      if (same(flash, v)) this.land(v);
    }

    const support = this.ctl.support();
    const perks = this.gd.supportPerks.filter((p) => (support[p.id] ?? 0) > 0);
    if (perks.length > 0)
      this.root.add(
        this.text(
          GAME_WIDTH / 2,
          GAME_HEIGHT - 22,
          'Magazine: ' + perks.map((p) => `${p.name} ${levelText(this.gd, support[p.id]!)}`).join('  ·  '),
          14,
          Ornate.creamDim,
        ).setOrigin(0.5),
      );
    this.tip = this.text(GAME_WIDTH / 2, BARREL_Y + SLOT_H / 2 + 30, '', 16, Ornate.creamDim, 'bold')
      .setOrigin(0.5)
      .setStroke('#0b0c0f', 3);
    this.root.add(this.tip);
  }

  private makeSlotInteractive(rect: Phaser.GameObjects.Rectangle, ref: SlotRef, filled: boolean): void {
    rect.setInteractive({ useHandCursor: true });
    rect.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
      if (!this.drag) this.showSlotInfo(ref);
    });
    rect.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
      if (!this.drag && this.confirmReplace === null) this.showTip('', Ornate.creamDim);
    });
    rect.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      if (this.animating) return;
      // Only the workbench drags fitted things (off the gun, to remove them): position changes nothing.
      if (filled && !this.placing && this.ctl.palette) {
        const base = { from: ref.i, x0: p.x, y0: p.y, moved: false, ghost: null };
        this.drag = ref.kind === 'barrel' ? { kind: 'module', ...base } : { kind: 'piece', ...base };
      } else this.clickSlot(ref); // placement mode, or an empty slot
    });
  }

  /**
   * Something landed in slot `v` (what, from `this.landing`): a new cartridge drops into its
   * chamber and locks with a clack and a puff (an old one is ejected first); an upgrade spins the
   * cartridge, lights a pip and flares the element's aura. Either way the slot flashes.
   */
  private land(v: SlotView): void {
    const kind = this.landing?.kind ?? 'upgrade';
    const old = this.landing?.old ?? null;
    this.landing = null;
    this.flash(v.x, BARREL_Y, v.w, v.label, v.color);
    const c = v.cartridge;
    if (!c) return;
    if (kind === 'upgrade') {
      this.tweens.add({ targets: c, scaleX: 0, duration: 90, yoyo: true, ease: 'Quad.easeIn' });
      this.gun.burst(v, 3);
      return;
    }
    if (old && v.kind === 'barrel') {
      // The replaced module pops out of the top of the chamber.
      const ghost = this.gun.makeCartridge(old.id, old.tier, v.w, SLOT_H).setPosition(v.x, BARREL_Y);
      this.fx.add(ghost);
      this.tweens.add({
        targets: ghost,
        y: BARREL_Y - 70,
        angle: 25,
        alpha: 0,
        duration: 300,
        ease: 'Quad.easeOut',
        onComplete: () => ghost.destroy(),
      });
    }
    const y = c.y;
    c.y = y - 46;
    c.setAlpha(0);
    this.tweens.add({
      targets: c,
      y,
      alpha: 1,
      duration: 170,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.sfx.play('lock');
        this.gun.lockPuff(v);
        this.gun.burst(v, 2);
        this.tweens.add({
          targets: c,
          scaleY: 0.82,
          scaleX: 1.06,
          duration: 60,
          yoyo: true,
          ease: 'Quad.easeOut',
        });
      },
    });
  }

  /** A flash in the slot's colour, a ring that spreads out, sparks, and the label pops. */
  private flash(x: number, y: number, w: number, label: Phaser.GameObjects.Text | null, color: number): void {
    const glow = this.add.rectangle(x, y, w, SLOT_H, color, 0.9).setBlendMode(Phaser.BlendModes.ADD);
    const white = this.add.rectangle(x, y, w, SLOT_H, 0xffffff, 0.6);
    this.fx.add([glow, white]);
    this.tweens.add({
      targets: white,
      alpha: 0,
      duration: STEP_MS / 2,
      ease: 'Quad.easeOut',
      onComplete: () => white.destroy(),
    });
    this.tweens.add({
      targets: glow,
      alpha: 0,
      duration: STEP_MS,
      ease: 'Quad.easeOut',
      onComplete: () => glow.destroy(),
    });
    const ring = this.add.rectangle(x, y, w, SLOT_H).setStrokeStyle(3, color);
    this.fx.add(ring);
    this.tweens.add({
      targets: ring,
      scaleX: 1.3,
      scaleY: 1.7,
      alpha: 0,
      duration: STEP_MS + 100,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
    this.particles.burst('spark', x, y, 18, color);
    this.particles.burst('ember', x, y - SLOT_H / 3, 8, color);
    if (label) {
      label.setScale(1.5);
      this.tweens.add({ targets: label, scale: 1, duration: STEP_MS, ease: 'Back.easeOut' });
    }
  }

  private showTip(s: string, color: string): void {
    this.tip?.setText(s).setColor(color);
  }

  private showSlotInfo(ref: SlotRef): void {
    const build = this.ctl.build();
    if (this.placing) {
      if (this.placing.type === 'muzzle' && ref.kind === 'muzzle')
        this.showMuzzlePreview(this.ctl.previewMuzzle(ref.i, this.placing.muzzleId), ref.i);
      else if (this.placing.type === 'module' && ref.kind === 'barrel')
        this.showPreview(this.ctl.previewPlace(ref.i, this.placing.modId), ref.i);
      else this.showWrongRow(this.placing.type);
      return;
    }
    if (ref.kind === 'barrel') {
      const slot = build.barrel[ref.i] ?? null;
      this.showTip(slot ? modDescription(this.gd, slot.id, slot.tier) : '', Ornate.creamDim);
      return;
    }
    const piece = build.muzzle[ref.i] ?? null;
    const total = muzzleEffects(this.ctl.pipeline().muzzle);
    const sum = [...total.up, ...total.down].join(', ');
    const own = piece ? muzzleDescription(this.gd, piece.id, piece.level) : 'Empty muzzle slot';
    this.showTip(sum ? `${own}      Muzzle total: ${sum}` : own, Ornate.creamDim);
  }

  private showWrongRow(type: Card['type']): void {
    this.showTip(
      type === 'muzzle' ? 'Muzzle pieces go in the muzzle slots' : 'This card goes on the barrel',
      UiColors.danger,
    );
  }

  private showPreview(events: FusionEvent[], slot: number): void {
    if (events.length === 0) {
      this.showTip('Already at the max level', UiColors.danger);
      return;
    }
    const replace = events.some((e) => e.kind === 'replace');
    const fuse = events.some((e) => e.kind === 'upgrade' || e.kind === 'mutate');
    let text = describeEvents(this.gd, events);
    if (replace)
      text += same(this.confirmReplace, { kind: 'barrel', i: slot })
        ? '   (click again to replace)'
        : '   (replaces it)';
    this.showTip(text, replace ? UiColors.danger : fuse ? Ornate.goldCss : Ornate.cream);
  }

  private showMuzzlePreview(ev: MuzzleEvent | null, slot: number): void {
    if (!ev) {
      this.showTip('Already at the max level', UiColors.danger);
      return;
    }
    let text = describeMuzzleEvent(this.gd, ev);
    if (ev.kind === 'replace')
      text += same(this.confirmReplace, { kind: 'muzzle', i: slot }) ? '   (click again to replace)' : '';
    this.showTip(
      text,
      ev.kind === 'replace' ? UiColors.danger : ev.kind === 'upgrade' ? Ornate.goldCss : Ornate.cream,
    );
  }

  // ---------- input ----------

  private slotAt(x: number, y: number): SlotRef | null {
    if (Math.abs(y - BARREL_Y) > SLOT_H / 2 + 10) return null;
    for (const s of this.slots) if (Math.abs(x - s.x) <= s.w / 2 + 4) return { kind: s.kind, i: s.i };
    return null;
  }

  /** What is being dragged, for the ghost: name and colour. Null = not draggable (other cards). */
  private dragLook(d: Drag): { name: string; color: number } | null {
    const build = this.ctl.build();
    if (d.kind === 'card') {
      if (d.card.type === 'module')
        return { name: modDef(this.gd, d.card.modId).name, color: modColor(this.gd, d.card.modId) };
      if (d.card.type === 'mutation')
        return { name: modDef(this.gd, d.card.hybrid).name, color: modColor(this.gd, d.card.hybrid) };
      if (d.card.type === 'muzzle')
        return {
          name: muzzleDef(this.gd, d.card.muzzleId).name,
          color: muzzleColor(this.gd, d.card.muzzleId),
        };
      return null;
    }
    if (d.kind === 'module') {
      const s = build.barrel[d.from];
      return s ? { name: modDef(this.gd, s.id).name, color: modColor(this.gd, s.id) } : null;
    }
    const s = build.muzzle[d.from];
    return s ? { name: muzzleDef(this.gd, s.id).name, color: muzzleColor(this.gd, s.id) } : null;
  }

  private onPointerMove(p: Phaser.Input.Pointer): void {
    const d = this.drag;
    if (!d) return;
    if (!d.moved) {
      if (Math.hypot(p.x - d.x0, p.y - d.y0) < DRAG_START) return;
      const look = this.dragLook(d);
      if (!look) return; // only module / muzzle cards and fitted pieces can be dragged
      d.moved = true;
      d.ghost = this.makeGhost(look.name, look.color);
      this.sfx.play('grab');
    }
    d.ghost?.setPosition(p.x, p.y - 56); // above the pointer, so the slot under it stays readable
    const over = this.slotAt(p.x, p.y);
    if (same(over, this.hoverSlot) || (!over && !this.hoverSlot)) return;
    if (this.hoverSlot) this.highlight(this.hoverSlot, false);
    this.hoverSlot = over;
    if (!over) {
      this.showTip('', Ornate.creamDim);
      return;
    }
    this.highlight(over, true);
    if (
      d.kind === 'card' &&
      (d.card.type === 'module' || d.card.type === 'muzzle' || d.card.type === 'mutation')
    ) {
      const card = d.card;
      if (card.type === 'module' && over.kind === 'barrel')
        this.showPreview(this.ctl.previewPlace(over.i, card.modId), over.i);
      else if (card.type === 'mutation' && over.kind === 'barrel')
        this.showTip(describeCard(this.gd, card).body.split('\n')[0]!, Ornate.goldCss);
      else if (card.type === 'muzzle' && over.kind === 'muzzle')
        this.showMuzzlePreview(this.ctl.previewMuzzle(over.i, card.muzzleId), over.i);
      else this.showWrongRow(card.type);
    }
  }

  private onPointerUp(p: Phaser.Input.Pointer): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    d.ghost?.destroy();
    if (this.hoverSlot) this.highlight(this.hoverSlot, false);
    this.hoverSlot = null;
    if (this.animating) return;

    if (!d.moved) {
      // A plain click.
      if (d.kind === 'card') {
        const i = this.viewIndex(d.card);
        // The workbench palette has no hand to select from; there a click still places.
        if (i >= 0 && !this.ctl.palette) this.select(i);
        else {
          this.flight = true;
          this.choose(d.card);
        }
      } else this.showSlotInfo({ kind: d.kind === 'module' ? 'barrel' : 'muzzle', i: d.from });
      return;
    }
    const over = this.slotAt(p.x, p.y);
    if (!over) {
      // Workbench: something dragged off the gun (up, away from it) is removed.
      if (p.y < BARREL_Y - SLOT_H) {
        if (d.kind === 'module' && this.ctl.remove) {
          this.sfx.play('replace');
          this.ctl.remove(d.from);
          this.render();
          return;
        }
        if (d.kind === 'piece' && this.ctl.removeMuzzle) {
          this.sfx.play('replace');
          this.ctl.removeMuzzle(d.from);
          this.render();
          return;
        }
      }
      this.showTip('', Ornate.creamDim);
      return;
    }
    if (d.kind !== 'card') return;
    this.flight = false; // dropped on its slot: no flight
    if (d.card.type === 'module' || d.card.type === 'muzzle') this.dropCard(d.card, over);
    else if (d.card.type === 'mutation') {
      if (over.kind === 'barrel') this.applyNow(d.card);
      else this.showWrongRow('mutation');
    }
  }

  private onKey(e: KeyboardEvent): void {
    if (this.animating) {
      this.skipAnim?.();
      return;
    }
    if (this.placing) {
      // Number keys pick a slot of the card's row (1 = leftmost); a replace needs the key twice.
      const i = Number(e.key) - 1;
      const muzzle = this.placing.type === 'muzzle';
      const ok = i >= 0 && i < (muzzle ? this.ctl.build().muzzle : this.ctl.build().barrel).length;
      if (e.key === 'Escape') this.cancelPlacing();
      else if (ok) this.clickSlot({ kind: muzzle ? 'muzzle' : 'barrel', i });
      return;
    }
    if (this.ctl.palette) {
      if (e.key === 'Escape') this.closeScreen();
      return;
    }
    // A number selects that path or card (the same number again confirms); Enter or Space confirms.
    const n = Number(e.key);
    if (e.key === 'Enter' || e.key === ' ') {
      if (this.selected >= 0) this.confirmBtn?.activate();
      return;
    }
    if (n >= 1 && n <= this.views.length) {
      if (this.selected === n - 1) this.confirmBtn?.activate();
      else this.select(n - 1);
      return;
    }
    if (this.ctl.path() !== null && (e.key === 'r' || e.key === 'R')) this.doReroll();
  }

  private makeGhost(name: string, color: number): Phaser.GameObjects.Container {
    const g = this.add.container(0, 0, [
      this.add.rectangle(0, 0, 118, 58, color, 0.85).setStrokeStyle(2, 0xffffff),
      this.text(0, 0, name, 13, '#ffffff', 'bold').setOrigin(0.5),
    ]);
    return g.setDepth(10).setAlpha(0.9);
  }

  private highlight(ref: SlotRef, on: boolean): void {
    const s = this.slots.find((v) => same(v, ref));
    if (!s) return;
    // Off: back to nothing, or to red on the slot waiting for a replace confirmation.
    const red = same(this.confirmReplace, ref);
    s.rect.setStrokeStyle(4, on ? 0xf2b632 : 0xe0533d, on || red ? 1 : 0);
  }

  // ---------- actions ----------

  /** A module or muzzle card dropped (or clicked into place) on a slot. A replace asks for a second go. */
  private dropCard(card: PlaceCard, ref: SlotRef): void {
    if ((card.type === 'muzzle') !== (ref.kind === 'muzzle')) {
      this.sfx.play('error');
      this.showWrongRow(card.type);
      return;
    }
    if (card.type === 'muzzle') {
      const ev = this.ctl.previewMuzzle(ref.i, card.muzzleId);
      if (!ev) {
        this.sfx.play('error');
        this.showMuzzlePreview(ev, ref.i);
        return;
      }
      if (ev.kind === 'replace' && !same(this.confirmReplace, ref)) {
        this.askConfirm(card, ref);
        this.showMuzzlePreview(ev, ref.i);
        return;
      }
      this.placing = null;
      this.confirmReplace = null;
      const sound = ev.kind === 'upgrade' ? 'upgrade' : ev.kind === 'replace' ? 'replace' : 'place';
      const at = ev.kind === 'upgrade' ? ev.at : ref.i;
      const color = muzzleColor(this.gd, card.muzzleId);
      const fly = this.launch(card, this.slotPos('muzzle', at), color);
      this.ctl.pick(card, ref.i);
      this.later(fly, () => {
        this.sfx.play(sound);
        this.landing = { kind: ev.kind === 'upgrade' ? 'upgrade' : 'place', old: null };
        this.playFlash({ kind: 'muzzle', i: at }, () => this.afterPick());
      });
      return;
    }
    const preview = this.ctl.previewPlace(ref.i, card.modId);
    if (preview.length === 0) {
      this.sfx.play('error');
      this.showPreview(preview, ref.i);
      return;
    }
    if (preview.some((e) => e.kind === 'replace') && !same(this.confirmReplace, ref)) {
      this.askConfirm(card, ref);
      this.showPreview(preview, ref.i);
      return;
    }
    this.placing = null;
    this.confirmReplace = null;
    const at = preview.find((e) => e.kind !== 'mutate')?.at ?? ref.i;
    const fly = this.launch(card, this.slotPos('barrel', at), modColor(this.gd, card.modId));
    const events = this.ctl.pick(card, ref.i);
    const kind = events[0]?.kind;
    this.later(fly, () => {
      this.sfx.play(kind === 'upgrade' ? 'upgrade' : kind === 'replace' ? 'replace' : 'place');
      this.play(events, () => this.afterPick());
    });
  }

  /**
   * The hand leaves for a pick of `card`: it flies to `to` when it was clicked or keyed (not when
   * it was dropped there). Returns the flight time; input stays blocked from now on.
   */
  private launch(card: Card, to: { x: number; y: number } | null, color: number): number {
    const fly = this.flight && to !== null;
    this.flight = false;
    this.animating = true;
    const ms = this.releaseViews(this.viewIndex(card), fly ? to : null, color);
    this.handGone = !this.ctl.palette; // the workbench palette stays
    if (ms > 0) this.sfx.play('deal');
    return ms;
  }

  /** Run `fn` after `ms` (now when 0), with input blocked until then. */
  private later(ms: number, fn: () => void): void {
    this.animating = true;
    if (ms <= 0) fn();
    else this.time.delayedCall(ms, fn);
  }

  /** Continue in click mode: click (or press) the same slot again to confirm the replace. */
  private askConfirm(card: PlaceCard, ref: SlotRef): void {
    this.placing = card;
    this.confirmReplace = ref;
    this.render();
  }

  private clickSlot(ref: SlotRef): void {
    if (this.placing) this.dropCard(this.placing, ref);
    else this.showSlotInfo(ref);
  }

  /** A card that needs no slot (an upgrade, a Mutation or a perk): apply it, show what changed. */
  private applyNow(card: Card): void {
    this.placing = null;
    this.confirmReplace = null;
    const color = describeCard(this.gd, card, this.ctl.build()).color;
    if (card.type === 'muzzle') {
      const at = this.ctl.build().muzzle.findIndex((s) => s?.id === card.muzzleId);
      const fly = this.launch(card, this.slotPos('muzzle', at), color);
      this.ctl.pick(card);
      this.later(fly, () => {
        this.sfx.play('upgrade');
        this.landing = { kind: 'upgrade', old: null };
        this.playFlash({ kind: 'muzzle', i: at }, () => this.afterPick());
      });
      return;
    }
    if (card.type === 'mutation') {
      const before = this.ctl.build().barrel.map((s) => (s ? { ...s } : null));
      this.launch(card, null, color);
      const ev = this.ctl.pick(card).find((e) => e.kind === 'mutate');
      if (ev) this.playMutation(ev, before, () => this.afterPick());
      else this.finishAnim(() => this.afterPick());
      return;
    }
    if (card.type !== 'module') {
      // A perk or a buff: nothing on the gun changes. The card pops, then the screen moves on.
      this.sfx.play('select');
      this.launch(card, null, color);
      this.ctl.pick(card);
      recordUiFx(this, 'pick');
      this.time.delayedCall(FLY_MS, () => this.finishAnim(() => this.afterPick()));
      return;
    }
    const at = this.ctl.build().barrel.findIndex((s) => s?.id === card.modId);
    const fly = this.launch(card, at >= 0 ? this.slotPos('barrel', at) : null, color);
    const events = this.ctl.pick(card);
    this.later(fly, () => {
      this.sfx.play('upgrade');
      this.play(events, () => this.afterPick());
    });
  }

  private finishAnim(done: () => void): void {
    this.animating = false;
    this.skipAnim = null;
    done();
  }

  /** Something landed on the barrel: flash its slot, then `done`. Nothing landed: `done` at once. */
  private play(steps: FusionEvent[], done: () => void): void {
    const ev = steps.find((e) => e.kind !== 'mutate') ?? steps[0];
    if (!ev) {
      this.finishAnim(done);
      return;
    }
    recordUiFx(this, 'pick');
    this.animating = true;
    this.landing = { kind: ev.kind, old: ev.kind === 'replace' ? ev.old : null };
    this.render(ev.after, { kind: 'barrel', i: ev.at });
    this.time.delayedCall(STEP_MS + 120, () => this.finishAnim(done));
  }

  /** A muzzle piece landed: flash its slot, then `done`. */
  private playFlash(ref: SlotRef, done: () => void): void {
    recordUiFx(this, 'pick');
    this.animating = true;
    this.render(undefined, ref);
    this.time.delayedCall(STEP_MS + 80, () => this.finishAnim(done));
  }

  /**
   * A Mutation: the two parents charge up in their colours, fly together as two orbs, and fuse
   * into the hybrid with a flash, a burst and a banner. A key or a click skips to the end.
   */
  private playMutation(
    ev: Extract<FusionEvent, { kind: 'mutate' }>,
    before: readonly (ModSlot | null)[],
    done: () => void,
  ): void {
    recordUiFx(this, 'mutation');
    this.animating = true;
    this.render(before);
    const pa = this.slotPos('barrel', ev.at)!;
    const pb = this.slotPos('barrel', ev.from)!;
    const wa = this.slots.find((v) => v.kind === 'barrel' && v.i === ev.at)?.w ?? 100;
    const ca = modColor(this.gd, ev.a.id);
    const cb = modColor(this.gd, ev.b.id);
    const ch = modColor(this.gd, ev.result.id);
    const timers: Phaser.Time.TimerEvent[] = [];
    const temp: Phaser.GameObjects.GameObject[] = [];
    let landed = false;
    let ended = false;

    // 1. Charge: both parents pulse in their colours, embers rise.
    this.sfx.play('charge');
    for (const [p, c] of [
      [pa, ca],
      [pb, cb],
    ] as const) {
      const pulse = this.add.rectangle(p.x, p.y, wa, SLOT_H, c, 0).setBlendMode(Phaser.BlendModes.ADD);
      this.fx.add(pulse);
      temp.push(pulse);
      this.tweens.add({ targets: pulse, fillAlpha: 0.6, duration: MUTATE_CHARGE_MS / 2, yoyo: true });
      for (let k = 0; k < 3; k++)
        timers.push(
          this.time.delayedCall(k * 110, () => this.particles.burst('ember', p.x, p.y - SLOT_H / 3, 5, c)),
        );
    }

    // 2. Two orbs arc up and into the first parent's slot.
    const parents = this.slots.filter((v) => v.kind === 'barrel' && (v.i === ev.at || v.i === ev.from));
    timers.push(
      this.time.delayedCall(MUTATE_CHARGE_MS, () => {
        // The parents' cartridges lift out of their chambers and become the orbs.
        for (const v of parents)
          if (v.cartridge)
            this.tweens.add({
              targets: v.cartridge,
              y: BARREL_Y - 24,
              scale: 0.3,
              alpha: 0,
              duration: 160,
              ease: 'Quad.easeIn',
            });
        for (const [p, c] of [
          [pa, ca],
          [pb, cb],
        ] as const) {
          const orb = this.add
            .image(p.x, p.y, TextureKeys.fxDot)
            .setTint(c)
            .setScale(2.2)
            .setBlendMode(Phaser.BlendModes.ADD);
          this.fx.add(orb);
          temp.push(orb);
          const cx = (p.x + pa.x) / 2;
          const cy = BARREL_Y - 150;
          const path = { t: 0 };
          this.tweens.add({
            targets: path,
            t: 1,
            duration: MUTATE_FLY_MS,
            ease: 'Cubic.easeIn',
            onUpdate: () => {
              const t = path.t;
              const u = 1 - t;
              orb.setPosition(
                u * u * p.x + 2 * u * t * cx + t * t * pa.x,
                u * u * p.y + 2 * u * t * cy + t * t * pa.y,
              );
              this.particles.burst('ember', orb.x, orb.y, 1, c);
            },
          });
        }
      }),
    );

    // 3. The fuse: the hybrid lands with a flash, rings, a burst and its name.
    const land = (effects: boolean) => {
      if (landed) return;
      landed = true;
      for (const o of temp) o.destroy();
      temp.length = 0;
      this.landing = { kind: 'mutate', old: null };
      this.render(ev.after, effects ? { kind: 'barrel', i: ev.at } : null);
      if (!effects) return;
      this.sfx.play('impact');
      this.sfx.play('mutate');
      this.particles.burst('spark', pa.x, pa.y, 40, ch);
      this.particles.burst('ember', pa.x, pa.y, 18, ch);
      this.particles.burst('spark', pb.x, pb.y, 12, cb);
      for (const [scale, delay] of [
        [2.2, 0],
        [3.2, 90],
      ] as const) {
        const ring = this.add.circle(pa.x, pa.y, SLOT_H / 2).setStrokeStyle(4, ch);
        this.fx.add(ring);
        this.tweens.add({
          targets: ring,
          scale,
          alpha: 0,
          delay,
          duration: 420,
          ease: 'Quad.easeOut',
          onComplete: () => ring.destroy(),
        });
      }
      const white = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, ch, 0.22);
      this.fx.add(white);
      this.tweens.add({ targets: white, alpha: 0, duration: 260, onComplete: () => white.destroy() });
      if (shakeAllowed(this)) this.cameras.main.shake(180, 0.006);
      this.showMutationBanner(ev, ch);
    };
    timers.push(this.time.delayedCall(MUTATE_CHARGE_MS + MUTATE_FLY_MS, () => land(true)));

    const end = () => {
      if (ended) return;
      ended = true;
      for (const t of timers) t.remove(false);
      if (!landed) land(false);
      this.fx.removeAll(true);
      this.finishAnim(done);
    };
    timers.push(this.time.delayedCall(MUTATE_CHARGE_MS + MUTATE_FLY_MS + MUTATE_HOLD_MS, end));
    this.skipAnim = end;
  }

  /** "MUTATION / Plasma / Ember Shot + Thunder Spark", popping in over the hand. */
  private showMutationBanner(ev: Extract<FusionEvent, { kind: 'mutate' }>, color: number): void {
    const name = (id: string) => modDef(this.gd, id).name;
    const banner = this.add.container(GAME_WIDTH / 2, CARD_Y + 20, [
      this.add.rectangle(0, 0, 560, 120, Ornate.ink, 0.94).setStrokeStyle(3, color),
      this.text(0, -36, 'MUTATION', 15, Ornate.goldCss, 'bold').setOrigin(0.5),
      this.text(0, 0, name(ev.result.id), 38, css(color), 'bold').setOrigin(0.5),
      this.text(0, 36, `${name(ev.a.id)}  +  ${name(ev.b.id)}`, 15, Ornate.creamDim).setOrigin(0.5),
    ]);
    this.fx.add(banner);
    banner.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: banner, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: banner, alpha: 0, delay: MUTATE_HOLD_MS - 160, duration: 150 });
  }

  /**
   * A card clicked (or its number pressed). Upgrades, Mutations and perks apply at once. A new
   * module or piece goes into the first empty slot of its row; with the row full, the player picks
   * the slot to replace.
   */
  private choose(card: Card): void {
    if (card.type !== 'module' && card.type !== 'muzzle') return this.applyNow(card);
    if (!needsSlot(card)) return this.applyNow(card);
    const build = this.ctl.build();
    const empty = firstEmpty(card.type === 'muzzle' ? build.muzzle : build.barrel);
    if (empty >= 0)
      return this.dropCard(card, { kind: card.type === 'muzzle' ? 'muzzle' : 'barrel', i: empty });
    this.placing = card;
    this.confirmReplace = null;
    this.render();
  }

  private cancelPlacing(): void {
    this.placing = null;
    this.confirmReplace = null;
    this.render();
  }

  private doReroll(): void {
    if (this.ctl.rerollsLeft() <= 0) return;
    this.sfx.play('reroll');
    this.ctl.reroll();
    this.render();
  }

  private afterPick(): void {
    this.handGone = false;
    if (this.ctl.hasMore()) this.render();
    else this.closeScreen();
  }

  private closeScreen(): void {
    this.ctl.close();
    this.scene.stop();
  }

  private text(
    x: number,
    y: number,
    s: string,
    size: number,
    color: string,
    style = 'normal',
  ): Phaser.GameObjects.Text {
    return this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: style });
  }
}
