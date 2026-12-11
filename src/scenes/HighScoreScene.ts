import Phaser from 'phaser';
import { GAME_WIDTH, SceneKeys } from '../config';
import { formatTime } from '../core/math';
import { createMenuButton } from '../ui/menuButton';
import { createScreenTitle, drawPanel, fillDiamond, Ornate, UiFonts } from '../ui/theme';
import { addValleyBackdrop } from './art/menuBackdrop';
import { getGameData } from './gameData';
import { getSave } from './meta';

const PANEL = { cy: 360, w: 960, h: 470 };
const HEADER_Y = 158;
const FIRST_ROW_Y = 198;
const ROW_H = 38;
/** Column x positions and alignment: rank, score, gun, time, result, date. */
const COLS: readonly { x: number; align: 0 | 0.5 | 1 }[] = [
  { x: 214, align: 0.5 },
  { x: 400, align: 1 },
  { x: 460, align: 0 },
  { x: 720, align: 0.5 },
  { x: 850, align: 0.5 },
  { x: 1050, align: 1 },
];
/** Gold, silver and bronze for the top three. */
const MEDALS = [0xf2c463, 0xcfd3d8, 0xc98a4a] as const;

/** Local top-10 table (T32), framed like the other screens. */
export class HighScoreScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.HighScores);
  }

  create(): void {
    const data = getGameData(this);
    const scores = getSave(this).state.highScores;
    const cx = GAME_WIDTH / 2;
    addValleyBackdrop(this, 0.62);
    createScreenTitle(this, cx, 62, 'High Scores', 36);
    const g = this.add.graphics();
    drawPanel(g, cx, PANEL.cy, PANEL.w, PANEL.h);
    const text = (x: number, y: number, s: string, size: number, color: string, style = 'normal') =>
      this.add.text(x, y, s, { fontFamily: UiFonts.display, fontSize: `${size}px`, color, fontStyle: style });

    if (scores.length === 0) {
      text(cx, PANEL.cy - 20, 'No runs yet.', 28, Ornate.cream, 'bold').setOrigin(0.5);
      text(cx, PANEL.cy + 20, 'Go take the tower back.', 18, Ornate.creamDim, 'italic').setOrigin(0.5);
    } else {
      ['Rank', 'Score', 'Gun', 'Time', 'Result', 'Date'].forEach((h, i) =>
        text(COLS[i]!.x, HEADER_Y, h.toUpperCase(), 13, Ornate.goldCss, 'bold')
          .setOrigin(COLS[i]!.align, 0.5)
          .setLetterSpacing(2),
      );
      g.fillStyle(Ornate.gold, 0.5).fillRect(cx - PANEL.w / 2 + 40, HEADER_Y + 16, PANEL.w - 80, 1);
    }

    scores.forEach((s, i) => {
      const y = FIRST_ROW_Y + i * ROW_H;
      const left = cx - PANEL.w / 2 + 30;
      if (i === 0) {
        // The best run glows.
        g.fillStyle(Ornate.gold, 0.12).fillRoundedRect(left, y - ROW_H / 2 + 2, PANEL.w - 60, ROW_H - 4, 6);
        g.lineStyle(1, Ornate.gold, 0.6).strokeRoundedRect(
          left,
          y - ROW_H / 2 + 2,
          PANEL.w - 60,
          ROW_H - 4,
          6,
        );
      } else if (i % 2 === 0) {
        g.fillStyle(0xffffff, 0.03).fillRoundedRect(left, y - ROW_H / 2 + 2, PANEL.w - 60, ROW_H - 4, 6);
      }
      // Rank: a diamond, coloured for the top three.
      const medal = MEDALS[i];
      g.fillStyle(medal ?? 0x2e2318, 1);
      fillDiamond(g, COLS[0]!.x, y, 15);
      g.lineStyle(1, medal ? 0xffffff : Ornate.goldDark, medal ? 0.5 : 1);
      g.strokePoints(
        [
          new Phaser.Math.Vector2(COLS[0]!.x, y - 15),
          new Phaser.Math.Vector2(COLS[0]!.x + 15, y),
          new Phaser.Math.Vector2(COLS[0]!.x, y + 15),
          new Phaser.Math.Vector2(COLS[0]!.x - 15, y),
        ],
        true,
      );
      text(COLS[0]!.x, y + 1, `${i + 1}`, 14, medal ? '#2a160c' : Ornate.cream, 'bold').setOrigin(0.5);

      const gun = data.guns.find((d) => d.id === s.gun)?.name ?? s.gun;
      const win = s.result === 'victory';
      const cells: [string, number, string, string][] = [
        [s.score.toLocaleString('en-US'), 20, i === 0 ? Ornate.goldCss : Ornate.cream, 'bold'],
        [gun, 17, Ornate.cream, 'normal'],
        [formatTime(s.timeSec), 17, Ornate.cream, 'normal'],
        [win ? 'Victory' : 'Defeat', 16, win ? '#9bd88a' : '#d98a7a', 'bold'],
        [s.date, 15, Ornate.creamDim, 'normal'],
      ];
      cells.forEach(([v, size, color, style], c) =>
        text(COLS[c + 1]!.x, y, v, size, color, style).setOrigin(COLS[c + 1]!.align, 0.5),
      );
    });

    createMenuButton(this, cx, 652, 'Back', () => this.scene.start(SceneKeys.Menu), {
      width: 240,
      height: 46,
      fontSize: 18,
      hint: 'Esc',
    });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start(SceneKeys.Menu));
    this.cameras.main.fadeIn(250, 10, 6, 8);
  }
}
