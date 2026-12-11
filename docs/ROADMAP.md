# Svan and Gun — Roadmap

What we are working on, what comes next, and what is parked. What already changed lives in [CHANGELOG.md](CHANGELOG.md). Design: [GDD](Svan%20and%20Gun%20—%20Game%20Design%20Document.md) · Architecture: [TDD](Svan%20and%20Gun%20—%20Technical%20Design%20Document.md) · Phase 1 task list (archived): [PHASE1_PLAN.md](PHASE1_PLAN.md).

**Status markers:** `[ ]` to do · `[~]` in progress · `[x]` done (then move it to the changelog and delete it here)

## Status

| | |
|---|---|
| Phase | **1: Free Roam demo**, built and in playtesting (Gate 1 not passed yet) |
| Live build | https://nikatukhashvili.github.io/svan-and-gun/ (deploys from `main`) |
| Working branch | `visual-polish` (merged to `main` 2026-12-11 with the V5d–V5g screen polish, live for friends' playtest; V3 and V4 still to do) |
| Tests | 314 unit · e2e specs pass one file at a time |
| Last updated | 2026-12-11 (V5d–V5g: menu, pause, market, gun select, high scores, settings, results, build sheet and cards restyled, confirm-to-pick; merged to `main` and deployed) |

## Now

- [~] **Visual polish: enemies, background, VFX** (branch `visual-polish`). Plan and stages in [VISUAL_PLAN.md](VISUAL_PLAN.md): V0 foundations, V1 the valley, V2 creatures + the Svan, V5 UI juice, V5b the drawn gun, V5c the equipment doll and V5d the menu/pause restyle with confirm-to-pick, V5e the market stall and gun select, V5f high scores and settings, V5g results, build sheet, level-up and chest done (every screen now shares one look) (user to playtest the feel); next V3 combat VFX, V4 boss moments. Check the valley's frame rate on a phone (off-screen decoration is now culled; the remaining weak-hardware cost is the full-screen ground and mood layers, measure with `tests/perf/profile.spec.ts`; e2e boots with `?lite` and waits on game time, see `tests/e2e/helpers.ts`). Decided 2026-12-10: autumn dusk mood, procedural (no image files), juicy by default with a "Reduce effects" switch.

## Next: close Phase 1

- [ ] **Playtest the declutter, Fission orbs and visual polish** (live on `main` since 2026-12-10; friends are testing): do the orbs feel like a jackpot, is about one a minute right (`drops.json > fission`), and is the barrel still interesting with 3 grey modules and no fittings? Does the dash feel good (distance, 2.5 s cooldown, does it make the game too easy; `config.json > dash`), With one max level (III) and no Core Tier: do runs still feel like they grow, do late level-ups run dry, and are the guns strong enough late on? Do Ember (ignite) and Venom (weakening) now feel different, and is the new element look readable in a big crowd without too much clutter? Does the valley run smoothly on phones?
- [ ] **Balance pass** (was T36). First-guess numbers to tune in the Training Ground and in playtests:
  - Ember's ignite (24 dmg, 2.5 units, every 5 stacks) and Venom's weakening (+15%) in `barrelMods.json`
  - hybrids now level I–III, rebased from their old tier-III numbers (`barrelMods.json`), muzzle pieces (`muzzles.json`)
  - chest, supply chest and legendary numbers (`items.json`)
  - compare the guns at the same run time (use the damage breakdown on the results screen)
- [ ] **"Each gun feels different"** human playtest (the last open line of the T37 acceptance checklist)
- [ ] **Gate 1 decision**: is the free roam loop fun on its own? This decides when Phase 2 starts.

## Backlog

Decided we want it, not scheduled yet.

- [ ] Replace the temporary soundtrack (`public/audio/run.mp3`) with the final music
- [ ] Housekeeping: delete the merged `dev-tools` and `items` branches

## Open questions

Need a decision, usually after a playtest.

- Elements deal flat damage, which favours fast guns. Switch burn and poison to a share of the hit's damage? (GDD)
- Can the player find a second gun during a run, or is it one gun per run? (GDD)
- The hero's name, and how much story text goes into Phase 1. (GDD)
- Boss chest: dropped because the run ends on the boss's death. Revisit if runs get a post-boss moment. (Items deviation)
- Salvage gives scrap for now. Is that the right reward? (Items deviation)
- Fusion (Ball x Pit): two maxed modules share one slot and keep both effects, so a full barrel can grow again. Wait for the Fission playtest. (Design discussion 2026-11-24)
- Gear evolution: two specific items at max level become a legendary, a planned route to legendaries. (Design discussion 2026-11-24)
- More grey modules that act on a hit (homing, an exploding tip)? There are only 7 different modules for 6 slots, so each one added gives more build choices. (Declutter, 2026-12-09)
- Still undecided from the balance discussion: milestones, build tags and Market changes.
- Target platforms after PC: Steam Deck, mobile (would need auto-aim)? (GDD)

## Later phases

- **Phase 2**: Tower Defence levels, real art and audio. Starts only after Gate 1.
- **Phase 3**: full campaign: more towers, forge recipes, more elements and cores (e.g. flintlock pistol pair, crossbow), the Demon Lord.