import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKeys, UiColors } from '../config';
import type { GameData } from '../data/types';
import { itemSlotKind, type ChestChoice, type Equipment } from '../systems/items';
import { createCardFrame, type CardFrame } from '../ui/card';
import { describeChoice, RARITY_COLORS } from '../ui/itemText';
import { effectsIntensity, punch, recordUiFx } from '../ui/juice';
import { sfxFor, type Sfx } from './audio/Sfx';
import { Particles, REDUCED_INTENSITY } from './fx/Particles';
import { getGameData } from './gameData';
import { drawGearIcon } from './gear/gearArt';
import { GearStrip } from './gear/PaperDoll';

/** What GameScene gives the chest screen. The screen draws; the controller owns the rules. */
export interface ChestController {
  title(): string;
  /** How many more chests are queued after this one. */
  queuedAfter(): number;
  equipment(): Readonly<Equipment>;
  choices(): readonly ChestChoice[];
  /** Take choice `index` (equip or upgrade; a replaced item is salvaged into scrap). */
  pick(index: number): void;
  /** True while another chest waits to be opened. */
  hasMore(): boolean;
  close(): void;
}

const FONT = 'system-ui, sans-serif';
const CARD_W = 360;
const CARD_H = 400;
const CARD_Y = 330;
const CARD_GAP = 30;
const DOLL_Y = 612;
const css = (c: number) => '#' + c.toString(16).padStart(6, '0');
/** Cards flip open one after another. */
const FLIP_MS = 220;
const FLIP_STAGGER = 110;
/** The picked card pops, then the screen moves on. */
const PICK_MS = 340;
/** Rare and legendary cards sparkle now and then. */
const SPARKLE_MS = 420;

/**
 * Chest (GDD: Opening a chest): the run is paused and 3 gear choices are shown, each a new item
 * (with a compare view against what is worn in that slot) or an upgrade of a worn item. Keys 1–3
 * or click. Below: what the Svan wears now.
 */
export class ChestScene extends Phaser.Scene {
  private ctl!: ChestController;
  private gd!: GameData;
  private root!: Phaser.GameObjects.Container;
  private sfx!: Sfx;
  private particles!: Particles;
  private strip!: GearStrip;
  private cards: { frame: CardFrame; color: number; rarity: string }[] = [];
  private sparkle: Phaser.Time.TimerEvent | null = null;
  /** A pick is playing out: input waits. */
  private animating = false;

  constructor() {
    super(SceneKeys.Chest);
  }

  init(data: { controller: ChestController }): void {
    this.ctl = data.controller;
    this.cards = [];
    this.sparkle = null;
    this.animating = false;
  }

