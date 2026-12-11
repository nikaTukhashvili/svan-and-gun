import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKeys } from '../config';
import { devToolsEnabled } from '../debug/devFlags';
import { liteRender, markReady } from '../debug/testHook';
import { popIn } from '../ui/juice';
import { createSilverPlate } from '../ui/silverPlate';
import { createMenuButton, menuNav, type MenuButton } from '../ui/menuButton';
import { drawOrnament, goldFill, Ornate, UiFonts } from '../ui/theme';
import type { GameSceneData } from './GameScene';
import { getGameData } from './gameData';
import { bindMusicKeys, startMusic } from './audio/Music';
import { getSave, saveNoticeText } from './meta';
import { generateMenuBackdrop, MENU_PAD, MenuArtKeys } from './art/menuBackdrop';
import { generateValleyTextures, ValleyKeys, Autumn } from './art/valley';
import { cosmeticRng } from './fx/cosmeticRng';
import { TextureKeys } from './placeholderTextures';

/** How far (share of MENU_PAD) each backdrop layer follows the pointer: near layers move more. */
const PARALLAX: readonly [string, number][] = [
  [MenuArtKeys.sky, 0.12],
  [MenuArtKeys.far, 0.3],
  [MenuArtKeys.mid, 0.55],
  [MenuArtKeys.near, 1],
];

/**
 * Main menu (T33): Start, Market, High Scores, Settings, with the silver balance. Over a drawn
 * Svaneti valley at dusk with parallax, mist, falling leaves and flickering windows; the buttons
 * are framed and work with the arrow keys and Enter.
 */
export class MenuScene extends Phaser.Scene {
  private layers: { img: Phaser.GameObjects.Image; k: number }[] = [];
  private mist: Phaser.GameObjects.Image[] = [];
  /** Window glows, placed in the middle layer's coordinates (they move with it). */
  private glows: { img: Phaser.GameObjects.Image; x: number; y: number }[] = [];
  private midLayer: Phaser.GameObjects.Image | null = null;
  private look = { x: 0, y: 0 };

  constructor() {
    super(SceneKeys.Menu);
  }

  init(): void {
    this.layers = [];
    this.mist = [];
    this.glows = [];
    this.midLayer = null;
    this.look = { x: 0, y: 0 };
  }

  create(): void {
    const data = getGameData(this);
    const save = getSave(this);
    startMusic(this);
    bindMusicKeys(this);
    const cx = GAME_WIDTH / 2;
    const full = !liteRender && !save.state.settings.reduceEffects;

    this.buildBackdrop(full);
    this.buildTitle(cx);
    createSilverPlate(this, save.state.silver);

    const buttons: MenuButton[] = [
      createMenuButton(this, cx, 340, 'Start', () => this.scene.start(SceneKeys.GunSelect)),
      createMenuButton(this, cx, 410, 'Market', () => this.scene.start(SceneKeys.Market)),
      createMenuButton(this, cx, 480, 'High Scores', () => this.scene.start(SceneKeys.HighScores)),
      createMenuButton(this, cx, 550, 'Settings', () =>
        this.scene.start(SceneKeys.Settings, { overlay: false }),
      ),
    ];
    if (devToolsEnabled) {
      // Dev tool: always in `npm run dev`; on the hosted build only with ?dev.
      buttons.push(
        createMenuButton(this, cx, 620, 'Training Ground', () => this.startTrainingGround(data.guns[0]!.id), {
          width: 240,
          height: 40,
          fontSize: 16,
        }),
      );
    }
    popIn(
      this,
      buttons.map((b) => b.root),
      60,
    );
    menuNav(this, buttons);

    const notice = saveNoticeText(save);
    if (notice) {
      this.add
        .text(cx, devToolsEnabled ? 675 : 630, notice, {
          fontFamily: UiFonts.body,
          fontSize: '16px',
          color: '#ff8a70',
        })
        .setOrigin(0.5)
        .setShadow(0, 1, '#000000', 3);
    }
    const footer = { fontFamily: UiFonts.display, fontSize: '14px', color: Ornate.creamDim };
    this.add
      .text(
        20,
        GAME_HEIGHT - 14,
        `Early build  ·  ${data.guns.length} guns  ·  ${data.enemies.length} foes`,
        footer,
      )
      .setOrigin(0, 1)
      .setAlpha(0.8);
    this.add
      .text(GAME_WIDTH - 20, GAME_HEIGHT - 14, '↑ ↓  choose     Enter  select', footer)
      .setOrigin(1, 1)
      .setAlpha(0.8);

    this.cameras.main.fadeIn(450, 10, 6, 8);
    markReady();
  }

  override update(_time: number, delta: number): void {
    const p = this.input.activePointer;
    // Pointer offset from the centre, -1..1, eased so the valley drifts rather than jumps.
    const tx = Phaser.Math.Clamp((p.x - GAME_WIDTH / 2) / (GAME_WIDTH / 2), -1, 1);
    const ty = Phaser.Math.Clamp((p.y - GAME_HEIGHT / 2) / (GAME_HEIGHT / 2), -1, 1);
    const ease = 1 - Math.exp(-delta / 400);
    this.look.x += (tx - this.look.x) * ease;
    this.look.y += (ty - this.look.y) * ease;
    for (const { img, k } of this.layers) {
      img.x = GAME_WIDTH / 2 - this.look.x * MENU_PAD * k;
      img.y = GAME_HEIGHT / 2 - this.look.y * MENU_PAD * 0.5 * k;
    }
    const mid = this.midLayer;
    if (mid)
      for (const g of this.glows)
        g.img.setPosition(mid.x - mid.width / 2 + g.x, mid.y - mid.height / 2 + g.y);
    for (const m of this.mist) {
      m.x += (m.getData('speed') as number) * (delta / 1000);
      if (m.x - m.displayWidth / 2 > GAME_WIDTH) m.x = -m.displayWidth / 2;
    }
  }

