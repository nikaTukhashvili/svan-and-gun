/**
 * Frame profile: where the frame time goes, and what each map layer costs.
 * Splits every frame into update (scene logic, physics) and render (draw submission plus GPU,
 * forced with gl.finish), then hides one group of objects at a time and measures again.
 *
 * Local only, and skipped unless PROFILE=1 so `npm run test:perf` stays a quick FPS gate:
 * `PROFILE=1 npx playwright test tests/perf/profile.spec.ts --project=perf --headed`
 * (or headless with E2E_NO_GPU-like software rendering, which is what CI sees).
 */
import { test, type Page } from '@playwright/test';
import { gamePoint, startRun } from '../e2e/helpers';

test.skip(!process.env.PROFILE, 'diagnostic only: set PROFILE=1 to run');

interface Sample {
  fps: number;
  update: number;
  render: number;
  p95: number;
  frames: number;
  /** Share of frames with the run paused (level-up, chest). */
  paused: number;
}

async function install(page: Page): Promise<void> {
  await page.evaluate(() => {
    const game = window.__svan!.game;
    const gl = (game.renderer as unknown as { gl: WebGLRenderingContext }).gl;
    const w = window as unknown as { __prof: { u: number[]; r: number[]; f: number[]; paused: number } };
    w.__prof = { u: [], r: [], f: [], paused: 0 } as typeof w.__prof;
    let t0 = 0;
    let t1 = 0;
    let t2 = 0;
    game.events.on('prestep', () => (t0 = performance.now()));
    game.events.on('poststep', () => (t1 = performance.now()));
    game.events.on('prerender', () => (t2 = performance.now()));
    game.events.on('postrender', () => {
      gl.finish();
      const t3 = performance.now();
      w.__prof.u.push(t1 - t0);
      w.__prof.r.push(t3 - t2);
      w.__prof.f.push(t3 - t0);
      if (!game.scene.isActive('game')) w.__prof.paused++;
    });
  });
}

let enemyTarget = 0;

/** Keep the fight going: refill to the target number of enemies. */
async function topUp(page: Page): Promise<number> {
  // Kills drop scrap and level the player up, which pauses the run: pick a card and go on.
  for (let i = 0; i < 10; i++) {
    const s = await page.evaluate(() => window.__svan!.run!.state());
    if (!s.levelUpOpen && !s.chestOpen) break;
    await page.keyboard.press('1');
    await page.waitForTimeout(50);
  }
  return page.evaluate((target) => {
    const run = window.__svan!.run!;
    const missing = target - run.state().enemiesAlive;
    const types = ['kaji', 'ali', 'ochopintre', 'rokapi', 'devi_brute'];
    for (let i = 0; i < missing; i++) run.spawnEnemies(types[i % types.length]!, 1, { radius: 8 + (i % 6) });
    return run.state().enemiesAlive;
  }, enemyTarget);
}

async function measure(page: Page, seconds = 2.5): Promise<Sample> {
  if (enemyTarget) await topUp(page);
  await page.evaluate(() => {
    const p = (window as unknown as { __prof: { u: number[]; r: number[]; f: number[]; paused: number } })
      .__prof;
    p.u.length = p.r.length = p.f.length = 0;
    p.paused = 0;
  });
  const start = Date.now();
  for (let t = 0; t < seconds; t += 0.5) {
    await page.waitForTimeout(500);
    if (enemyTarget) await topUp(page);
  }
  const wall = (Date.now() - start) / 1000;
  return page.evaluate((wallSec) => {
    const p = (window as unknown as { __prof: { u: number[]; r: number[]; f: number[]; paused: number } })
      .__prof;
    const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
    const sorted = [...p.f].sort((a, b) => a - b);
    return {
      fps: p.f.length / wallSec,
      update: avg(p.u),
      render: avg(p.r),
      p95: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
      frames: p.f.length,
      paused: p.paused / Math.max(1, p.f.length),
    };
  }, wall);
}

