import { describe, expect, it } from 'vitest';
import { RNG } from '../../src/core/rng';
import { cosmeticRng } from '../../src/scenes/fx/cosmeticRng';

describe('cosmetic RNG (visual polish)', () => {
  it('is repeatable for a fixed seed, so a map always looks the same', () => {
    const a = cosmeticRng(42);
    const b = cosmeticRng(42);
    for (let i = 0; i < 5; i++) expect(a.next()).toBe(b.next());
  });

  it('never follows the gameplay sequence of the same seed', () => {
    const looks = cosmeticRng(42);
    const game = new RNG(42);
    const same = Array.from({ length: 5 }, () => looks.next() === game.next());
    expect(same.every(Boolean)).toBe(false);
  });
});
