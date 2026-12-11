import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKeys } from '../config';
import { makePressable } from '../ui/juice';
import { createMenuButton } from '../ui/menuButton';
import { createScreenTitle, drawPanel, Ornate, UiFonts } from '../ui/theme';
import { applyMusicVolume } from './audio/Music';
import { addValleyBackdrop } from './art/menuBackdrop';
import { applySettings, getSave } from './meta';
import { nextControlSetting, type ControlSetting } from '../systems/inputMode';
import { lastDevice } from './input/deviceTracker';

const controlsLabel = (c: ControlSetting): string =>
  c === 'touch'
    ? 'Touch'
    : c === 'keyboard'
      ? 'Keyboard & mouse'
      : `Auto (${lastDevice() === 'touch' ? 'touch' : 'keyboard'})`;

const ROW_W = 700;
const ROW_H = 46;
/** Row centres, top to bottom (Auto-fire at 375 and Controls at 430: the e2e tests click there). */
const ROWS_Y = [155, 210, 265, 320, 375, 430, 485, 540] as const;
const PANEL = { cy: 347, w: 780, h: 470 };
const BACK_Y = 640;
const SEGMENTS = 10;

/**
 * Settings (T33): volume, music volume, auto-fire, controls, screen shake, effects, fullscreen.
 * Saved immediately. Opened from the menu (replaces it, over the valley) or over the pause menu
 * (overlay: true). A framed panel of rows: a toggle row changes on a click anywhere on it, a
 * volume row has − and + and a bar whose segments can be clicked.
 */
export class SettingsScene extends Phaser.Scene {
  private overlay = false;
  private root!: Phaser.GameObjects.Container;

  constructor() {
    super(SceneKeys.Settings);
  }

  init(data: { overlay?: boolean }): void {
    this.overlay = data.overlay ?? false;
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    if (this.overlay) {
      this.add.rectangle(cx, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0a0608, 0.9);
      this.input.setDefaultCursor('default');
    } else {
      addValleyBackdrop(this, 0.62);
    }
    createScreenTitle(this, cx, 62, 'Settings', 36);
    drawPanel(this.add.graphics(), cx, PANEL.cy, PANEL.w, PANEL.h);
    createMenuButton(this, cx, BACK_Y, 'Back', () => this.close(), {
      width: 240,
      height: 46,
      fontSize: 18,
      hint: 'Esc',
    });
    this.root = this.add.container(0, 0);
    this.render();
    this.input.keyboard?.once('keydown-ESC', () => this.close());
  }

  private render(): void {
    this.root.removeAll(true);
    const save = getSave(this);
    const s = save.state.settings;
    const changed = () => {
      save.save();
      applySettings(this.game, s);
      applyMusicVolume(this.game, s);
      this.render();
    };
    const [yVol, yMusic, yMute, yShake, yAuto, yControls, yFx, yFull] = ROWS_Y;
    this.slider(yVol, 'Volume', s.volume, (v) => ((s.volume = v), changed()));
    this.slider(yMusic, 'Music volume', s.musicVolume, (v) => ((s.musicVolume = v), changed()));
    this.toggle(
      yMute,
      'Music',
      s.musicMuted ? 'Muted' : 'On',
      !s.musicMuted,
      () => ((s.musicMuted = !s.musicMuted), changed()),
      'M',
    );
    this.toggle(
      yControls,
      'Controls',
      controlsLabel(s.controls),
      true,
      () => ((s.controls = nextControlSetting(s.controls)), changed()),
    );
    this.toggle(
      yAuto,
      'Auto-fire',
      s.autoFire ? 'On' : 'Off',
      s.autoFire,
      () => ((s.autoFire = !s.autoFire), changed()),
    );
    this.toggle(
      yShake,
      'Screen shake',
      s.screenShake ? 'On' : 'Off',
      s.screenShake,
      () => ((s.screenShake = !s.screenShake), changed()),
    );
    this.toggle(
      yFx,
      'Effects',
      s.reduceEffects ? 'Reduced' : 'Full',
      !s.reduceEffects,
      () => ((s.reduceEffects = !s.reduceEffects), changed()),
    );
    this.toggle(yFull, 'Fullscreen', this.scale.isFullscreen ? 'On' : 'Off', this.scale.isFullscreen, () => {
      // Must run inside the click: browsers only allow fullscreen from a user gesture.
      if (this.scale.isFullscreen) this.scale.stopFullscreen();
      else this.scale.startFullscreen();
      s.fullscreen = !this.scale.isFullscreen;
      save.save();
      this.time.delayedCall(150, () => this.render());
    });
  }