/** Groups of game-scene objects, matched by texture key or type. */
const GROUPS: Record<string, string> = {
  ground: 'baked',
  'tufts+flowers': 'tuft|flower',
  'pines+boulders (rim)': 'pine|boulder',
  shadows: 'tex:shadow',
  obstacles: 'obstacle',
  'light (multiply rect)': '@Rectangle98',
  vignette: 'vignette',
  mist: 'blob',
  leaves: 'leaf',
  'texts (damage numbers)': '@Text',
};

async function setGroup(page: Page, pattern: string, visible: boolean): Promise<number> {
  return page.evaluate(
    ([pat, vis]) => {
      const scene = window.__svan!.game.scene.getScene('game');
      let n = 0;
      for (const c of scene.children.list) {
        const o = c as unknown as {
          type: string;
          depth: number;
          texture?: { key: string };
          visible: boolean;
          setVisible(v: boolean): void;
          __wasVisible?: boolean;
        };
        const tag = `@${o.type}${o.depth}`;
        const hit = (pat as string).startsWith('@')
          ? tag.startsWith(pat as string)
          : new RegExp(pat as string).test(o.texture?.key ?? '');
        if (!hit) continue;
        if (!vis) {
          o.__wasVisible = o.visible;
          o.setVisible(false);
        } else if (o.__wasVisible !== undefined) {
          o.setVisible(o.__wasVisible);
          delete o.__wasVisible;
        }
        n++;
      }
      return n;
    },
    [pattern, visible] as const,
  );
}

function row(label: string, s: Sample, base?: Sample): string {
  const d = base
    ? `  Δframe ${(s.update + s.render - base.update - base.render).toFixed(2).padStart(6)} ms`
    : '';
  return `${label.padEnd(30)} fps ${s.fps.toFixed(1).padStart(5)}  update ${s.update.toFixed(2).padStart(6)}  render ${s.render.toFixed(2).padStart(6)}  p95 ${s.p95.toFixed(1).padStart(5)}${s.paused > 0.05 ? `  PAUSED ${(s.paused * 100).toFixed(0)}%` : ''}${d}`;
}

async function profile(page: Page, title: string): Promise<void> {
  const lines: string[] = [`=== ${title} ===`];
  const census = await page.evaluate(() => {
    const scene = window.__svan!.game.scene.getScene('game');
    const cam = scene.cameras.main.worldView;
    let total = 0;
    let visible = 0;
    let onScreen = 0;
    for (const c of scene.children.list) {
      type R = { x: number; y: number; right: number; bottom: number };
      const o = c as unknown as { visible: boolean; scrollFactorX?: number; getBounds?: () => R };
      total++;
      if (!o.visible) continue;
      visible++;
      const b = o.getBounds?.();
      const overlaps =
        !b ||
        o.scrollFactorX === 0 ||
        (b.right > cam.x && b.x < cam.right && b.bottom > cam.y && b.y < cam.bottom);
      if (overlaps) onScreen++;
    }
    return { total, visible, onScreen };
  });
  lines.push(
    `objects: ${census.total} in display list, ${census.visible} visible, ${census.onScreen} on screen`,
  );
  const base = await measure(page);
  lines.push(row('baseline', base));
  for (const [name, pat] of Object.entries(GROUPS)) {
    const n = await setGroup(page, pat, false);
    const s = await measure(page);
    await setGroup(page, pat, true);
    lines.push(row(`- ${name} (${n})`, s, base));
  }
  lines.push(row('baseline again (drift check)', await measure(page), base));
  const counts = await page.evaluate(() => {
    const scene = window.__svan!.game.scene.getScene('game');
    return {
      displayList: scene.children.list.length,
      tweens: scene.tweens.getTweens().length,
      timers: (scene.time as unknown as { _active: unknown[] })._active?.length ?? -1,
      enemies: window.__svan!.run!.state().enemiesAlive,
    };
  });
  lines.push(`after: ${JSON.stringify(counts)}`);
  // Everything in the game scene hidden: what is left is logic, HUD and the frame itself.
  await page.evaluate(() => {
    for (const c of window.__svan!.game.scene.getScene('game').children.list)
      (c as unknown as { setVisible(v: boolean): void }).setVisible(false);
  });
  lines.push(row('- whole game scene', await measure(page), base));
  console.info(lines.join('\n'));
}

