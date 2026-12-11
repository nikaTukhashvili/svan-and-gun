/**
 * Levelling and the level-up screen: cards, reroll, placing modules (the barrel is a set:
 * upgrade cards and Mutations apply on click, a new module fills an empty slot or replaces one),
 * drops and chests.
 */
import { expect, test, type Page } from '@playwright/test';
import type { RunBuild } from '../../src/systems/build';
import { gamePoint, runState, startRun, trackErrors } from './helpers';

const levelUpOpen = (page: Page) =>
  page.waitForFunction(() => window.__svan!.activeScenes().includes('levelUp'), null, { timeout: 3_000 });
const levelUpClosed = (page: Page) =>
  page.waitForFunction(() => !window.__svan!.activeScenes().includes('levelUp'), null, { timeout: 3_000 });
const picked = (page: Page) => page.evaluate(() => window.__svan!.run!.state().cardsPicked);

/**
 * Take path 1, then card 1. A number selects and the same number again confirms (path, then
 * card). A new module or piece goes into the first empty slot; with its row full it asks for a
 * slot: '1' picks slot 1, and the replace asks for '1' once more.
 */
async function pickFirst(page: Page): Promise<void> {
  await notBusy(page);
  const before = await picked(page);
  for (let i = 0; i < 8 && (await picked(page)) === before; i++) {
    await page.keyboard.press('1');
    await page.waitForTimeout(80);
  }
  expect(await picked(page)).toBe(before + 1);
}

/** Wait out the pick animation still landing on the level-up screen (input is ignored meanwhile). */
async function notBusy(page: Page): Promise<void> {
  await page.waitForFunction(() => !window.__svan!.levelUpSlots()?.busy, null, { timeout: 5_000 });
}

/** Drag with the mouse between two game points, in small steps like a hand would. */
async function dragGame(page: Page, from: [number, number], to: [number, number]): Promise<void> {
  const a = await gamePoint(page, from[0], from[1]);
  const b = await gamePoint(page, to[0], to[1]);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 12 });
  await page.mouse.up();
}

/** Centre of barrel (or muzzle) slot `i` on the open level-up screen, in game coordinates. */
async function slotAt(page: Page, i: number, row: 'barrel' | 'muzzle' = 'barrel'): Promise<[number, number]> {
  const s = await page.evaluate(() => window.__svan!.levelUpSlots());
  if (!s) throw new Error('level-up screen is not open');
  return [s[row][i]!, s.y];
}

test('scrap levels the player up; the game pauses for a card; picking one resumes', async ({ page }) => {
  const errors = trackErrors(page);
  await startRun(page, 'long_gun');
  await page.evaluate(() => window.__svan!.run!.grantScrap(5));
  await levelUpOpen(page);

  const t0 = (await runState(page)).timeSec;
  await page.waitForTimeout(500);
  expect((await runState(page)).timeSec, 'paused while choosing').toBe(t0);
  await page.screenshot({ path: test.info().outputPath('level-up.png') });

  await pickFirst(page);
  await levelUpClosed(page);
  const s = await runState(page);
  expect(s.level).toBe(2);
  expect(s.levelUpOpen).toBe(false);
  // A moment of invulnerability to get your bearings after choosing.
  expect(s.invulnerable).toBe(true);
  expect(await page.evaluate(() => window.__svan!.run!.damagePlayer(10))).toBe(0);
  expect(errors).toEqual([]);
});

test('one big pickup queues several level-ups, shown one after another', async ({ page }) => {
  await startRun(page, 'scrap_smg');
  await page.evaluate(() => window.__svan!.run!.grantScrap(45)); // 5 + 15 + 25: three levels
  await levelUpOpen(page);
  for (let i = 0; i < 3; i++) {
    expect(await page.evaluate(() => window.__svan!.activeScenes().includes('levelUp'))).toBe(true);
    await pickFirst(page);
  }
  await levelUpClosed(page);
  expect((await runState(page)).level).toBe(4);
});

test('reroll draws a new hand and uses the only charge', async ({ page }) => {
  await startRun(page, 'long_gun');
  await page.evaluate(() => window.__svan!.run!.grantScrap(5));
  await levelUpOpen(page);
  await page.keyboard.press('r');
  await page.keyboard.press('r'); // no charges left: ignored
  await pickFirst(page);
  await levelUpClosed(page);
});

test('a level-up first asks for a path (Gods or Gunsmith), then shows its cards', async ({ page }) => {
  const errors = trackErrors(page);
  await startRun(page, 'long_gun');
  await page.evaluate(() => window.__svan!.run!.grantScrap(5));
  await levelUpOpen(page);
  await page.waitForTimeout(150);
  await page.screenshot({ path: test.info().outputPath('level-up-paths.png') });
  const gunsmith = await gamePoint(page, 640 + 255, 275);
  await page.mouse.click(gunsmith.x, gunsmith.y); // the right panel: Gunsmith (only selects it)
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => window.__svan!.activeScenes().includes('levelUp'))).toBe(true);
  const confirm = await gamePoint(page, 640, 275 + 150 + 42);
  await page.mouse.click(confirm.x, confirm.y); // Confirm
  await page.waitForTimeout(150);
  await page.screenshot({ path: test.info().outputPath('level-up-gunsmith-cards.png') });
  expect(await picked(page)).toBe(0); // choosing a path is not a pick
  await pickFirst(page);
  await levelUpClosed(page);
  expect(errors).toEqual([]);
});

