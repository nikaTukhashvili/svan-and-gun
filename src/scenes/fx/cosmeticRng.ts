/**
 * Randomness for looks only (decal scatter, particle variety). Kept apart from the run's gameplay
 * RNG so drawing more or fewer effects never shifts a run's seed (replays and tests stay the same).
 * Pass a fixed seed when the result must not change between visits (the same map looks the same).
 */
import { RNG } from '../../core/rng';

export function cosmeticRng(seed: number = RNG.randomSeed()): RNG {
  return new RNG(seed ^ 0x5eed_c0de);
}
