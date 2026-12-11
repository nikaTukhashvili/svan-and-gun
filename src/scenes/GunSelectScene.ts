import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKeys } from '../config';
import { RNG } from '../core/rng';
import type { GunDef } from '../data/types';
import { gunTwistText } from '../ui/cardText';
import { BAR_SEGMENTS, gunBars, gunStatRows } from '../ui/gunCompare';
import { dealIn, makePressable, punch } from '../ui/juice';
import { createMenuButton } from '../ui/menuButton';
import { createScreenTitle, drawPanel, fillDiamond, goldFill, Ornate, UiFonts } from '../ui/theme';
import { drawGunProfile } from './art/gunArt';
import { addValleyBackdrop } from './art/menuBackdrop';
import { getGameData } from './gameData';

const CARD_W = 360;
const CARD_H = 340;
const CARD_Y = 384;
const CARD_GAP = 30;
const BUTTON_Y = 652;
/** The picked card pops before the run starts. */
const PICK_MS = 160;

/**
 * The opening line (GDD: Story) and the choice of 1 of 3 guns (T33). Each card shows the gun
 * itself, its role, three bars for how it differs (power, fire rate, range) and its trait; a click
 * or 1–3 starts the run. Details (Tab) opens the full stats table for all three.
 */
export class GunSelectScene extends Phaser.Scene {
  private cards: Phaser.GameObjects.Container[] = [];
  private starting = false;
  private details: Phaser.GameObjects.Container | null = null;

  constructor() {
    super(SceneKeys.GunSelect);
  }

  init(): void {
    this.cards = [];
    this.starting = false;
    this.details = null;
  }

