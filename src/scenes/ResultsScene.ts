import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SceneKeys } from '../config';
import { formatTime } from '../core/math';
import { RNG } from '../core/rng';
import { getById } from '../data/registry';
import type { RunBuild } from '../systems/build';
import type { DamageShare } from '../systems/damageLog';
import { computeScore, computeSilver, type RunSummary } from '../systems/score';
import { muzzleLabel, slotLabel } from '../ui/cardText';
import { damageRows } from '../ui/damageText';
import { createMenuButton } from '../ui/menuButton';
import { drawOrnament, drawPanel, Ornate, styleTitle, UiFonts } from '../ui/theme';
import { drawGunProfile } from './art/gunArt';
import { addValleyBackdrop } from './art/menuBackdrop';
import { getGameData } from './gameData';
import { TextureKeys } from './placeholderTextures';

export interface ResultsData {
  summary: RunSummary;
  gunId: string;
  level: number;
  build: RunBuild;
  /** Damage per source, biggest first (empty if nothing was hit). */
  damage: DamageShare[];
}

/** Hook for the save system (T29): called once with the run's score and silver. */
export type RunRecorder = (r: { data: ResultsData; score: number; silver: number }) => { newBest: boolean };

let recorder: RunRecorder | null = null;
export function setRunRecorder(fn: RunRecorder | null): void {
  recorder = fn;
}

const PANEL_Y = 398;
const PANEL_H = 380;
const BUTTON_Y = 652;
/** How long the score counts up. */
const COUNT_MS = 900;

/**
 * Victory or defeat, score, stats, the final gun and silver earned (T28), framed like the menus:
 * the valley behind (darker and redder after a defeat), the outcome in gold, the score counting
 * up, and three panels: the run with the silver, the final gun, and where the damage came from.
 */
export class ResultsScene extends Phaser.Scene {
  private results!: ResultsData;

  constructor() {
    super(SceneKeys.Results);
  }

  init(data: ResultsData): void {
    this.results = data;
  }