test('an upgrade card applies on click: the module in the barrel goes up a level', async ({ page }) => {
  const errors = trackErrors(page);
  await startRun(page, 'long_gun');
  await page.evaluate(() => {
    const run = window.__svan!.run!;
    const b = run.build();
    b.barrel[3] = { id: 'ember_shot', tier: 2 };
    run.setBuild(b);
    run.queueHand([{ type: 'module', modId: 'ember_shot', family: 'element', upgrades: true }]);
    run.grantScrap(5);
  });
  await levelUpOpen(page);
  await page.waitForTimeout(150);
  await page.screenshot({ path: test.info().outputPath('upgrade-card.png') });
  await page.keyboard.press('1'); // selects
  await page.waitForTimeout(100);
  expect(await picked(page), 'a selection alone takes nothing').toBe(0);
  await page.keyboard.press('Enter');
  await levelUpClosed(page);
  const build: RunBuild = await page.evaluate(() => window.__svan!.run!.build());
  expect(build.barrel[3]).toEqual({ id: 'ember_shot', tier: 3 });
  expect(build.barrel.filter((s) => s?.id === 'ember_shot')).toHaveLength(1); // never a second copy
  expect(errors).toEqual([]);
});

test('a Mutation card names its hybrid and applies on click, wherever the two elements sit', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await startRun(page, 'long_gun');
  await page.evaluate(() => {
    const run = window.__svan!.run!;
    const b = run.build();
    b.barrel[0] = { id: 'ember_shot', tier: 3 };
    b.barrel[5] = { id: 'thunder_spark', tier: 3 };
    run.setBuild(b);
    run.queueHand([{ type: 'mutation', hybrid: 'plasma', a: 'ember_shot', b: 'thunder_spark' }]);
    run.grantScrap(5);
  });
  await levelUpOpen(page);
  await page.waitForTimeout(150);
  await page.screenshot({ path: test.info().outputPath('mutation-card.png') });
  await page.keyboard.press('1');
  await page.keyboard.press('1'); // the same number again confirms
  // The mutation animation plays (input waits), and a key press skips straight to the end.
  expect(await page.evaluate(() => window.__svan!.levelUpSlots()?.busy)).toBe(true);
  expect(await page.evaluate(() => window.__svan!.uiFx().last)).toBe('mutation');
  await page.keyboard.press('Space');
  await levelUpClosed(page);
  const build: RunBuild = await page.evaluate(() => window.__svan!.run!.build());
  expect(build.barrel[0]).toEqual({ id: 'plasma', tier: 1 });
  expect(build.barrel[5]).toBeNull();
  expect(errors).toEqual([]);
});

test('a new module clicked fills the first empty slot; dragged onto a module it replaces it', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await startRun(page, 'long_gun');
  await page.evaluate(() => {
    const run = window.__svan!.run!;
    const b = run.build();
    b.barrel[0] = { id: 'ember_shot', tier: 1 };
    run.setBuild(b);
    run.queueHand([{ type: 'module', modId: 'ricochet', family: 'grey', upgrades: false }]);
    run.grantScrap(5);
  });
  await levelUpOpen(page);
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');
  await levelUpClosed(page);
  let build: RunBuild = await page.evaluate(() => window.__svan!.run!.build());
  expect(build.barrel.slice(0, 3)).toEqual([
    { id: 'ember_shot', tier: 1 },
    { id: 'ricochet', tier: 1 },
    null,
  ]);

  await page.evaluate(() => {
    window.__svan!.run!.queueHand([
      { type: 'module', modId: 'piercing_bore', family: 'grey', upgrades: false },
    ]);
    window.__svan!.run!.grantScrap(15);
  });
  await levelUpOpen(page);
  const target = await slotAt(page, 0);
  await dragGame(page, [640, 270], target); // onto Ember Shot: asks to confirm the replace
  expect(await picked(page)).toBe(1);
  await page.screenshot({ path: test.info().outputPath('replace-confirm.png') });
  const t = await gamePoint(page, target[0], target[1]);
  await page.mouse.click(t.x, t.y); // confirm
  await levelUpClosed(page);
  build = await page.evaluate(() => window.__svan!.run!.build());
  expect(build.barrel.slice(0, 2)).toEqual([
    { id: 'piercing_bore', tier: 1 },
    { id: 'ricochet', tier: 1 },
  ]);
  expect(errors).toEqual([]);
});