test('frame profile: idle and in a fight', async ({ page }) => {
  test.setTimeout(240_000);
  await startRun(page, 'scrap_smg', 1, { full: true });
  await page.evaluate(() => window.__svan!.run!.setGodMode(true));
  await install(page);
  await page.waitForTimeout(1500);
  await profile(page, `idle (${await page.evaluate(() => window.__svan!.renderer())})`);

  await startRun(page, 'scrap_smg', 1, { full: true });
  await page.evaluate(() => window.__svan!.run!.setGodMode(true));
  await install(page);
  enemyTarget = 120;
  await topUp(page);
  const aim = await gamePoint(page, 1000, 300);
  await page.mouse.move(aim.x, aim.y);
  await page.mouse.down();
  await page.waitForTimeout(1500);
  await profile(page, `fight, 120 enemies, full fire`);
  await page.mouse.up();
  enemyTarget = 0;
});

test('cumulative strip-down: layers removed one after another (idle)', async ({ page }) => {
  test.setTimeout(240_000);
  await startRun(page, 'scrap_smg', 1, { full: true });
  await page.evaluate(() => window.__svan!.run!.setGodMode(true));
  await install(page);
  await page.waitForTimeout(1500);
  const lines = ['=== cumulative (idle) ==='];
  const base = await measure(page, 4);
  lines.push(row('baseline', base));
  const order = [
    'light (multiply rect)',
    'vignette',
    'mist',
    'leaves',
    'texts (damage numbers)',
    'shadows',
    'tufts+flowers',
    'pines+boulders (rim)',
    'obstacles',
    'ground',
  ];
  for (const name of order) {
    await setGroup(page, GROUPS[name]!, false);
    lines.push(row(`+ no ${name}`, await measure(page, 4), base));
  }
  await page.evaluate(() => window.__svan!.game.scene.getScene('hud').sys.setVisible(false));
  lines.push(row('+ no HUD scene', await measure(page, 4), base));
  await page.evaluate(() => {
    for (const c of window.__svan!.game.scene.getScene('game').children.list)
      (c as unknown as { setVisible(v: boolean): void }).setVisible(false);
  });
  lines.push(row('+ nothing drawn at all', await measure(page, 4), base));
  console.info(lines.join('\n'));
});

test('fight over 30 s: what grows', async ({ page }) => {
  test.setTimeout(240_000);
  await startRun(page, 'scrap_smg', 1, { full: true });
  await page.evaluate(() => window.__svan!.run!.setGodMode(true));
  await install(page);
  enemyTarget = 120;
  await topUp(page);
  const aim = await gamePoint(page, 1000, 300);
  await page.mouse.move(aim.x, aim.y);
  await page.mouse.down();
  const lines = ['=== fight over time ==='];
  for (let i = 0; i < 8; i++) {
    const s = await measure(page, 4);
    const c = await page.evaluate(() => {
      const scene = window.__svan!.game.scene.getScene('game');
      let visible = 0;
      let particles = 0;
      for (const o of scene.children.list) {
        const g = o as unknown as { visible: boolean; type: string; getAliveParticleCount?: () => number };
        if (g.visible) visible++;
        if (g.type === 'ParticleEmitter') particles += g.getAliveParticleCount?.() ?? 0;
      }
      const run = window.__svan!.run!;
      return { visible, particles, pickups: run.pickups().length, enemies: run.state().enemiesAlive };
    });
    lines.push(`${row(`t≈${i * 4 + 4}s`, s)}  ${JSON.stringify(c)}`);
  }
  await page.mouse.up();
  enemyTarget = 0;
  console.info(lines.join('\n'));
});
