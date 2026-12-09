/**
 * Visual polish (docs/VISUAL_PLAN.md): effects run without errors, and "Reduce effects" cuts them.
 * The only spec that boots with the full look (the others use `?lite`, see helpers.ts).
 */
import { expect, test, type Page } from '@playwright/test';
import { runState, startRun, trackErrors, waitForBoot } from './helpers';

/** Kill a ring of enemies and return how many particles that emitted. */
async function particlesFromKills(page: Page): Promise<number> {
  const before = (await runState(page)).particlesEmitted;
  await page.evaluate(() => {
    const run = window.__svan!.run!;
    run.setGodMode(true);
    run.spawnEnemies('kaji', 10, { radius: 6 });
  });
  await page.waitForFunction(() => window.__svan!.run!.state().enemiesAlive >= 10);
  await page.evaluate(() => window.__svan!.run!.killAll());
  return (await runState(page)).particlesEmitted - before;
}

test('kills burst into particles; "Reduce effects" emits about half as many', async ({ page }) => {
  const errors = trackErrors(page);
  await waitForBoot(page, { full: true });
  await page.evaluate(() => window.__svan!.meta!.setSettings({ reduceEffects: false }));
  await startRun(page, 'long_gun', 1, { full: true });
  const full = await particlesFromKills(page);
  await page.screenshot({ path: test.info().outputPath('full-effects.png') });

  await page.evaluate(() => window.__svan!.meta!.setSettings({ reduceEffects: true }));
  const reduced = await particlesFromKills(page);
  expect(full).toBeGreaterThan(0);
  expect(reduced).toBeGreaterThan(0);
  expect(reduced).toBeLessThan(full);
  expect(errors).toEqual([]);
});

test('every creature and the boss spawn with their art, without errors', async ({ page }) => {
  const errors = trackErrors(page);
  await startRun(page, 'long_gun', 1, { full: true });
  await page.evaluate(() => {
    const run = window.__svan!.run!;
    run.setGodMode(true);
    run.killAll();
    run.spawnEnemies('kaji', 3, { radius: 3 });
    run.spawnEnemies('ali', 3, { radius: 4.5 });
    run.spawnEnemies('ochopintre', 3, { radius: 6 });
    run.spawnEnemies('rokapi', 3, { radius: 7.5 });
    run.spawnEnemies('devi_brute', 2, { radius: 9, elite: true });
  });
  await page.waitForTimeout(600); // spawn-in finished, creatures moving
  await page.screenshot({ path: test.info().outputPath('creatures.png') });
  const types = await page.evaluate(() => window.__svan!.run!.enemies().map((e) => e.type));
  for (const t of ['kaji', 'ali', 'ochopintre', 'rokapi', 'devi_brute']) expect(types).toContain(t);

  await page.evaluate(() => {
    window.__svan!.run!.killAll();
    window.__svan!.run!.spawnBoss();
  });
  await page.waitForFunction(() => window.__svan!.run!.boss() !== null);
  await page.waitForTimeout(800);
  await page.screenshot({ path: test.info().outputPath('boss.png') });
  expect(errors).toEqual([]);
});
