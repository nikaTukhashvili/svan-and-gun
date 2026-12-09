/**
 * M1: arena, movement, aim and shooting, ammo and reload, the three cores, player HP.
 * Uses real keyboard and mouse input; numbers have slack for headless frame timing.
 */
import { expect, test } from '@playwright/test';
import { gamePoint, holdKey, runState, startRun, trackErrors, waitGameTime } from './helpers';

test('WASD moves the player', async ({ page }) => {
  const errors = trackErrors(page);
  await startRun(page, 'long_gun');
  const before = await runState(page);
  await holdKey(page, 'd', 600);
  const after = await runState(page);
  // 5 units/s for 0.6 s = 3 units; allow for frame timing.
  expect(after.x - before.x).toBeGreaterThan(1.5);
  expect(Math.abs(after.y - before.y)).toBeLessThan(0.2);
  expect(errors).toEqual([]);
});

test('Space dashes the way the player walks, ignores hits, then waits for its cooldown', async ({ page }) => {
  const errors = trackErrors(page);
  await startRun(page, 'long_gun');
  const before = await runState(page);
  expect(before.dashReady).toBe(true);
  await page.keyboard.down('d');
  // While the dash runs (0.18 s), a hit does nothing. The page polls every animation frame and
  // hits the player in the same frame it sees the dash, so no Playwright round trip sits between.
  // The poll is installed (and awaited) before Space is pressed: key events and evaluate calls
  // reach the page by different routes, so a busy page could see the dash before the poll.
  await page.evaluate(() => {
    const w = window as unknown as { __dashHit: Promise<number> };
    w.__dashHit = new Promise<number>((resolve) => {
      const tick = () => {
        const run = window.__svan!.run!;
        if (run.state().dashing) resolve(run.damagePlayer(10));
        else requestAnimationFrame(tick);
      };
      tick();
    });
  });
  await page.keyboard.press('Space');
  const taken = await page.evaluate(() => (window as unknown as { __dashHit: Promise<number> }).__dashHit);
  await waitGameTime(page, 0.3);
  await page.keyboard.up('d');
  const after = await runState(page);
  expect(taken).toBe(0);
  expect(after.hp).toBe(before.hp);
  // Walking alone covers ~1.5 units in 0.3 s; the dash adds 3.5 (config.json > dash).
  expect(after.x - before.x).toBeGreaterThan(3);
  expect(after.dashing).toBe(false);
  expect(after.dashReady).toBe(false); // 2.5 s cooldown

  // A second press during the cooldown does nothing.
  await page.keyboard.press('Space');
  await waitGameTime(page, 0.1);
  expect((await runState(page)).dashing).toBe(false);
  await page.waitForFunction(() => window.__svan!.run!.state().dashReady, null, { timeout: 15_000 });
  expect(errors).toEqual([]);
});

test('obstacles block movement: walking north stops at the tower', async ({ page }) => {
  await startRun(page, 'long_gun');
  // Start (80, 58); the tower is a circle at (80, 45) with radius 2.5, the player radius is 0.45.
  await holdKey(page, 'w', 3000);
  const s = await runState(page);
  expect(s.y).toBeLessThan(52); // it did walk
  expect(s.y).toBeGreaterThan(45 + 2.5 + 0.45 - 0.15); // but not into the tower
  await page.screenshot({ path: test.info().outputPath('at-tower.png') });
});

for (const gun of ['long_gun', 'double_barrel', 'scrap_smg'] as const) {
  test(`${gun}: holding the mouse shoots and uses ammo`, async ({ page }) => {
    const errors = trackErrors(page);
    await startRun(page, gun);
    const aim = await gamePoint(page, 1100, 360); // to the right of the player
    await page.mouse.move(aim.x, aim.y);
    await page.mouse.down();
    // Double Barrel pellets live ~0.23 s, so poll rather than sample once.
    await page.waitForFunction(() => window.__svan!.run!.state().bulletsActive > 0, null, { timeout: 2_000 });
    await page.waitForTimeout(1000);
    await page.mouse.up();
    const end = await runState(page);

    expect(end.ammo < end.magSize || end.reloading, 'ammo used').toBe(true);
    expect(errors).toEqual([]);
  });
}

test('Double Barrel empties both barrels, then reloads automatically', async ({ page }) => {
  await startRun(page, 'double_barrel');
  const aim = await gamePoint(page, 1100, 360);
  await page.mouse.move(aim.x, aim.y);
  await page.mouse.down();
  // Wait on game state, not wall time: on a slow (software-rendered) browser the game clock runs
  // behind real time.
  await page.waitForFunction(() => window.__svan!.run!.state().ammo === 0, null, { timeout: 5000 });
  await page.mouse.up();
  const s = await runState(page);
  expect(s.ammo).toBe(0);
  expect(s.reloading).toBe(true);
  await page.waitForFunction(() => window.__svan!.run!.state().ammo === 2, null, { timeout: 8000 }); // 1.6 s reload
});

test('R reloads a partly used magazine', async ({ page }) => {
  await startRun(page, 'scrap_smg');
  const aim = await gamePoint(page, 1100, 360);
  await page.mouse.move(aim.x, aim.y);
  await page.mouse.down();
  await page.waitForTimeout(400);
  await page.mouse.up();
  expect((await runState(page)).ammo).toBeLessThan(30);
  await page.keyboard.press('r');
  expect((await runState(page)).reloading).toBe(true);
  await page.waitForFunction(() => !window.__svan!.run!.state().reloading, null, { timeout: 8000 }); // 1.8 s reload
  const s = await runState(page);
  expect(s.reloading).toBe(false);
  expect(s.ammo).toBe(30);
});

test('hits respect invulnerability, and 0 HP ends the run', async ({ page }) => {
  const errors = trackErrors(page);
  await startRun(page, 'long_gun');

  const taken = await page.evaluate(() => [
    window.__svan!.run!.damagePlayer(10),
    window.__svan!.run!.damagePlayer(10),
  ]);
  expect(taken).toEqual([10, 0]); // the second hit lands inside the 0.5 s window
  expect((await runState(page)).hp).toBe(90);

  // The window is game time: wait for it to end, not for wall time.
  const vulnerable = () =>
    page.waitForFunction(() => !window.__svan!.run!.state().invulnerable, null, { timeout: 10_000 });
  await vulnerable();
  await page.evaluate(() => window.__svan!.run!.damagePlayer(10));
  expect((await runState(page)).hp).toBe(80);

  await vulnerable();
  await page.evaluate(() => window.__svan!.run!.damagePlayer(500));
  const s = await runState(page);
  expect(s).toMatchObject({ hp: 0, ended: true, result: 'defeat' });

  await page.waitForFunction(() => window.__svan!.activeScenes().includes('results'), null, {
    timeout: 4_000,
  });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__svan!.activeScenes().includes('menu'));
  expect(errors).toEqual([]);
});