  create(): void {
    const guns = getGameData(this).guns;
    const cx = GAME_WIDTH / 2;

    addValleyBackdrop(this, 0.62);

    this.add
      .text(
        cx,
        52,
        'Coming down from the hunt, the Svan hears the village bell. The tower is taken,\nthe square is full of creatures from the crack. At the workbench, he picks a gun.',
        {
          fontFamily: UiFonts.display,
          fontSize: '16px',
          fontStyle: 'italic',
          color: Ornate.creamDim,
          align: 'center',
          lineSpacing: 4,
        },
      )
      .setOrigin(0.5);
    createScreenTitle(this, cx, 124, 'Choose your gun');

    guns.forEach((gun, i) =>
      this.drawGun(gun, guns, cx + (i - (guns.length - 1) / 2) * (CARD_W + CARD_GAP), CARD_Y, i),
    );
    dealIn(this, this.cards, { stagger: 80 });

    this.add
      .text(cx, 588, `Click a gun or press 1–${guns.length} to start`, {
        fontFamily: UiFonts.display,
        fontSize: '15px',
        color: Ornate.creamDim,
      })
      .setOrigin(0.5);
    createMenuButton(this, cx - 160, BUTTON_Y, 'Details', () => this.toggleDetails(), {
      width: 260,
      height: 46,
      fontSize: 18,
      hint: 'Tab',
    });
    createMenuButton(this, cx + 160, BUTTON_Y, 'Back', () => this.scene.start(SceneKeys.Menu), {
      width: 260,
      height: 46,
      fontSize: 18,
      hint: 'Esc',
    });

    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        this.toggleDetails();
        return;
      }
      if (e.key === 'Escape') {
        if (this.details) this.toggleDetails();
        else this.scene.start(SceneKeys.Menu);
        return;
      }
      if (this.details) return;
      const n = Number(e.key);
      if (n >= 1 && n <= guns.length) this.start(guns[n - 1]!.id);
    });
    this.cameras.main.fadeIn(250, 10, 6, 8);
  }

  private drawGun(gun: GunDef, guns: readonly GunDef[], x: number, y: number, index: number): void {
    const top = -CARD_H / 2;
    const card = this.add.container(x, y).setSize(CARD_W, CARD_H);
    const g = this.add.graphics();
    drawPanel(g, 0, 0, CARD_W, CARD_H);
    // A warm pool of light behind the gun, as if under the workbench lamp.
    for (let r = 6; r >= 1; r--) {
      g.fillStyle(0xffb860, 0.025);
      g.fillEllipse(0, top + 80, 60 * r, 18 * r);
    }
    drawGunProfile(g, gun.id, 0, top + 78, 1.06);
    // The number tag, top left.
    g.fillStyle(Ornate.ink, 1);
    fillDiamond(g, -CARD_W / 2 + 26, top + 26, 14);
    g.lineStyle(1.5, Ornate.gold, 1);
    g.strokePoints(
      [
        new Phaser.Math.Vector2(-CARD_W / 2 + 26, top + 12),
        new Phaser.Math.Vector2(-CARD_W / 2 + 40, top + 26),
        new Phaser.Math.Vector2(-CARD_W / 2 + 26, top + 40),
        new Phaser.Math.Vector2(-CARD_W / 2 + 12, top + 26),
      ],
      true,
    );
    const glow = this.add.graphics();
    glow
      .lineStyle(4, Ornate.goldLight, 0.55)
      .strokeRect(-CARD_W / 2 - 5, -CARD_H / 2 - 5, CARD_W + 10, CARD_H + 10);
    glow.setAlpha(0);
    card.add([glow, g]);

    const text = (tx: number, ty: number, s: string, size: number, color: string, style = 'normal') =>
      this.add.text(tx, ty, s, {
        fontFamily: UiFonts.display,
        fontSize: `${size}px`,
        color,
        fontStyle: style,
      });
    card.add(text(-CARD_W / 2 + 26, top + 27, `${index + 1}`, 14, Ornate.goldCss, 'bold').setOrigin(0.5));
    card.add(text(0, top + 150, gun.name, 26, Ornate.cream, 'bold').setOrigin(0.5));
    card.add(text(0, top + 178, gun.role, 15, Ornate.creamDim, 'italic').setOrigin(0.5));

    // How it differs: three bars, each against the best gun on that measure.
    const bars = this.add.graphics();
    gunBars(gun, guns).forEach((b, row) => {
      const by = top + 212 + row * 24;
      card.add(text(-CARD_W / 2 + 40, by, b.label, 14, Ornate.cream).setOrigin(0, 0.5));
      for (let s = 0; s < BAR_SEGMENTS; s++) {
        const sx = -10 + s * 30;
        bars.fillStyle(s < b.filled ? Ornate.gold : 0x3a2c20, 1);
        bars.fillRoundedRect(sx, by - 5, 26, 10, 3);
        if (s < b.filled) bars.fillStyle(0xffffff, 0.18).fillRect(sx + 2, by - 4, 22, 3);
      }
    });
    card.add(bars);
    card.add(text(0, top + 292, gun.traitText, 15, Ornate.goldCss, 'bold').setOrigin(0.5));
    card.add(
      text(0, top + 316, gunTwistText(getGameData(this), gun), 13, Ornate.creamDim)
        .setOrigin(0.5)
        .setAlign('center')
        .setWordWrapWidth(CARD_W - 40),
    );

    card.setInteractive({ useHandCursor: true });
    makePressable(this, card, {
      onClick: () => this.start(gun.id),
      hoverScale: 1.03,
      pressScale: 0.97,
      onState: (state) => this.tweens.add({ targets: glow, alpha: state === 'idle' ? 0 : 1, duration: 120 }),
    });
    this.cards.push(card);
  }

  /** The full stats of every gun side by side, over the cards. */
  private toggleDetails(): void {
    if (this.starting) return;
    if (this.details) {
      this.details.destroy();
      this.details = null;
      return;
    }
    const guns = getGameData(this).guns;
    const cx = GAME_WIDTH / 2;
    const panelH = 540;
    const top = GAME_HEIGHT / 2 - panelH / 2;
    const dim = this.add
      .rectangle(cx, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.6)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.toggleDetails());
    const g = this.add.graphics();
    drawPanel(g, cx, GAME_HEIGHT / 2, 1040, panelH);
    // Swallow clicks on the panel itself (only the dim around it closes).
    const block = this.add.rectangle(cx, GAME_HEIGHT / 2, 1040, panelH, 0, 0).setInteractive();
    const parts: Phaser.GameObjects.GameObject[] = [dim, g, block];
    const text = (x: number, y: number, s: string, size: number, color: string, style = 'normal') =>
      this.add.text(x, y, s, { fontFamily: UiFonts.display, fontSize: `${size}px`, color, fontStyle: style });

    const title = text(cx, top + 42, 'Gun details', 30, Ornate.cream, 'bold').setOrigin(0.5);
    goldFill(title).setStroke('#1a0e06', 4);
    parts.push(title);
    const labelX = cx - 470;
    const colX = guns.map((_, i) => cx - 60 + i * 230);
    guns.forEach((gun, i) =>
      parts.push(text(colX[i]!, top + 92, gun.name, 19, Ornate.goldCss, 'bold').setOrigin(0.5)),
    );
    const rows = [
      ...gunStatRows(guns),
      { label: 'Trait', cells: guns.map((gun) => gun.traitText) },
      { label: 'Sets it apart', cells: guns.map((gun) => gunTwistText(getGameData(this), gun)) },
    ];
    const rowH = 30;
    rows.forEach((r, k) => {
      const y = top + 128 + k * rowH;
      if (k % 2 === 0) g.fillStyle(0xffffff, 0.035).fillRect(cx - 490, y - rowH / 2, 980, rowH);
      parts.push(text(labelX, y, r.label, 15, Ornate.creamDim).setOrigin(0, 0.5));
      r.cells.forEach((c, i) =>
        parts.push(
          text(colX[i]!, y, c, k >= rows.length - 2 ? 12 : 15, Ornate.cream)
            .setOrigin(0.5)
            .setAlign('center')
            .setWordWrapWidth(220),
        ),
      );
    });
    const close = createMenuButton(this, cx, top + panelH - 36, 'Close', () => this.toggleDetails(), {
      width: 220,
      height: 42,
      fontSize: 17,
      hint: 'Tab',
    });
    parts.push(close.root);
    this.details = this.add.container(0, 0, parts).setDepth(50);
    this.details.setAlpha(0);
    this.tweens.add({ targets: this.details, alpha: 1, duration: 140 });
  }

  /** The picked card pops with a click, then the run starts. */
  private start(gunId: string): void {
    if (this.starting) return;
    this.starting = true;
    const i = getGameData(this).guns.findIndex((g) => g.id === gunId);
    const card = this.cards[i];
    if (card) punch(this, card, 1.06, PICK_MS / 2);
    this.time.delayedCall(PICK_MS, () => this.scene.start(SceneKeys.Game, { gunId, seed: RNG.randomSeed() }));
  }
}
