import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKeys } from '../config';
import { formatTime } from '../core/math';
import { popIn } from '../ui/juice';
import { createMenuButton, menuNav, type MenuButton } from '../ui/menuButton';
import { drawOrnament, drawPanel, goldFill, Ornate, UiFonts } from '../ui/theme';

export interface PauseStats {
  timeSec: number;
  level: number;
  kills: number;
  silver: number;
}

export interface PauseController {
  resume(): void;
  /** Quit the run: counts as a defeat, silver is kept (GDD: UI and menus). */
  quit(): void;
  /** Open settings on top of the pause menu (T33); optional until then. */
  settings?(): void;
  /** The run so far, shown under the title. */
  stats?(): PauseStats;
}

const PANEL = { cy: 362, w: 460, h: 430 };

/**
 * Pause menu over the paused GameScene: Esc, or automatically when the window loses focus. A framed
 * panel with the run so far; the buttons work with the arrow keys and Enter.
 */
export class PauseScene extends Phaser.Scene {
  private ctl!: PauseController;

  constructor() {
    super(SceneKeys.Pause);
  }

  init(data: { controller: PauseController }): void {
    this.ctl = data.controller;
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    this.input.setDefaultCursor('default');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.setDefaultCursor('none'));
    const dim = this.add.graphics();
    dim.fillStyle(0x0a0608, 0.6).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    // A darker rim, so the eye goes to the panel.
    for (let i = 0; i < 16; i++) {
      const m = 10 + i * 14;
      dim.fillStyle(0x000000, 0.03);
      dim.fillRect(0, 0, GAME_WIDTH, m * 0.5);
      dim.fillRect(0, GAME_HEIGHT - m * 0.5, GAME_WIDTH, m * 0.5);
      dim.fillRect(0, 0, m, GAME_HEIGHT);
      dim.fillRect(GAME_WIDTH - m, 0, m, GAME_HEIGHT);
    }
    this.tweens.add({ targets: dim, alpha: { from: 0, to: 1 }, duration: 160 });

    const g = this.add.graphics();
    drawPanel(g, 0, 0, PANEL.w, PANEL.h);
    const top = -PANEL.h / 2;
    const title = this.add
      .text(0, top + 54, 'PAUSED', {
        fontFamily: UiFonts.display,
        fontSize: '50px',
        fontStyle: 'bold',
        color: Ornate.cream,
      })
      .setOrigin(0.5)
      .setLetterSpacing(10);
    goldFill(title).setStroke('#2a160c', 6).setShadow(0, 4, '#000000', 8, true, true);
    drawOrnament(g, 0, top + 98, 170);
    const parts: Phaser.GameObjects.GameObject[] = [g, title];
    const s = this.ctl.stats?.();
    if (s) {
      parts.push(
        this.add
          .text(
            0,
            top + 126,
            `${formatTime(s.timeSec)}   ·   Level ${s.level}   ·   ${s.kills} kills   ·   ${s.silver} silver`,
            { fontFamily: UiFonts.display, fontSize: '17px', color: Ornate.creamDim },
          )
          .setOrigin(0.5),
      );
    }
    parts.push(
      this.add
        .text(0, PANEL.h / 2 - 40, 'Quitting counts as a defeat. You keep the silver.', {
          fontFamily: UiFonts.display,
          fontSize: '15px',
          fontStyle: 'italic',
          color: Ornate.creamDim,
        })
        .setOrigin(0.5),
    );
    const panel = this.add.container(cx, PANEL.cy, parts);
    panel.setAlpha(0).setScale(0.94);
    this.tweens.add({ targets: panel, alpha: 1, scale: 1, duration: 200, ease: 'Back.easeOut' });

    // Button centres stay where the e2e tests click: Resume 330, Settings 400, Quit 470.
    let y = 330;
    const buttons: MenuButton[] = [
      createMenuButton(this, cx, y, 'Resume', () => this.resume(), { hint: 'Esc' }),
    ];
    if (this.ctl.settings)
      buttons.push(createMenuButton(this, cx, (y += 70), 'Settings', () => this.ctl.settings?.()));
    buttons.push(
      createMenuButton(
        this,
        cx,
        y + 70,
        'Quit run',
        () => {
          this.scene.stop();
          this.ctl.quit();
        },
        { danger: true },
      ),
    );
    popIn(
      this,
      buttons.map((b) => b.root),
    );
    // Keys go to the settings overlay while it is open.
    const free = () => !this.scene.isActive(SceneKeys.Settings);
    menuNav(this, buttons, { enabled: free });
    this.input.keyboard?.on('keydown-ESC', () => {
      if (free()) this.resume();
    });
  }

  private resume(): void {
    this.scene.stop();
    this.ctl.resume();
  }
}
