# Handover — 2026-12-10

Where the work stands for the next session. Read with `CLAUDE.md`, `docs/ROADMAP.md`, `docs/VISUAL_PLAN.md` and the top of `docs/CHANGELOG.md`.

## State

- **Branch:** `visual-polish`, level with `main` (merge commit `904eab9`). Nothing uncommitted except this file.
- **Live build:** https://nikatukhashvili.github.io/svan-and-gun/ — deployed 2026-12-10 from `main` (deploy workflow green). Friends are playtesting it.
- **Dev server:** `npm run dev` → http://localhost:5173/ (stop any old one first).
- **Tests:** 294 unit, all green. Every e2e spec passes locally when run **one file at a time** (`npx playwright test tests/e2e/<name>.spec.ts --workers=1`). Never run the full e2e suite locally: it froze the user's PC.

## Done this session (all in CHANGELOG under 2026-12-10)

1. **Element rework:** Ember Shot ignites at max stacks (area burst, stacks reset); Venom Shot weakens (+15% damage taken) and spreads visibly. Element-coloured bullets, burn/poison tints, flames and bubbles, coloured damage numbers, `ignite` and `spread` sounds.
2. **Visual polish** (plan: `docs/VISUAL_PLAN.md`; decided: autumn dusk, procedural, juicy by default with a "Reduce effects" setting):
   - V0: soft shadows, particle helper `scenes/fx/Particles.ts`, cosmetic RNG, "Reduce effects" setting.
   - V2: creature art `scenes/art/creatures.ts` (Kaji, Ali, Ochopintre, Rokapi, three-headed Devi, five-headed Chieftain), the **Svan** hero with a rifle, idle life, spawn-in, deaths by status, charge/dash lanes and Rokapi cast sigil.
   - V1: autumn valley `scenes/art/valley.ts` + `scenes/game/Arena.ts` (flat layers baked into one half-res `DynamicTexture` per map) + `scenes/game/Ambience.ts` (leaves, mist, vignette, light from gold to dusk via `scenes/fx/light.ts`).
3. Merged `declutter-fission` + `visual-polish` to `main` and deployed.

## Open problem: CI e2e is red (do this first)

CI run `48408820650` on `main` failed 5 e2e tests. The cause is timing: GitHub's runners have no GPU, the valley makes the game slow there (headless without a GPU: ~12–15 FPS, was ~40; with a GPU it is 60), the frame delta is capped, so the game clock falls behind wall time and fixed `waitForTimeout` waits run out. `main` CI was already red before this merge; `declutter-fission` (before the visuals) was the last green run.

Failing tests:
- `boss.spec.ts` › the Devi Chieftain comes out at 5:30… (`waitForFunction` 5 s timeout)
- `player-and-gun.spec.ts` › Space dashes the way the player walks… (timeouts)
- `player-and-gun.spec.ts` › hits respect invulnerability, and 0 HP ends the run (HP 90, expected 80)
- `playground.spec.ts` › shooting the dummy fills the meter… reset clears it (meter 1.5, expected 0)
- `playground.spec.ts` › B opens the workbench… (60 s test timeout)

Proposed fix (the user was asked and has not answered yet; confirm before merging to `main`, which redeploys): make these tests wait on game state (`waitForFunction` on `window.__svan.run.state()`) instead of wall-clock waits, as already done for the reload tests in `player-and-gun.spec.ts`; consider `--workers=1` for e2e in `.github/workflows/ci.yml`; also consider a lighter look in test mode. Then confirm CI is green with `gh run watch`.

## Next

- Fix CI (above).
- Check the valley's frame rate on a phone (not measured yet). If slow: let "Reduce effects" also drop the mist and lower the baked ground resolution.
- Gather the friends' playtest answers (questions in ROADMAP › Next › Playtest).
- Visual polish V3 (combat VFX: muzzle flash, trails, impact sparks, casings, hitstop, explosions, pickups) and V4 (boss moments), per `docs/VISUAL_PLAN.md`. The user said V2 creatures "can be improved a little more" later.
- Leftovers: no ground crack under spawns, no elite trait icon.

## Decisions to keep

- Double Barrel keeps Grenade Mag as its starting support perk (support perks are the old magazine mods; the user chose to leave them as they are).
- Visual constants live in scene files, not `public/data`. Visual randomness uses the cosmetic RNG, never the run's RNG.
- "Reduce effects" halves particles and turns off leaves and mist; screen shake keeps its own switch.
