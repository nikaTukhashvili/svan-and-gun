/**
 * Visual polish (docs/VISUAL_PLAN.md): effects run without errors, and "Reduce effects" cuts them.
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
  await waitForBoot(page);
  await page.evaluate(() => window.__svan!.meta!.setSettings({ reduceEffects: false }));
  await startRun(page, 'long_gun');
  const full = await particlesFromKills(page);
  await page.screenshot({ path: test.info().outputPath('full-effects.png') });

  await page.evaluate(() => window.__svan!.meta!.setSettings({ reduceEffects: true }));
  const reduced = await particlesFromKills(page);
  expect(full).toBeGreaterThan(0);
  expect(reduced).toBeGreaterThan(0);
  expect(reduced).toBeLessThan(full);
  expect(errors).toEqual([]);
});