  create(): void {
    const gd = getGameData(this);
    const { summary, gunId, level, build } = this.results;
    const score = computeScore(gd.config.score, summary);
    const silver = computeSilver(gd.config.silver, gd.drops, summary);
    const { newBest } = recorder?.({ data: this.results, score, silver: silver.total }) ?? { newBest: false };
    const victory = summary.result === 'victory';
    const cx = GAME_WIDTH / 2;
    const text = (x: number, y: number, s: string, size: number, color: string, style = 'normal') =>
      this.add.text(x, y, s, { fontFamily: UiFonts.display, fontSize: `${size}px`, color, fontStyle: style });

    addValleyBackdrop(this, victory ? 0.5 : 0.66);
    if (!victory) this.add.rectangle(cx, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x3a0808, 0.25);

    const title = text(cx, 62, victory ? 'Tower Retaken' : 'The Svan Has Fallen', 48, Ornate.cream, 'bold')
      .setOrigin(0.5)
      .setLetterSpacing(3);
    if (victory) styleTitle(title, 6);
    else title.setColor('#e8907a').setStroke('#1a0606', 6).setShadow(0, 4, '#000000', 6, true, true);
    drawOrnament(this.add.graphics(), cx, 106, 220);

    // The score counts up.
    text(cx, 134, 'SCORE', 13, Ornate.creamDim, 'bold').setOrigin(0.5).setLetterSpacing(3);
    const scoreText = styleTitle(text(cx, 168, '0', 40, Ornate.cream, 'bold').setOrigin(0.5));
    const counter = { v: 0 };
    this.tweens.add({
      targets: counter,
      v: score,
      duration: COUNT_MS,
      ease: 'Cubic.easeOut',
      onUpdate: () => scoreText.setText(Math.round(counter.v).toLocaleString('en-US')),
      onComplete: () => scoreText.setText(score.toLocaleString('en-US')),
    });
    if (newBest) {
      const tag = this.add.container(cx + 170, 168);
      const g = this.add.graphics();
      g.fillStyle(Ornate.gold, 1).fillRoundedRect(-58, -14, 116, 28, 14);
      g.lineStyle(1, Ornate.goldLight, 1).strokeRoundedRect(-58, -14, 116, 28, 14);
      tag.add([g, text(0, 1, 'NEW BEST', 14, '#2a160c', 'bold').setOrigin(0.5).setLetterSpacing(2)]);
      tag.setScale(0);
      this.tweens.add({ targets: tag, scale: 1, delay: COUNT_MS, duration: 260, ease: 'Back.easeOut' });
    }

    const panels = this.add.graphics();
    const columns = [
      { x: 250, w: 380 },
      { x: 640, w: 380 },
      { x: 1030, w: 380 },
    ] as const;
    for (const c of columns) drawPanel(panels, c.x, PANEL_Y, c.w, PANEL_H);
    const top = PANEL_Y - PANEL_H / 2;
    const heading = (x: number, y: number, s: string) =>
      text(x, y, s.toUpperCase(), 14, Ornate.goldCss, 'bold').setOrigin(0.5).setLetterSpacing(3);
    /** Label left, value right, within a panel. */
    const row = (
      c: { x: number; w: number },
      y: number,
      label: string,
      value: string,
      color: string = Ornate.cream,
    ) => {
      text(c.x - c.w / 2 + 30, y, label, 16, Ornate.creamDim).setOrigin(0, 0.5);
      text(c.x + c.w / 2 - 30, y, value, 17, color, 'bold').setOrigin(1, 0.5);
    };

    // The run, then the silver it earned.
    const [run, gunCol, dmgCol] = columns;
    heading(run.x, top + 30, 'The run');
    const runRows: [string, string][] = [
      ['Time survived', formatTime(summary.timeSec)],
      ['Kills', `${summary.kills}`],
      ['Elites', `${summary.eliteKills}`],
      ['Boss', summary.bossKilled ? 'Slain' : '—'],
      ['Level reached', `${level}`],
    ];
    runRows.forEach(([l, v], i) => row(run, top + 64 + i * 27, l, v));
    heading(run.x, top + 214, 'Silver earned');
    const silverRows: [string, number][] = [
      ['Picked up', silver.picked],
      [`Kills (1 per ${gd.config.silver.perKills})`, silver.fromKills],
      ['Victory bonus', silver.victory],
      ['Boss drop', silver.boss],
    ];
    silverRows.forEach(([l, v], i) => row(run, top + 246 + i * 24, l, `${v}`));
    panels.fillStyle(Ornate.gold, 0.5).fillRect(run.x - run.w / 2 + 30, top + 340, run.w - 60, 1);
    text(run.x - run.w / 2 + 30, top + 358, 'Total', 17, Ornate.cream, 'bold').setOrigin(0, 0.5);
    const total = text(
      run.x + run.w / 2 - 30,
      top + 358,
      `${silver.total}`,
      20,
      Ornate.goldCss,
      'bold',
    ).setOrigin(1, 0.5);
    this.add.image(total.x - total.width - 16, top + 358, TextureKeys.silver).setScale(1.2);

    // The final gun: drawn, named, and what sits in it.
    const gun = getById(gd.guns, gunId, 'gun');
    heading(gunCol.x, top + 30, 'Final gun');
    drawGunProfile(panels, gunId, gunCol.x, top + 82, 0.95);
    text(gunCol.x, top + 140, gun.name, 22, Ornate.cream, 'bold').setOrigin(0.5);
    const slots = [
      ...build.barrel.map((s, i) => ({ k: `Barrel ${i + 1}`, v: slotLabel(gd, s), on: s !== null })),
      ...(build.muzzle ?? []).map((m, i) => ({
        k: `Muzzle ${i + 1}`,
        v: muzzleLabel(gd, m),
        on: m !== null,
      })),
    ];
    const step = Math.min(22, 200 / Math.max(1, slots.length));
    slots.forEach((s, i) => {
      const y = top + 172 + i * step;
      text(gunCol.x - gunCol.w / 2 + 30, y, s.k, 14, Ornate.creamDim).setOrigin(0, 0.5);
      text(
        gunCol.x + gunCol.w / 2 - 30,
        y,
        s.v,
        14,
        s.on ? Ornate.cream : '#6e5e48',
        s.on ? 'bold' : 'normal',
      ).setOrigin(1, 0.5);
    });

    // Damage: a bar per source.
    heading(dmgCol.x, top + 30, 'Damage');
    const rows = damageRows(this.results.damage ?? [], gun.name);
    if (rows.length === 0)
      text(dmgCol.x, PANEL_Y, 'No damage dealt', 16, Ornate.creamDim, 'italic').setOrigin(0.5);
    const barW = dmgCol.w - 60;
    rows.forEach((r, i) => {
      const y = top + 70 + i * 48;
      const x0 = dmgCol.x - barW / 2;
      text(x0, y, r.label, 15, Ornate.cream).setOrigin(0, 0.5);
      text(x0 + barW, y, `${Math.round(r.share * 100)}%`, 15, Ornate.goldCss, 'bold').setOrigin(1, 0.5);
      panels.fillStyle(0x3a2c20, 1).fillRoundedRect(x0, y + 13, barW, 8, 4);
      const fill = this.add.graphics();
      fill
        .fillStyle(i === 0 ? Ornate.gold : 0xb8894a, 1)
        .fillRoundedRect(0, 0, Math.max(8, barW * r.share), 8, 4);
      fill.setPosition(x0, y + 13).setScale(0, 1);
      this.tweens.add({
        targets: fill,
        scaleX: 1,
        delay: 200 + i * 80,
        duration: 500,
        ease: 'Cubic.easeOut',
      });
    });

    createMenuButton(
      this,
      cx - 160,
      BUTTON_Y,
      'Retry',
      () => this.scene.start(SceneKeys.Game, { gunId, seed: RNG.randomSeed() }),
      { width: 260, height: 46, fontSize: 18 },
    );
    createMenuButton(this, cx + 160, BUTTON_Y, 'Main menu', () => this.scene.start(SceneKeys.Menu), {
      width: 260,
      height: 46,
      fontSize: 18,
      hint: 'Enter',
    });
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start(SceneKeys.Menu));
    this.cameras.main.fadeIn(400, 10, 6, 8);
  }
}