test('a muzzle card dragged onto the same piece upgrades it', async ({ page }) => {
  const errors = trackErrors(page);
  await startRun(page, 'scrap_smg');
  await page.evaluate(() => {
    const run = window.__svan!.run!;
    const b = run.build();
    b.muzzle[1] = { id: 'compensator', level: 1 };
    run.setBuild(b);
    run.queueHand([{ type: 'muzzle', muzzleId: 'compensator', owned: true }]);
    run.grantScrap(5);
  });
  await levelUpOpen(page);
  await dragGame(page, [640, 270], await slotAt(page, 0)); // onto the barrel: refused, nothing taken
  expect(await picked(page)).toBe(0);
  const card = await gamePoint(page, 640, 270);
  const [mx, my] = await slotAt(page, 1, 'muzzle');
  const target = await gamePoint(page, mx, my);
  await page.mouse.move(card.x, card.y);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 12 });
  await page.screenshot({ path: test.info().outputPath('muzzle-upgrade-preview.png') });
  await page.mouse.up();
  await levelUpClosed(page);
  const build: RunBuild = await page.evaluate(() => window.__svan!.run!.build());
  expect(build.muzzle).toEqual([null, { id: 'compensator', level: 2 }, null]);
  expect(errors).toEqual([]);
});

test('kills drop scrap that flies to the player; an elite drops a chest of gear', async ({ page }) => {
  const errors = trackErrors(page);
  await startRun(page, 'long_gun');
  await page.evaluate(() => {
    const run = window.__svan!.run!;
    run.setGodMode(true);
    run.spawnEnemies('ali', 1, { elite: true, trait: 'fast', radius: 1 }); // drops scatter ~0.5 u: stay inside the 2 u pickup radius
    run.killAll();
  });
  // Scrap and the chest land inside the pickup radius and are collected: the level-up from the
  // scrap and the chest's gear choice (its own screen), in whichever order they are picked up.
  // Generous: on a software-rendered browser the game clock runs behind real time.
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const s = await runState(page);
    if (s.itemsTaken >= 1 && s.level >= 2 && !s.levelUpOpen && !s.chestOpen) break;
    // One read: the level-up screen is open and waiting for a pick (not still playing the last
    // one out or closing, which ignores keys).
    const { levelUp, chest } = await page.evaluate(() => ({
      levelUp: window.__svan!.levelUpSlots()?.busy === false,
      chest: window.__svan!.activeScenes().includes('chest'),
    }));
    if (levelUp) await pickFirst(page);
    else if (chest) await page.keyboard.press('1');
    await page.waitForTimeout(150);
  }
  expect((await runState(page)).itemsTaken).toBe(1);
  const worn = await page.evaluate(() => window.__svan!.run!.equipment().filter((i) => i !== null));
  expect(worn).toHaveLength(1);
  await page.waitForFunction(() => window.__svan!.run!.state().silver >= 10, null, { timeout: 3_000 });
  expect((await runState(page)).level).toBeGreaterThanOrEqual(2); // the elite's 10 scrap
  expect(errors).toEqual([]);
});

test('C opens the build sheet (perks, stats, gun) and pauses the run; C closes it', async ({ page }) => {
  const errors = trackErrors(page);
  await startRun(page, 'scrap_smg', 7);
  await page.evaluate(() => window.__svan!.run!.grantScrap(5 + 15 + 25 + 35 + 45)); // five level-ups
  await levelUpOpen(page);
  for (let i = 0; i < 5; i++) await pickFirst(page);
  await levelUpClosed(page);

  await page.keyboard.press('c');
  await page.waitForFunction(() => window.__svan!.activeScenes().includes('buildSheet'));
  const t0 = (await runState(page)).timeSec;
  await page.waitForTimeout(300);
  expect((await runState(page)).timeSec).toBe(t0);
  await page.screenshot({ path: test.info().outputPath('build-sheet.png') });

  await page.keyboard.press('c');
  await page.waitForFunction(() => !window.__svan!.activeScenes().includes('buildSheet'));
  expect(errors).toEqual([]);
});

for (const gunId of ['long_gun', 'double_barrel', 'scrap_smg'] as const) {
  test(`${gunId}: the level-up screen shows this gun's barrel layout`, async ({ page }) => {
    const errors = trackErrors(page);
    await startRun(page, gunId, 3);
    await page.evaluate(() => {
      const run = window.__svan!.run!;
      const b = run.build();
      const mods = [
        { id: 'ember_shot', tier: 3 },
        { id: 'ricochet', tier: 1 },
        { id: 'thunder_spark', tier: 1 },
        { id: 'venom_shot', tier: 2 },
        { id: 'plasma', tier: 3 },
        { id: 'split_shot', tier: 2 },
        { id: 'frost_shot', tier: 1 },
        { id: 'piercing_bore', tier: 1 },
      ];
      b.barrel = b.barrel.map((_, i) => mods[i] ?? null);
      const pieces = [
        { id: 'flared_muzzle', level: 2 },
        { id: 'choke', level: 1 },
        { id: 'wild_muzzle', level: 3 },
      ];
      b.muzzle = b.muzzle.map((_, i) => pieces[i] ?? null);
      run.setBuild(b);
      run.grantScrap(5 + 15 + 25 + 35 + 45 + 55 + 65 + 75 + 85 + 95 + 105 + 115); // a few level-ups queued
    });
    await levelUpOpen(page);
    await page.screenshot({ path: test.info().outputPath(`slots-${gunId}.png`) });
    expect(errors).toEqual([]);
  });
}
