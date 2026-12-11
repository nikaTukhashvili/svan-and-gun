import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { TextureKeys } from '../scenes/placeholderTextures';
import { Ornate, UiFonts } from './theme';

/**
 * The silver balance in a framed plate with its coin, top right (menu, market, gun select).
 * Returns the amount text, to update it and pop it after a buy.
 */
export function createSilverPlate(scene: Phaser.Scene, silver: number): Phaser.GameObjects.Text {
  const w = 168;
  const h = 44;
  const x = GAME_WIDTH - 20 - w;
  const y = 20;
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.4).fillRoundedRect(x + 3, y + 4, w, h, 10);
  g.fillStyle(Ornate.plate, 0.92).fillRoundedRect(x, y, w, h, 10);
  g.lineStyle(2, Ornate.goldDark, 1).strokeRoundedRect(x, y, w, h, 10);
  scene.add.image(x + 26, y + h / 2, TextureKeys.silver).setScale(1.3);
  scene.add
    .text(x + 48, y + h / 2 + 1, 'silver', {
      fontFamily: UiFonts.display,
      fontSize: '14px',
      color: Ornate.creamDim,
    })
    .setOrigin(0, 0.5);
  return scene.add
    .text(x + w - 16, y + h / 2 + 1, `${silver}`, {
      fontFamily: UiFonts.display,
      fontSize: '22px',
      fontStyle: 'bold',
      color: Ornate.goldCss,
    })
    .setOrigin(1, 0.5);
}
