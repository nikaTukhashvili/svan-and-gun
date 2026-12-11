import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKeys } from '../config';
import type { RunBuild } from '../systems/build';
import type { Equipment } from '../systems/items';
import type { BarrelLayout } from '../systems/modPipeline';
import { createMenuButton } from '../ui/menuButton';
import { drawPanel, Ornate, styleTitle, UiFonts } from '../ui/theme';
import { effectsIntensity } from '../ui/juice';
import { REDUCED_INTENSITY } from './fx/Particles';
import { getGameData } from './gameData';
import { PaperDoll } from './gear/PaperDoll';
import { GunView } from './gun/GunView';

/** One line on the sheet. `color` is a CSS colour; defaults to the normal text colour. */
export interface SheetLine {
  text: string;
  color?: string;
}

export interface BuildSheetData {
  /** Items worn, one line each with their stats (GDD: Gear). */
  gear: SheetLine[];
  /** Fission orbs picked up, one line each with what went up. */
  fission: SheetLine[];
  /** Support perks (magazine work). */
  support: SheetLine[];
  stats: SheetLine[];
  /** Damage breakdown by source, biggest first ("38%  Burn"). */
  damage: SheetLine[];
  /** What the Svan wears, by equipment position (the paper doll draws it). */
  equipment: Readonly<Equipment>;
  gun: { name: string; build: RunBuild; layout: BarrelLayout; strength: number[] };
  close: () => void;
}

const FONT = UiFonts.display;
const GUN_Y = 610;
const GUN_H = 64;

/**
 * Build sheet (C during a run): what the Svan wears (equipment paper doll), stats against base
 * values, blessings and magazine work, and the gun drawn as core → barrel → muzzle. The run is
 * paused while it is open; C, Esc or the Close button closes it.
 */
export class BuildSheetScene extends Phaser.Scene {
  private sheet!: BuildSheetData;

  constructor() {
    super(SceneKeys.BuildSheet);
  }

  init(data: BuildSheetData): void {
    this.sheet = data;
  }

  create(): void {
    this.input.setDefaultCursor('default');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.setDefaultCursor('none'));
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0a0608, 0.95);
    // Framed panels: equipment, stats and damage, gear and orbs, and the gun along the bottom.
    const panels = this.add.graphics();
    drawPanel(panels, 250, 292, 476, 452);
    drawPanel(panels, 646, 292, 300, 452);
    drawPanel(panels, 1034, 292, 440, 452);
    drawPanel(panels, GAME_WIDTH / 2, GUN_Y - 10, 1240, 150);

    styleTitle(
      this.text(GAME_WIDTH / 2, 36, 'Build', 34, Ornate.cream, 'bold')
        .setOrigin(0.5)
        .setLetterSpacing(4),
    );

    this.drawEquipment(250, 100);

    this.title(512, 90, 'STATS (base → now)');
    const statsEnd = this.column(512, 118, this.sheet.stats, '', 10);
    this.title(512, statsEnd + 12, 'DAMAGE');
    this.column(512, statsEnd + 36, this.sheet.damage, 'No damage yet.', 6, 13, 268);

    this.title(838, 90, 'GEAR');
    const gearEnd = this.column(838, 114, this.sheet.gear, 'Nothing yet: open chests.', 4, 13, 396);
    this.title(838, gearEnd + 12, 'FISSION');
    const fissionEnd = this.column(838, gearEnd + 36, this.sheet.fission, 'No orbs yet.', 4, 13, 396);
    this.title(838, fissionEnd + 12, 'MAGAZINE WORK');
    this.column(838, fissionEnd + 36, this.sheet.support, 'None yet.', 4, 13, 396);

    this.drawGun();

    let closed = false;
    const close = () => {
      if (closed) return; // the button and a key in the same frame
      closed = true;
      this.scene.stop();
      this.sheet.close();
    };
    // A button as well as the keys: on a phone there is no C or Esc.
    createMenuButton(this, GAME_WIDTH / 2, GAME_HEIGHT - 22, 'Close', close, {
      width: 200,
      height: 36,
      fontSize: 16,
      hint: 'C',
    });
    this.input.keyboard?.once('keydown-C', close);
    this.input.keyboard?.once('keydown-ESC', close);
  }

  /** Paper doll: the Svan dressed in what he wears, a frame per slot around him (`PaperDoll`). */
  private drawEquipment(cx: number, top: number): void {
    this.title(30, top - 10, 'EQUIPMENT');
    new PaperDoll(this, getGameData(this), {
      cx,
      top,
      intensity: effectsIntensity(this, REDUCED_INTENSITY),
      depth: 1,
    }).draw(this.sheet.equipment);
  }

  /** The gun as on the level-up screen (`GunView`), without interaction, its auras running. */
  private drawGun(): void {
    const { name, build, layout, strength } = this.sheet.gun;
    this.title(44, GUN_Y - 76, `GUN  ·  ${name.toUpperCase()}`);
    const gun = new GunView(
      this,
      getGameData(this),
      {
        y: GUN_Y,
        slotH: GUN_H,
        coreW: 84,
        muzzleW: 80,
        muzzleGap: 6,
        partGap: 18,
        gap: 6,
        maxBoxW: 110,
        margin: 80,
        screenW: GAME_WIDTH,
        fontSize: 11,
      },
      effectsIntensity(this, REDUCED_INTENSITY),
      2,
    );
    gun.draw({ gunName: name, barrel: build.barrel, muzzle: build.muzzle, layout, strength });
  }

  private title(x: number, y: number, s: string): Phaser.GameObjects.Text {
    return this.text(x, y, s, 13, Ornate.goldCss, 'bold').setLetterSpacing(2);
  }

  /** Lines one under another (`gap` px between them, wrapped at `wrap`); returns the y below the last. */
  private column(
    x: number,
    y: number,
    lines: SheetLine[],
    empty: string,
    gap: number,
    size = 15,
    wrap = 0,
  ): number {
    const all = lines.length === 0 ? (empty ? [{ text: empty, color: Ornate.creamDim }] : []) : lines;
    for (const l of all) {
      const t = this.text(x, y, l.text, size, l.color ?? Ornate.cream);
      if (wrap > 0) t.setWordWrapWidth(wrap);
      y += t.height + gap;
    }
    return y;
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
