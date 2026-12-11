import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKeys } from '../config';
import type { BuffDef } from '../data/types';
import { liteRender } from '../debug/testHook';
import { buffCost, buffLevel, buyBuff, canBuy, refundAll, spentSilver } from '../systems/market';
import { effectsIntensity, popIn, punch } from '../ui/juice';
import { buffAmountText, buffOwnedText } from '../ui/marketText';
import { createMenuButton, type MenuButton } from '../ui/menuButton';
import { createSilverPlate } from '../ui/silverPlate';
import { drawPanel, fillDiamond, goldFill, Ornate, UiFonts } from '../ui/theme';
import { sfxFor } from './audio/Sfx';
import { buffColor, drawAwning, drawBuffIcon, drawCounter, drawPost, drawSign } from './art/marketArt';
import { addValleyBackdrop } from './art/menuBackdrop';
import { Particles, REDUCED_INTENSITY } from './fx/Particles';
import { getGameData } from './gameData';
import { getSave } from './meta';
import { TextureKeys } from './placeholderTextures';

/** Ware cards: 5 columns, 2 rows. */
const COLS = 5;
const CARD_W = 216;
const CARD_H = 200;
const GAP = 18;
const ROW_Y = [306, 520] as const;
const AWNING_H = 70;
const COUNTER_Y = 630;
const BUTTON_Y = 674;
/** How long the Refund button waits for its second click. */
const REFUND_ARM_MS = 3000;

/** Centre of ware card `i` (row by row). */
function wareCenter(i: number): { x: number; y: number } {
  const total = COLS * CARD_W + (COLS - 1) * GAP;
  const col = i % COLS;
  return {
    x: (GAME_WIDTH - total) / 2 + CARD_W / 2 + col * (CARD_W + GAP),
    y: ROW_Y[Math.floor(i / COLS)] ?? ROW_Y[1],
  };
}

/** Where ware card `i`'s Buy button sits (e2e tests click it). */
function wareBuyPoint(i: number): { x: number; y: number } {
  const c = wareCenter(i);
  return { x: c.x, y: c.y + CARD_H / 2 - 24 };
}

/**
 * Village market (T31): permanent buffs for silver; refund all to try other builds. A market stall
 * at dusk in the valley: a striped awning, a hanging sign, and a ware card per buff with its icon,
 * level pips, what it gives now, what the next level adds and a Buy button with the price.
 */