  create(): void {
    this.gd = getGameData(this);
    this.sfx = sfxFor(this.game);
    this.input.setDefaultCursor('default');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.setDefaultCursor('none'));
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.75);
    this.tweens.add({ targets: dim, alpha: { from: 0, to: 1 }, duration: 150 });
    this.root = this.add.container(0, 0);
    this.particles = new Particles(this, effectsIntensity(this, REDUCED_INTENSITY), 30);
    this.strip = new GearStrip(this, this.gd, {
      y: DOLL_Y,
      w: 186,
      h: 52,
      gap: 10,
      screenW: GAME_WIDTH,
      depth: 1,
      intensity: effectsIntensity(this, REDUCED_INTENSITY),
    });
    this.render();
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (this.animating) return;
      const n = Number(e.key);
      if (n >= 1 && n <= this.ctl.choices().length) this.choose(n - 1);
    });
  }

  private render(): void {
    this.root.removeAll(true);
    this.cards = [];
    this.sparkle?.remove(false);
    const queued = this.ctl.queuedAfter();
    this.root.add(
      this.text(GAME_WIDTH / 2, 38, this.ctl.title(), 34, UiColors.accent, 'bold').setOrigin(0.5),
    );
    this.root.add(
      this.text(
        GAME_WIDTH / 2,
        80,
        'Pick one: a new item, or an upgrade for one you wear' +
          (queued > 0 ? `   ·   ${queued} more after this` : ''),
        16,
        UiColors.textDim,
      ).setOrigin(0.5),
    );

    const choices = this.ctl.choices();
    const total = choices.length * CARD_W + (choices.length - 1) * CARD_GAP;
    choices.forEach((c, i) =>
      this.drawCard(c, (GAME_WIDTH - total) / 2 + CARD_W / 2 + i * (CARD_W + CARD_GAP), i),
    );

    this.flipIn();
    this.drawDoll();
    this.root.add(
      this.text(GAME_WIDTH / 2, GAME_HEIGHT - 22, '1–3 or click to choose', 15, UiColors.textDim).setOrigin(
        0.5,
      ),
    );
  }

  private drawCard(choice: ChestChoice, x: number, index: number): void {
    const t = describeChoice(this.gd, this.ctl.equipment(), choice);
    const color = RARITY_COLORS[t.rarity];
    const top = -CARD_H / 2;
    const frame = createCardFrame(this, x, CARD_Y, CARD_W, CARD_H, color, {
      fill: 0x1a1d23,
      hoverFill: 0x232832,
    });
    frame.root.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      if (!this.animating) this.choose(index);
    });
    this.root.add(frame.root);
    this.cards.push({ frame, color, rarity: t.rarity });
    const add = (o: Phaser.GameObjects.GameObject) => frame.face.add(o);
    add(this.text(-CARD_W / 2 + 14, top + 14, `${index + 1}`, 16, UiColors.textDim, 'bold'));
    // The piece's icon in the header, in its rarity colour.
    const item = choice.kind === 'new' ? choice.item : this.ctl.equipment()[choice.slot];
    if (item) {
      const icon = this.add.graphics();
      icon.fillStyle(0x0d0f12, 1).fillRoundedRect(CARD_W / 2 - 54, top + 12, 42, 42, 6);
      drawGearIcon(icon, itemSlotKind(this.gd, item.id), CARD_W / 2 - 33, top + 33, 34, color);
      add(icon);
    }
    add(this.text(0, top + 24, t.label, 13, css(color), 'bold').setOrigin(0.5));
    add(
      this.text(0, top + 56, t.name, 22, UiColors.text, 'bold')
        .setOrigin(0.5)
        .setWordWrapWidth(CARD_W - 24)
        .setAlign('center'),
    );
    let y = top + 92;
    for (const l of t.lines) {
      const line = this.text(0, y, l.text, 15, l.color ?? UiColors.text)
        .setOrigin(0.5, 0)
        .setWordWrapWidth(CARD_W - 28)
        .setAlign('center');
      add(line);
      y += line.height + 6;
    }

    // Compare view: what this replaces (it is salvaged into scrap).
    const cmpTop = top + CARD_H - 120;
    add(this.add.rectangle(0, cmpTop + 56, CARD_W - 20, 108, 0x111317, 1).setStrokeStyle(1, 0x3a404b));
    if (choice.kind === 'upgrade') {
      add(this.text(0, cmpTop + 56, 'Upgrades an item you wear', 13, UiColors.textDim).setOrigin(0.5));
    } else if (t.replaces) {
      add(this.text(0, cmpTop + 10, `REPLACES  ${t.replaces.name}`, 12, '#ff9a8b', 'bold').setOrigin(0.5, 0));
      add(
        this.text(
          0,
          cmpTop + 30,
          t.replaces.lines.join('\n') + '\n(salvaged into scrap)',
          13,
          UiColors.textDim,
        )
          .setOrigin(0.5, 0)
          .setAlign('center')
          .setWordWrapWidth(CARD_W - 32),
      );
    } else {
      add(this.text(0, cmpTop + 56, 'Empty slot', 14, '#7be08a', 'bold').setOrigin(0.5));
    }
  }

  /**
   * The cards flip open one after another (a "deal" each), each landing with a small burst in its
   * rarity colour; rare and legendary ones keep sparkling.
   */
  private flipIn(): void {
    this.cards.forEach(({ frame, color }, i) => {
      const r = frame.root;
      r.scaleX = 0;
      this.tweens.add({
        targets: r,
        scaleX: 1,
        delay: i * FLIP_STAGGER,
        duration: FLIP_MS,
        ease: 'Back.easeOut',
        onStart: () => this.sfx.play('deal'),
        onComplete: () => this.particles.burst('spark', r.x, r.y - CARD_H / 2, 10, color),
      });
    });
    const shiny = this.cards.filter((c) => c.rarity === 'rare' || c.rarity === 'legendary');
    if (shiny.length === 0) return;
    this.sparkle = this.time.addEvent({
      delay: SPARKLE_MS,
      loop: true,
      callback: () => {
        if (!this.particles.full) return; // a decorative extra: off with "Reduce effects"
        for (const c of shiny) {
          // Cosmetic randomness only (not gameplay).
          const x = c.frame.root.x + Phaser.Math.Between(-CARD_W / 2, CARD_W / 2);
          const y = c.frame.root.y + (Math.random() < 0.5 ? -1 : 1) * (CARD_H / 2);
          this.particles.burst('ember', x, y, 1, c.color);
        }
      },
    });
  }

  /** What the Svan wears now: a frame per equipment position, with its icon (`GearStrip`). */
  private drawDoll(): void {
    this.strip.draw(this.ctl.equipment());
  }

  /** The picked card pops with a burst in its rarity colour, the others fall away, then it applies. */
  private choose(index: number): void {
    this.sfx.play('select');
    this.animating = true;
    this.sparkle?.remove(false);
    this.cards.forEach(({ frame, color }, i) => {
      const r = frame.root;
      r.disableInteractive();
      this.tweens.killTweensOf(r);
      r.setScale(1);
      if (i === index) {
        punch(this, r, 1.08, PICK_MS / 3);
        this.particles.burst('spark', r.x, r.y, 30, color);
        this.particles.burst('ember', r.x, r.y + CARD_H / 3, 12, color);
      } else this.tweens.add({ targets: r, y: r.y + 50, alpha: 0, duration: 200 });
    });
    const choice = this.ctl.choices()[index];
    const color = this.cards[index]?.color ?? 0xffffff;
    this.ctl.pick(index);
    recordUiFx(this, 'chest');
    // The piece lands in its slot on the strip below.
    if (choice) {
      this.strip.draw(this.ctl.equipment());
      this.strip.pop(choice.slot, color);
    }
    this.time.delayedCall(PICK_MS, () => {
      this.animating = false;
      if (this.ctl.hasMore()) this.render();
      else {
        this.ctl.close();
        this.scene.stop();
      }
    });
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
