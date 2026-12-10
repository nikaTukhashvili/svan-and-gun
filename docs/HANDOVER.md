# Handover — 2026-12-10 (evening)

Where the work stands for the next session. Read it together with:
- `CLAUDE.md`
- `docs/ROADMAP.md`
- `docs/VISUAL_PLAN.md` (stages V5, V5b, V5c are new)
- the top of `docs/CHANGELOG.md` (Unreleased)

## State

- **Branch:** `visual-polish`.
  - **Committed, not pushed:** `da9b24f` (fixes from the ultrareview).
  - **Uncommitted:** everything after it (V5, V5b, V5c below and the docs). The user has not yet said to commit. Ask, then commit in logical pieces (V5 UI juice, V5b drawn gun, V5c equipment), push, and watch CI.
- **CI:** the last push (`055d332`) was green on `visual-polish`. `main` is live and has none of this session's work.
- **Live build:** https://nikatukhashvili.github.io/svan-and-gun/. It deploys from `main`, so merging redeploys; ask first.
- **Dev server:** `npm run dev` → http://localhost:5173/. One may still be running from this session.
- **Tests:**
  - 307 unit tests, all green.
  - Every e2e spec passes **one file at a time**: `npx playwright test tests/e2e/<name>.spec.ts --project=e2e`. Never run the full e2e suite locally; it froze the user's PC.
  - `tests/perf/profile.spec.ts` only runs with `PROFILE=1`.

## Done this session (all under Unreleased in CHANGELOG)

1. **Ultrareview fixes** (committed):
   - vignette radius;
   - first-frame decor culling;
   - `CellCuller.add` after `update`;
   - Playwright test budget of 90 s on CI and with `E2E_NO_GPU`;
   - the profile spec is opt-in.
2. **V5 UI juice:**
   - **Kit:** `ui/juice.ts` (press feel, `dealIn`, `popIn`, `punch`, `shakeX`, `recordUiFx`) and `ui/card.ts` (`createCardFrame`). `createButton` uses them, and a click only counts if the press started on that button.
   - **Level-up:** cards deal in, a picked card flies into its slot, and slots flash in their colour. The ~1.2 s mutation animation is skippable with any key or click.
   - **Other screens:** chest cards flip in and rare and legendary ones sparkle; gun select, market and menu got the same treatment.
   - **In the world:** a burst around the player on level-up, and a pulse after a pick.
   - **New code hooks:** event `card:picked` and test hook `__svan.uiFx()`.
   - **New sounds:** `hover`, `deal`, `charge`, `impact`.
3. **V5b, the drawn gun:**
   - `scenes/gun/GunView.ts`, used by both the level-up screen and the build sheet: a walnut stock (the Core), a metal barrel with recessed chambers, and a muzzle with collars and a crown.
   - Modules are glowing cartridges with level pips.
   - Element auras come from `ui/moduleStyle.ts` (pure, unit tested): fire gives embers, poison drips, frost mist and glints, lightning arcs. Hybrids show both parents' auras; grey modules a gleam.
   - Slotting in: a new module drops in and locks with the new `lock` clack, a replaced one pops out, an upgrade spins the cartridge, and in a mutation the parents lift out as orbs.
4. **V5c, the equipment doll:**
   - **Build sheet:** `scenes/gear/PaperDoll.ts` draws the Svan wearing his gear in rarity colours. Around him are frames with drawn icons (`scenes/gear/gearArt.ts`) and a line to each body part; hovering highlights them. Element gear radiates its element, and legendaries shimmer.
   - **Chest screen:** uses the same frames (`GearStrip`). Choice cards show the piece's icon, and a pick drops the piece into the strip.
   - **Refactor:** the auras now live in a shared `scenes/fx/AuraEmitter.ts`. `BuildSheetData.equipment` is now the raw `Equipment`.

## Things to know

- **e2e timing:**
  - After a pick, the level-up screen stays open about 0.5–0.7 s, or about 1.25 s for a mutation. `levelUpSlots().busy` is true meanwhile and keys are ignored.
  - `upgrades.spec.ts` has `notBusy()`, and its elite-chest loop reads the screen state in one `evaluate`. Any new test that picks twice in a row needs the same.
- **Slot positions are an e2e contract.** Several things depend on them:
  - `GunView` keeps the old layout maths (`BARREL_Y` = 585; card centre (640, 270); path panel (895, 275)).
  - Playground chip coordinates are hard-coded in `playground.spec.ts`.
  - The build sheet Close button is at (640, 692).
- **Not measured:** the frame rate with a full barrel of level III elements on the level-up screen, or with the doll's auras on a phone. Auras use one emitter per kind per screen on a 60 ms tick, and "Reduce effects" halves them.
- **Not checked in a real browser this session:** the hover tick and press feel on touch devices.

## Next (user said: "we will continue with other improvements")

- Get the user's feedback on V5, V5b and V5c, then commit and push (above).
- **Ideas not started:**
  - the HUD could show slot icons or mini cartridges instead of the text line (the GDD mentions "slot icons");
  - the results screen and the high scores screen are still plain;
  - the Market could use icons per buff.
- From before:
  - visual polish V3 (combat VFX: muzzle flash, trails, impact sparks, casings, hitstop, explosions, pickups) and V4 (boss moments);
  - phone frame rate check;
  - friends' playtest answers (ROADMAP › Next);
  - balance pass.

## Decisions to keep

- **Juicy by default, with an off switch.** "Reduce effects" halves particles and turns off the extras (leaves, mist, chest sparkles); screen shake has its own switch.
- **Visual constants in code:** cosmetic constants live in scene and ui files, not `public/data`.
- **Cosmetic randomness:** uses Phaser or `Math.random` (marked "cosmetic") or `cosmeticRng`, never the run's RNG.
- **Pure parts are unit tested:** pure style mappings live in `src/ui` (`moduleStyle`, `gearStyle`); drawing lives in `src/scenes`.
- **Pick before animating:** a pick applies at once (`ctl.pick` runs before any animation); animations only show it.
- **From earlier sessions:** Double Barrel keeps Grenade Mag as its starting support perk; the mood is autumn dusk, procedural.