export class MarketScene extends Phaser.Scene {
  private root!: Phaser.GameObjects.Container;
  private silver: Phaser.GameObjects.Text | null = null;
  private particles!: Particles;
  /** Each ware's pips container, for the pop after a buy. */
  private pips: Phaser.GameObjects.Container[] = [];
  private refund: MenuButton | null = null;
  private refundArmed = false;
  private disarm: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super(SceneKeys.Market);
  }

  init(): void {
    this.silver = null;
    this.pips = [];
    this.refund = null;
    this.refundArmed = false;
    this.disarm = null;
  }

  create(): void {
    this.buildStall();
    this.silver = createSilverPlate(this, getSave(this).state.silver);
    this.particles = new Particles(this, effectsIntensity(this, REDUCED_INTENSITY), 30);
    this.root = this.add.container(0, 0);
    this.render(true);
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start(SceneKeys.Menu));
    this.cameras.main.fadeIn(300, 10, 6, 8);
  }

  /** The valley behind, darkened; the awning, posts, sign and counter in front. */
  private buildStall(): void {
    addValleyBackdrop(this, 0.5, 40);

    const g = this.add.graphics();
    drawPost(g, 26, AWNING_H, COUNTER_Y);
    drawPost(g, GAME_WIDTH - 26, AWNING_H, COUNTER_Y);
    drawCounter(g, COUNTER_Y, GAME_WIDTH, GAME_HEIGHT - COUNTER_Y);
    drawAwning(g, GAME_WIDTH, AWNING_H);
    drawSign(g, GAME_WIDTH / 2, 132, 440, 56, AWNING_H);

    // Lanterns hang from the awning by the posts and glow.
    for (const x of [72, GAME_WIDTH - 72]) {
      g.lineStyle(2, 0x3a2414, 1).lineBetween(x, AWNING_H + 20, x, 128);
      g.fillStyle(0x2a1a10, 1).fillRect(x - 9, 126, 18, 4);
      g.fillStyle(0xffc070, 1).fillRoundedRect(x - 7, 130, 14, 20, 3);
      g.fillStyle(0x2a1a10, 1).fillRect(x - 9, 150, 18, 4);
      if (liteRender) continue;
      const glow = this.add
        .image(x, 140, TextureKeys.fxDot)
        .setTint(0xffa040)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(2.2)
        .setAlpha(0.5);
      this.tweens.add({
        targets: glow,
        alpha: { from: 0.35, to: 0.6 },
        scale: { from: 2, to: 2.4 },
        duration: 700 + x * 0.1,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const title = this.add
      .text(GAME_WIDTH / 2, 133, 'VILLAGE MARKET', {
        fontFamily: UiFonts.display,
        fontSize: '30px',
        fontStyle: 'bold',
        color: Ornate.cream,
      })
      .setOrigin(0.5)
      .setLetterSpacing(5);
    goldFill(title).setStroke('#1a0e06', 5).setShadow(0, 3, '#000000', 4, true, true);
    this.add
      .text(GAME_WIDTH / 2, 180, 'Blessings that last: bought with silver, kept for every run', {
        fontFamily: UiFonts.display,
        fontSize: '16px',
        fontStyle: 'italic',
        color: Ornate.creamDim,
      })
      .setOrigin(0.5)
      .setShadow(0, 1, '#000000', 3);
  }

  private render(entrance = false): void {
    this.root.removeAll(true);
    this.pips = [];
    const data = getGameData(this);
    const save = getSave(this);
    this.silver?.setText(`${save.state.silver}`);

    const cards = data.buffs.map((b, i) => this.drawWare(b, i));
    if (entrance) popIn(this, cards, 30);

    const spent = spentSilver(save.state, data.buffs);
    this.refundArmed = false;
    this.disarm?.remove(false);
    this.refund = createMenuButton(
      this,
      GAME_WIDTH / 2 - 170,
      BUTTON_Y,
      `Refund all (${spent})`,
      () => this.onRefund(spent),
      { width: 280, height: 46, fontSize: 18 },
    );
    this.refund.setEnabled(spent > 0);
    const back = createMenuButton(
      this,
      GAME_WIDTH / 2 + 170,
      BUTTON_Y,
      'Back',
      () => this.scene.start(SceneKeys.Menu),
      {
        width: 280,
        height: 46,
        fontSize: 18,
        hint: 'Esc',
      },
    );
    this.root.add([this.refund.root, back.root]);
  }

  /** Refund asks for a second click within a few seconds, so a slip never undoes a build. */
  private onRefund(spent: number): void {
    if (!this.refundArmed) {
      this.refundArmed = true;
      this.refund?.setLabel(`Sure? Refund ${spent}`);
      this.disarm = this.time.delayedCall(REFUND_ARM_MS, () => {
        this.refundArmed = false;
        this.refund?.setLabel(`Refund all (${spent})`);
      });
      return;
    }
    const save = getSave(this);
    refundAll(save.state, getGameData(this).buffs);
    save.save();
    sfxFor(this.game).play('silver');
    this.render();
    if (this.silver) punch(this, this.silver, 1.15);
  }

  /** One ware card; returns its container. */
  private drawWare(b: BuffDef, i: number): Phaser.GameObjects.Container {
    const save = getSave(this);
    const { x, y } = wareCenter(i);
    const level = buffLevel(save.state, b);
    const maxed = level >= b.maxLevel;
    const color = buffColor(b.stat);
    const top = -CARD_H / 2;
    const card = this.add.container(x, y);

    const g = this.add.graphics();
    drawPanel(g, 0, 0, CARD_W, CARD_H);
    // Medallion with the icon, ringed in the buff's colour.
    g.fillStyle(0x000000, 0.4).fillCircle(0, top + 38, 26);
    g.fillStyle(Ornate.ink, 1).fillCircle(0, top + 36, 24);
    g.lineStyle(2, color, 1).strokeCircle(0, top + 36, 24);
    g.lineStyle(1, color, 0.35).strokeCircle(0, top + 36, 19);
    drawBuffIcon(g, b.stat, 0, top + 36, 27, color);
    card.add(g);

    const text = (ty: number, s: string, size: number, c: string, style = 'normal') =>
      this.add
        .text(0, ty, s, { fontFamily: UiFonts.display, fontSize: `${size}px`, color: c, fontStyle: style })
        .setOrigin(0.5);
    card.add(text(top + 74, b.name, 18, Ornate.cream, 'bold'));

    // Level pips: one diamond per level, filled up to the owned level.
    const pips = this.add.container(0, top + 95);
    const step = Math.min(16, (CARD_W - 40) / b.maxLevel);
    const pg = this.add.graphics();
    for (let l = 0; l < b.maxLevel; l++) {
      const px = (l - (b.maxLevel - 1) / 2) * step;
      pg.fillStyle(l < level ? color : 0x3a2c20, 1);
      fillDiamond(pg, px, 0, 5, 6);
    }
    pips.add(pg);
    card.add(pips);
    this.pips[i] = pips;

    card.add(text(top + 114, buffOwnedText(b, level), 13, Ornate.creamDim));
    const hex = '#' + color.toString(16).padStart(6, '0');
    card.add(
      text(top + 136, maxed ? 'Fully blessed' : `▲ ${buffAmountText(b, 1)}`, 13, maxed ? Ornate.goldCss : hex)
        .setWordWrapWidth(CARD_W - 16)
        .setAlign('center'),
    );

    const buyY = CARD_H / 2 - 24;
    if (maxed) {
      card.add(text(buyY, 'MAXED', 16, Ornate.goldCss, 'bold').setLetterSpacing(4));
    } else {
      const cost = buffCost(b, level);
      const buy = createMenuButton(this, 0, buyY, `Buy  ·  ${cost}`, () => this.onBuy(b, i), {
        width: 168,
        height: 34,
        fontSize: 15,
      });
      buy.setEnabled(canBuy(save.state, b));
      card.add(buy.root);
    }
    this.root.add(card);
    return card;
  }

  private onBuy(b: BuffDef, i: number): void {
    const save = getSave(this);
    if (!buyBuff(save.state, b)) return;
    save.save();
    this.render();
    // The coin sound, the silver and the new pip pop, a gold burst at the card.
    sfxFor(this.game).play('silver');
    if (this.silver) punch(this, this.silver, 1.15);
    const pips = this.pips[i];
    if (pips) punch(this, pips, 1.3, 140);
    const at = wareBuyPoint(i);
    this.particles.burst('spark', at.x, at.y, 18, buffColor(b.stat));
    this.particles.burst('ember', at.x, at.y - 40, 8, Ornate.gold);
  }
}