  private buildBackdrop(full: boolean): void {
    const layout = generateMenuBackdrop(this);
    generateValleyTextures(this, cosmeticRng(1)); // the leaf and mist blob (same seed as the Arena)
    const rng = cosmeticRng();
    for (const [key, k] of PARALLAX) {
      this.layers.push({ img: this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, key), k });
      if (key === MenuArtKeys.far && full) this.addMist(rng, 0.42, 0xf0b8a8, 0.1);
      if (key === MenuArtKeys.mid && full) {
        // Windows flicker like hearth fires.
        this.midLayer = this.layers[this.layers.length - 1]!.img;
        for (const w of layout.windows) {
          const glow = this.add
            .image(0, 0, TextureKeys.fxDot)
            .setTint(0xffa040)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.5)
            .setAlpha(0.6);
          this.glows.push({ img: glow, x: w.x, y: w.y });
          this.tweens.add({
            targets: glow,
            alpha: { from: 0.25, to: 0.75 },
            duration: rng.range(300, 900),
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
        this.addMist(rng, 0.62, 0xd89a90, 0.12);
      }
    }
    // Darken the top and bottom edges a touch, so the title and the footer sit on calmer ground.
    const shade = this.add.graphics();
    for (let i = 0; i < 24; i++) {
      shade.fillStyle(0x0a0608, 0.022);
      shade.fillRect(0, 0, GAME_WIDTH, 8 + i * 9);
      shade.fillRect(0, GAME_HEIGHT - (6 + i * 4), GAME_WIDTH, 6 + i * 4);
    }
    if (!full) return;
    // Twinkling stars over the baked ones.
    for (let i = 0; i < 18; i++) {
      const star = this.add
        .image(rng.range(0, GAME_WIDTH), rng.range(10, GAME_HEIGHT * 0.3), TextureKeys.fxDot)
        .setScale(rng.range(0.12, 0.22))
        .setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({
        targets: star,
        alpha: { from: 0.1, to: 1 },
        duration: rng.range(700, 1800),
        delay: rng.range(0, 1500),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
    this.add.particles(0, 0, ValleyKeys.leaf, {
      x: { min: -60, max: GAME_WIDTH },
      y: -20,
      lifespan: 9000,
      speedX: { min: 10, max: 55 },
      speedY: { min: 35, max: 75 },
      rotate: { start: 0, end: 540 },
      scale: { min: 1, max: 1.8 },
      alpha: { start: 0.95, end: 0.2 },
      tint: [...Autumn.leaves],
      frequency: 260,
    });
  }

  private addMist(rng: ReturnType<typeof cosmeticRng>, yShare: number, tint: number, alpha: number): void {
    for (let i = 0; i < 3; i++) {
      const m = this.add
        .image(rng.range(0, GAME_WIDTH), GAME_HEIGHT * (yShare + rng.range(-0.03, 0.03)), ValleyKeys.blob)
        .setScale(rng.range(9, 14), rng.range(1.6, 2.4))
        .setTint(tint)
        .setAlpha(alpha);
      m.setData('speed', rng.range(6, 16));
      this.mist.push(m);
    }
  }

  private buildTitle(cx: number): void {
    const big = {
      fontFamily: UiFonts.display,
      fontSize: '92px',
      fontStyle: 'bold',
      color: Ornate.cream,
    };
    const svan = this.add.text(0, 0, 'SVAN', big).setOrigin(0, 0.5).setLetterSpacing(6);
    const and = this.add
      .text(0, 0, 'and', {
        fontFamily: UiFonts.display,
        fontSize: '40px',
        fontStyle: 'italic',
        color: Ornate.goldCss,
      })
      .setOrigin(0, 0.5);
    const gun = this.add.text(0, 0, 'GUN', big).setOrigin(0, 0.5).setLetterSpacing(6);
    for (const t of [svan, gun])
      goldFill(t).setStroke('#2a160c', 8).setShadow(0, 6, '#000000', 10, true, true);
    and.setStroke('#2a160c', 5).setShadow(0, 3, '#000000', 6, true, true);
    const gap = 22;
    const total = svan.width + gap + and.width + gap + gun.width;
    let x = cx - total / 2;
    const y = 138;
    svan.setPosition(x, y);
    and.setPosition((x += svan.width + gap), y + 6);
    gun.setPosition(x + and.width + gap, y);

    const orn = this.add.graphics();
    drawOrnament(orn, cx, 206, 250);
    const sub = this.add
      .text(cx, 240, 'One stubborn Svan. One homemade gun.', {
        fontFamily: UiFonts.display,
        fontSize: '22px',
        fontStyle: 'italic',
        color: Ornate.cream,
      })
      .setOrigin(0.5)
      .setShadow(0, 2, '#000000', 4, false, true);

    // The title settles in from above; the ornament and the line follow.
    [svan, and, gun].forEach((t, i) => {
      const ty = t.y;
      t.setAlpha(0).setY(ty - 30);
      this.tweens.add({
        targets: t,
        y: ty,
        alpha: 1,
        duration: 520,
        delay: 120 + i * 90,
        ease: 'Back.easeOut',
      });
    });
    for (const [t, d] of [
      [orn, 420],
      [sub, 520],
    ] as const) {
      t.setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, duration: 400, delay: d });
    }
    // A slow breath on the title.
    this.tweens.add({
      targets: [svan, and, gun],
      scale: 1.015,
      duration: 2600,
      delay: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private startTrainingGround(gunId: string): void {
    const data: GameSceneData = { gunId, seed: 1, mode: 'playground' };
    this.scene.start(SceneKeys.Game, data);
  }
}
