import { describe, expect, it } from 'vitest';
import { loadGameData } from '../helpers/loadData';
import { Dash } from '../../src/systems/dash';

const opts = { distance: 3, durationSec: 0.2, cooldownSec: 2 };

describe('Dash', () => {
  it('goes the way the player moves, normalised, at distance / duration', () => {
    const d = new Dash(opts);
    expect(d.tryStart(0.3, 0.4, 0)).toBe(true);
    expect(d.dirX).toBeCloseTo(0.6);
    expect(d.dirY).toBeCloseTo(0.8);
    expect(d.speed).toBeCloseTo(15);
    expect(d.active).toBe(true);
  });

  it('standing still, it goes the way the gun aims', () => {
    const d = new Dash(opts);
    d.tryStart(0, 0, Math.PI / 2);
    expect(d.dirX).toBeCloseTo(0);
    expect(d.dirY).toBeCloseTo(1);
  });

  it('lasts durationSec; the cooldown counts from the start and blocks a second dash', () => {
    const d = new Dash(opts);
    d.tryStart(1, 0, 0);
    d.update(0.1);
    expect(d.active).toBe(true);
    expect(d.tryStart(1, 0, 0)).toBe(false);
    d.update(0.1);
    expect(d.active).toBe(false);
    expect(d.ready).toBe(false);
    expect(d.readiness).toBeCloseTo(0.1);
    d.update(1.8);
    expect(d.ready).toBe(true);
    expect(d.readiness).toBe(1);
    expect(d.tryStart(-1, 0, 0)).toBe(true);
  });

  it('distance travelled over the dash equals the configured distance', () => {
    const d = new Dash(opts);
    d.tryStart(1, 0, 0);
    let x = 0;
    const dt = 1 / 60;
    while (d.active) {
      x += d.dirX * d.speed * Math.min(dt, d.activeLeft);
      d.update(dt);
    }
    expect(x).toBeCloseTo(3);
  });

  it('stop() ends a dash but keeps the cooldown', () => {
    const d = new Dash(opts);
    d.tryStart(1, 0, 0);
    d.stop();
    expect(d.active).toBe(false);
    expect(d.ready).toBe(false);
  });

  it('config.json has dash numbers', () => {
    const { dash } = loadGameData().config;
    expect(dash.distance).toBeGreaterThan(0);
    expect(dash.cooldownSec).toBeGreaterThanOrEqual(dash.durationSec);
  });
});