  private label(y: number, text: string): Phaser.GameObjects.Text {
    return this.add
      .text(GAME_WIDTH / 2 - ROW_W / 2 + 28, y, text, {
        fontFamily: UiFonts.display,
        fontSize: '19px',
        color: Ornate.cream,
      })
      .setOrigin(0, 0.5);
  }

  /** A row that changes on a click anywhere on it: label left, the value in a pill on the right. */
  private toggle(
    y: number,
    label: string,
    value: string,
    lit: boolean,
    onClick: () => void,
    key?: string,
  ): void {
    const cx = GAME_WIDTH / 2;
    const row = this.add.container(cx, y).setSize(ROW_W, ROW_H);
    const bg = this.add.graphics();
    const draw = (hover: boolean) => {
      bg.clear();
      bg.fillStyle(0xffffff, hover ? 0.07 : 0.025).fillRoundedRect(-ROW_W / 2, -ROW_H / 2, ROW_W, ROW_H, 6);
      if (hover) bg.fillStyle(Ornate.gold, 1).fillRect(-ROW_W / 2, -ROW_H / 2 + 8, 3, ROW_H - 16);
    };
    draw(false);
    const pillW = 200;
    const px = ROW_W / 2 - 20 - pillW / 2;
    const pill = this.add.graphics();
    pill.fillStyle(lit ? Ornate.gold : 0x2e2318, 1).fillRoundedRect(px - pillW / 2, -15, pillW, 30, 15);
    pill
      .lineStyle(1, lit ? Ornate.goldLight : Ornate.goldDark, 1)
      .strokeRoundedRect(px - pillW / 2, -15, pillW, 30, 15);
    const valueText = this.add
      .text(px, 1, value, {
        fontFamily: UiFonts.display,
        fontSize: '16px',
        fontStyle: 'bold',
        color: lit ? '#2a160c' : Ornate.creamDim,
      })
      .setOrigin(0.5);
    const parts: Phaser.GameObjects.GameObject[] = [
      bg,
      this.label(0, label).setX(-ROW_W / 2 + 28),
      pill,
      valueText,
    ];
    if (key)
      parts.push(
        this.add
          .text(px - pillW / 2 - 16, 1, key, {
            fontFamily: UiFonts.body,
            fontSize: '13px',
            color: Ornate.creamDim,
          })
          .setOrigin(1, 0.5),
      );
    row.add(parts);
    row.setInteractive({ useHandCursor: true });
    makePressable(this, row, {
      onClick,
      hoverScale: 1.01,
      pressScale: 0.99,
      onState: (state) => draw(state !== 'idle'),
    });
    this.root.add(row);
  }

  /** A 0..1 setting in steps of 10%: − and +, and a bar of ten segments (click one to set it). */
  private slider(y: number, label: string, value: number, set: (v: number) => void): void {
    const cx = GAME_WIDTH / 2;
    const step = (d: number) => set(Math.min(1, Math.max(0, Math.round((value + d) * 10) / 10)));
    const bg = this.add.graphics();
    bg.fillStyle(0xffffff, 0.025).fillRoundedRect(cx - ROW_W / 2, y - ROW_H / 2, ROW_W, ROW_H, 6);
    this.root.add([bg, this.label(y, label)]);
    const filled = Math.round(value * SEGMENTS);
    const segW = 14;
    const gap = 4;
    const barX = cx - 10;
    const barEnd = barX + SEGMENTS * (segW + gap) - gap;
    for (let k = 0; k < SEGMENTS; k++) {
      const seg = this.add
        .rectangle(barX + k * (segW + gap) + segW / 2, y, segW, 20, k < filled ? Ornate.gold : 0x3a2c20)
        .setStrokeStyle(1, k < filled ? Ornate.goldLight : Ornate.goldDark, 0.8)
        .setInteractive({ useHandCursor: true });
      seg.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => set((k + 1) / SEGMENTS));
      this.root.add(seg);
    }
    const minus = createMenuButton(this, barX - 46, y, '−', () => step(-0.1), {
      width: 40,
      height: 34,
      ends: false,
      fontSize: 18,
    });
    const plus = createMenuButton(this, barEnd + 46, y, '+', () => step(0.1), {
      width: 40,
      height: 34,
      ends: false,
      fontSize: 18,
    });
    const pct = this.add
      .text(cx + ROW_W / 2 - 24, y, `${Math.round(value * 100)}%`, {
        fontFamily: UiFonts.display,
        fontSize: '17px',
        fontStyle: 'bold',
        color: Ornate.goldCss,
      })
      .setOrigin(1, 0.5);
    this.root.add([minus.root, plus.root, pct]);
  }

  private close(): void {
    if (this.overlay) {
      this.input.setDefaultCursor('default'); // the pause menu below still needs a pointer
      this.scene.stop();
    } else {
      this.scene.start(SceneKeys.Menu);
    }
  }
}
