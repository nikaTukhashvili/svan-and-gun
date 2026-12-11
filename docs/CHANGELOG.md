# Svan and Gun — Changelog

What changed in the game, newest first: features, design changes after playtests, fixes worth knowing, and why. What is planned or in progress lives in [ROADMAP.md](ROADMAP.md).

**How to add an entry**

- One `###` entry per feature, design change or notable fix: what changed, the decision and why (a playtest, a review), deviations from the GDD/TDD, and the tests that cover it.
- Work not on `main` yet goes under **Unreleased**. When it is merged to `main` (which deploys the live build), move it under that day's date heading.
- Keep tuning numbers out of here unless the change *is* the number (they live in `public/data`).

Live build: https://nikatukhashvili.github.io/svan-and-gun/

## Unreleased

Nothing yet.

## 2026-12-11

### Results, build sheet, level-up and chest screens in the framed style (VISUAL_PLAN V5g)

The user asked to finish the visual polish on every remaining old screen, so the whole game shares one look.

- **Cards** (`ui/card.ts`, level-up paths and cards, chest cards): a dark walnut plate with cut corners, a top sheen, the card's colour (module, path or rarity) as the border, band, inner rule and corner diamonds; the hover glow and the selection ring follow the cut corners. Card text and titles use the serif and the cream and gold palette; the level-up, workbench and chest titles are gold; the overlays dim with a warm dark instead of black; the mutation banner and the chest's compare box are warm too. The workbench's Done and the placing screen's Back are framed buttons.
- **Equipment frames** (`PaperDoll`, `GearStrip`): walnut panels and warm empty slots instead of cool grey, on the build sheet and the chest screen.
- **Results** (`ResultsScene`): the valley behind (darker and red-tinged after a defeat), the outcome as a gold title (red after a defeat) with the ornament, the score counting up with a NEW BEST pill, and three framed panels: the run with the silver earned (total with its coin), the final gun drawn with what sits in each slot, and the damage as animated bars (`damageRows` in `ui/damageText.ts`). Retry and Main menu are framed buttons side by side.
- **Build sheet** (`BuildSheetScene`): a gold title and framed panels for the equipment, stats and damage, gear and orbs, and the gun; a framed Close button.
- The old flat button (`ui/button.ts`) is gone: every screen uses the framed button now.
- Settings rows reordered (Screen shake moved up) so Auto-fire and Controls sit where the e2e tests click.
- Tests: e2e `boss.spec.ts` clicks the new Retry position; all e2e specs and 314 unit tests pass.

### High scores and settings in the same framed style (VISUAL_PLAN V5f)

The user asked for the last two plain screens to match the rest, for consistency.

- **High scores** (`HighScoreScene`): the valley behind, the gold title with its ornament, a framed table with a gold header rule; ranks are diamonds, gold, silver and bronze for the top three; the best run glows; Victory in green, Defeat in red; an empty table says "No runs yet. Go take the tower back."
- **Settings** (`SettingsScene`): the same title and a framed panel of rows. A toggle row changes on a click anywhere on it and shows its value in a pill (gold when on); the two volumes have − and + and a ten-segment bar whose segments can be clicked. Over the pause menu it sits on a dark wash instead of the valley. The Auto-fire row stays where the e2e test clicks.
- Shared: `addValleyBackdrop` (`scenes/art/menuBackdrop.ts`) for the market, gun select, high scores and settings, and `createScreenTitle` (`ui/theme.ts`); framed buttons can leave out their end diamonds (`ends: false`) for small − and + buttons.
- Tests: e2e `meta.spec.ts` (settings saved, market, gun select), `smoke.spec.ts` and `boss.spec.ts` (pause) pass unchanged.

### Village market as a market stall; gun select simplified with drawn guns and a Details panel (VISUAL_PLAN V5e)

The user found the market plain (a table of rows) and the gun select "kinda cheap" (stat lists in flat cards), and asked for gun select to show the guns and how they differ, with the detailed stats behind a separate button.

- **Village market** (`MarketScene`): a market stall at dusk: the menu's valley behind (darkened), a striped awning with a scalloped edge, posts with glowing lanterns, a hanging signboard and a plank counter (`scenes/art/marketArt.ts`). Each buff is a ware card (5 × 2) with a drawn icon in its colour (heart, shield, boot, cartridges, flame, magnet, regen heart, cog, dice, feather), level pips, what it gives now, what the next level adds, and a framed Buy button with the price (dimmed and refusing with a shake when you can't afford it, MAXED when full). A buy pops the pips and the silver with a burst. **Refund all now asks for a second click** within 3 s. Texts in `ui/marketText.ts`.
- **Gun select** (`GunSelectScene`): three framed cards, each with a drawn side view of the gun (`scenes/art/gunArt.ts`: the long Svan rifle with silver bands, the sawn-off double barrel with two hammers, the patched Scrap SMG with its wire stock and long magazine), the name and role, three bars for how it differs (power = damage × pellets, fire rate, range, each against the best gun; `ui/gunCompare.ts`), its trait and what sets it apart. A click or 1–3 still starts the run at once. **Details** (button or Tab) opens a panel with every gun's full stats side by side; Tab, Esc or a click outside closes it.
- The silver plate is shared by the menu, the market and gun select (`ui/silverPlate.ts`); framed buttons got `setLabel`.
- Tests: `tests/unit/marketText.test.ts`, `tests/unit/gunCompare.test.ts`; e2e `meta.spec.ts` clicks the first ware card's Buy button.

### Main menu and pause screen restyled; select, then confirm on level-up and chest cards (VISUAL_PLAN V5d)

The user found the main menu and pause screen too simple ("prototype vibes"), and asked for a confirm step on card picks so a stray click from the fight never takes a card.

- **Main menu** (`MenuScene`): a drawn Upper Svaneti valley at dusk (`scenes/art/menuBackdrop.ts`): indigo-to-amber sky with stars and a low sun, snowy far peaks, a ridge with Svan towers and houses whose windows flicker, a dark knoll with pines and the Svan with his rifle. Four baked layers move with the pointer (parallax); mist drifts and leaves fall (both off with "Reduce effects" and `?lite`). A gold serif title (SVAN *and* GUN) settles in over an ornament with the Svan cross; silver sits in a framed plate with its coin. The "Phase 1 prototype" footer is now "Early build".
- **Pause** (`PauseScene`): a framed walnut-and-gold panel over a darker rim, a gold PAUSED title, the run so far (time, level, kills, silver; new optional `PauseController.stats`), framed buttons; Quit run turns red when focused.
- **Framed buttons** (`ui/menuButton.ts`, `ui/theme.ts`): cut corners, a gold double border, diamonds that slide out on focus, key hints. `menuNav` adds Up/Down (W/S) focus and Enter/Space on the menu and the pause screen; hovering moves the focus. Button centres are unchanged (tests and touch click the same spots).
- **Select, then confirm** (level-up paths and cards, chest cards): a click or a number only selects (the card lifts inside a pulsing gold ring with a SELECTED tag); the Confirm button, Enter/Space, or the same number again takes it. Dragging a card onto the gun still takes it at once (already deliberate); the Training Ground workbench is unchanged. Reroll is a framed button beside Confirm. Decided with the user 2026-12-10: level-up and chest only (gun select keeps one click), and number keys select too.
- Tests: e2e `upgrades.spec.ts` (a selection alone takes nothing; Confirm by mouse on the paths, Enter and the repeated number on cards) and `items.spec.ts` (chest: select, then Enter or the key again); `tests/perf/profile.spec.ts` presses more often to get through the two-step picks.

### Equipment overhaul: the dressed Svan paper doll, gear icons, element auras (VISUAL_PLAN V5c)

The user found the equipment view plain (a grey silhouette among text boxes on the build sheet, a row of text boxes on the chest screen).

- Build sheet: `PaperDoll` (`scenes/gear/PaperDoll.ts`) draws the Svan from the front wearing what is equipped, in its rarity colour (hat with the Svan cross, cloak, chokha with gazyri and belt, rings on his hands, boots; bare where empty). Around him a frame per slot with a drawn icon (`scenes/gear/gearArt.ts`), name, "Lv N · Rarity" and a line to the body part; hover lights the frame, the line and the part. Legendaries pulse and shimmer gold; element gear (the element chokhas) gives off its element on the body.
- Chest screen: the equipment strip uses the same frames and icons (`GearStrip`); each choice card shows the piece's icon in its rarity colour; a pick drops the piece into its strip slot with the `lock` clack and sparks.
- The aura emitters moved out of `GunView` into `scenes/fx/AuraEmitter.ts`, shared by the gun and the doll (same look).
- `BuildSheetData.equipment` is now the raw equipment (`Item | null` per slot); `EquipmentView` is gone.
- Tests: `tests/unit/gearStyle.test.ts` (slot kind and rarity colour for every theme and legendary, element gear's aura, only legendaries glow).

### The drawn gun: chambers, cartridges and element auras (VISUAL_PLAN V5b)

The user found the gun on the level-up screen and the build sheet too plain (a row of coloured boxes) and wanted modules to slot into the gun's chambers and show their element.

- `GunView` (`scenes/gun/GunView.ts`) draws the gun for both screens: a walnut stock and grip with the Core, a metal receiver and barrel with a recessed chamber per slot (rivets, bands, crit-chamber tag and ×strength kept), and a thinner muzzle tube with a knurled collar per piece and a crown. Slot centres and sizes follow the old layout maths, so drags, touch and tests are unchanged.
- Modules are glowing cartridges (brass end caps, a bright core, the name and level) with three level pips; level III pulses.
- Element auras from `ui/moduleStyle.ts` (pure, unit tested): fire = rising embers, poison = drips, frost = mist and ice glints, lightning = sparks and jagged arcs; a hybrid gives off both parents' auras in its colour; grey modules get a metal gleam. Stronger at higher levels, halved with "Reduce effects". One emitter per aura kind per screen, stepped on a 60 ms timer; the auras keep running through redraws.
- Slotting in: a new module drops into its chamber and locks with a new `lock` clack, a puff and an aura burst; a replaced module pops out of the top first; an upgrade spins the cartridge and flares its aura; in a Mutation the parents lift out as the orbs and the hybrid drops in.
- Tests: `tests/unit/moduleStyle.test.ts` (every module has a style, hybrids show both parents, rates rise with the level).

### UI juice: tactile screens, pick VFX and sound, mutation animation (VISUAL_PLAN V5)

The user wanted the UI to feel tactile, and wanted picks and Mutations to show what happened: before, every screen was flat boxes with a colour change on hover, an upgrade was a white flash on one slot, and a Mutation looked exactly like an upgrade.

- **Shared kit:** `ui/juice.ts` (`makePressable`, `dealIn`, `popIn`, `punch`, `shakeX`) and `ui/card.ts` (`createCardFrame`: shadow, coloured band, a face that lifts on hover; the hit area never moves). `createButton` uses it, so every button has hover, press and release feel; a click now only counts if it was pressed on that button. Disabled Market "Buy" buttons say no (error sound and a shake).
- **Level-up:** the overlay fades in; paths and cards are card frames that deal in (again after a reroll). A picked card flies into its slot, which flashes in the module's colour with a ring, sparks and embers; the other cards drop away. Perks pop and burst.
- **Mutation** (~1.2 s; any key or click skips it): both parents pulse in their element colours, two orbs arc into the first parent's slot, and the hybrid lands with a flash, two rings, a burst, a light shake (if screen shake is on) and a "MUTATION" banner naming the hybrid and its parents.
- **Chest:** cards flip open one by one with a burst in their rarity colour; rare and legendary ones sparkle (off with "Reduce effects"); a pick pops with a rarity burst. **Gun select:** cards deal in and the pick pops. **Market:** a buy pops the level and the silver count, with a coin sound. **Menu and pause:** buttons pop in.
- **In the world:** a gold burst and ring around the player on level-up, and a pulse in the pick's colour (the hybrid's for a Mutation) when the run resumes. New event `card:picked`.
- New synthesized sounds: `hover`, `deal`, `charge`, `impact`. Particles take an optional depth so overlay screens can draw them above their UI.
- Deviation: the slot flash is now about 0.5-0.7 s after a pick (the card's flight plus the flash), and about 1.25 s for a Mutation; input waits meanwhile (`levelUpSlots().busy`). The pick itself still applies at once.
- Tests: `__svan.uiFx()` reports the last UI animation; the Mutation e2e test checks the animation plays and that a key skips it. `upgrades.spec.ts` waits out a landing pick before pressing again (`notBusy`) and reads the screen state in one call, since the screen now stays open a little longer after a pick.

### Look: sharper ground, smoother and lighter vignette

The user saw blur in the valley. Two causes: the baked ground was drawn at half resolution and stretched 2x (grass, fallen leaves and pebbles came out muddy), and the vignette was 22 stacked ellipse strokes at 640x360, which showed as soft rings over the whole screen.

- The ground bakes at the largest scale one texture allows (4096 px, or the GPU's limit if lower), snapped to whole pixels per grass tile: 0.8 for the 160x90 map (was 0.5). Texture memory ~9 MB to ~38 MB; the frame cost is the same (still one full-screen image).
- The vignette is a smooth radial gradient on a canvas, clear in the middle and lighter at the edges (asked by the user); its numbers are `VIGNETTE` in `scenes/art/valley.ts`.
- The large soft patches are soft by design and unchanged.

### Fixes from the ultrareview of visual-polish

- Vignette radius was measured before the vertical squash, so the corners were solid dark and the clear middle was ~45% of the corner distance, not the documented 55%. Now `r = W / sqrt 2` in the squashed space; the vignette is lighter, as intended.
- Decor culling in `update()` uses the camera's scroll, not `worldView` (empty until the first render), so the first frame of a run no longer hides the decor around the player.
- `CellCuller.add()` after an `update()` now hides the shown range, so the next update cannot leave old items visible for good. Unit test added.
- Playwright's per-test budget is 90 s on CI and with `E2E_NO_GPU` (30 s otherwise), so the widened per-wait timeouts can actually be used.
- `tests/perf/profile.spec.ts` is skipped unless `PROFILE=1`, so `npm run test:perf` stays a quick FPS gate.
- Tests: 300 unit; visuals and smoke e2e specs pass.

### Performance: off-screen map decoration is no longer drawn

A frame profile (`tests/perf/profile.spec.ts`, local only) showed the game is light on a real GPU (2–5 ms a frame with 120 enemies), but on weak hardware (measured in software rendering) about 45% of the frame went to ~1,000 static decoration sprites (tufts, flowers, the pine and boulder rim, obstacles and their shadows) with only ~60 of them on screen: Phaser draws every visible object, on screen or not.

- New `CellCuller` (`src/core/cellCuller.ts`, Phaser-free): the decoration is sorted once into a 512 px grid and only cells near the camera (128 px margin) are shown, updated when the view enters another cell. `Arena` returns it as `decor`; `GameScene` updates it every frame. The look is unchanged.
- Result in software rendering: visible objects at idle 1,037 → 145; idle ~11 → ~16 FPS; 120-enemy fight ~9 → ~12 FPS.
- What remains on weak hardware: the full-screen layers (baked ground ~13% of the frame, light/vignette/mist/leaves ~13%), which a GPU draws for almost nothing.
- Tests: 6 unit tests for the culler (300 unit); every e2e spec passes one file at a time.

### Fix: CI e2e red since the valley visuals

GitHub's runners have no GPU, so the browser renders in software and the valley's full-screen layers (baked ground, light, vignette, mist) slow the game to well under real time (measured locally headless: ~0.6x game seconds per wall second; ~1x with those layers hidden). Frame deltas are capped, so the game clock fell behind wall time and tests that waited fixed wall-clock times ran out (5 failures on `main`).

- New `waitGameTime(page, s)` helper in `tests/e2e/helpers.ts`: waits on the run clock, not wall time. The dash test uses it, and its hit probe is now installed before Space is pressed (key events and evaluate calls reach the page by different routes). The invulnerability test waits for `invulnerable` to clear. The Training Ground meter waits until it is still for a game second before the reset.
- The workbench drag waits for the merge animation to end: `window.__svan.levelUpSlots()` now reports `busy`.
- Boss victory and results timeouts raised (a 2 s retake moment plus 1.5 s on the outcome, in game time).
- E2E tests boot with `?lite` (dev/test builds only, `liteRender` in `src/debug/testHook.ts`): no baked ground, light, vignette, mist or leaves. In software rendering that is ~50 FPS and real time against ~16 FPS for the full look. Gameplay is identical; `visuals.spec.ts` and the perf specs use the full look (`{ full: true }` in the helpers).
- CI runs e2e with one worker (browsers no longer share the CPUs for software rendering), job timeout 15 → 25 min.
- `E2E_NO_GPU=1` in `playwright.config.ts` renders in software locally, to reproduce CI timing.
- No game changes. Tests: player-and-gun, boss and playground specs pass one file at a time locally in software rendering; 294 unit.

## 2026-12-10

Merged to `main` (branches `declutter-fission` and `visual-polish`) so friends can playtest the live build.

### Visual polish V1: the autumn valley

The background, decided with the user: autumn dusk, procedural.
- **Ground:** dry autumn grass with soft lighter, darker and rusty patches instead of the dark green grid; dirt paths wind out from the Svan tower to every side of the map; fallen leaves, pebbles, dry grass tufts and a few late flowers, never on an obstacle. The same map always looks the same (seeded by the map id).
- **Buildings and rocks are drawn:** the Svan tower with its pyramid slate roof and battlements, stone houses with gabled slate roofs and chimneys, the church with its red roof, dome and cross, mossy faceted rocks, wooden fences. Each casts a shadow by its height (the tower's is longest). Collision is unchanged.
- **The edge of the map:** the ground darkens toward it, with boulders and pines standing half outside.
- **Mood:** falling leaves and low drifting mist (both off with "Reduce effects"), a soft vignette, and light that goes from late-afternoon gold to a rosy dusk as the boss nears.
- **Performance:** flat layers are baked once into one half-resolution texture (hundreds of overlapping soft sprites cost too much). 60 FPS (the cap) with 60 enemies on a laptop GPU; headless Chromium without a GPU drops from ~40 to ~12–15 FPS. Not checked on a phone yet.
- Tests: new `valley.test.ts` (scatter repeatable and off obstacles, winding paths, border points, the dusk light curve). Three e2e tests waited fixed wall-clock times, and failed once the slower software renderer let the game clock fall behind real time: the reload tests (`player-and-gun.spec.ts`) now wait on game state, and the scrap/chest test (`upgrades.spec.ts`) has a longer deadline.

### Visual polish V2: creatures and the Svan

The user asked for the enemies next (before the V1 valley) and for the hero. All drawn in code at boot; Phase 2 art can replace each texture.
- **Creatures from the folklore**, each built around its old shape and colour so they still read at a glance: the Kaji Imp (horns, bat wings, tail, toothy grin), Ali (a hooded hag seen from above, hair streaming behind, claws ahead), Ochopintre (a goat-legged forest spirit with curved horns, hooves and the horn on its chest), Rokapi (a hooded caster with a glowing staff), the Devi Brute (a three-headed giant) and the boss, the Devi Chieftain (five heads, a crown and a club).
- **The Svan:** the hero now looks like one: a round grey Svan felt cap with its dark cross, a beard, a chokha with cartridge holders (gazyri) and a dagger, and a rifle that turns with the aim instead of a grey bar. He faces where he aims and sways while walking.
- **Life:** creatures bob and squash, waddle while walking, face the way they go, squash when hit, and grow out of a puff of dust when they spawn. Elites wear a turning gold crown ring.
- **Deaths show what killed them:** ice shards when frozen, embers and ash when burning, a green splash when poisoned, otherwise debris in the creature's colour; bigger for elites and the boss.
- **Attack warnings:** Ochopintre's charge and Ali's dash paint their lane on the ground during the wind-up, filling as the attack nears; a Rokapi about to cast glows with a turning sigil.
- Code: `scenes/art/creatures.ts` (new), `enemy:killed` gains `status`. Deviation from the plan: no ground crack under spawns yet (it belongs with the V1 ground), and no elite trait icon.
- Tests: `enemies.test.ts` (the kill event's status, frozen > burning > poisoned); e2e `visuals.spec.ts` spawns every creature and the boss without errors (screenshots for review).

### Visual polish V0: shadows, particles, "Reduce effects"

First stage of the visual polish plan ([VISUAL_PLAN.md](VISUAL_PLAN.md), branch `visual-polish`; decided with the user: autumn dusk, procedural, juicy by default with an off switch).
- **Soft shadows** under the player, enemies (scaled to their size, the boss and elites included), pickups (shrinking as they bob up) and crates and powder barrels. Obstacles cast a shadow down-right, as from a low evening sun.
- **Particles:** a shared, pooled particle helper (sparks, puffs, debris, embers). First use: every kill bursts into a puff and debris in the enemy's colour, bigger for elites.
- **"Reduce effects"** in Settings (next to Screen shake): halves particles now, and will turn off ambient effects and trails as later stages add them. Older saves load with full effects.
- A cosmetic RNG for looks, kept apart from the run's seed, so effects never change a run.
- Decided: visual constants stay in the scene files, not `public/data` (they are not gameplay numbers). Deviation from the plan: "Reduce effects" does not turn off screen shake, which already has its own switch.
- Tests: `cosmeticRng.test.ts` (repeatable, not the gameplay sequence), a save test for the new setting's default, e2e `visuals.spec.ts` (kills emit particles, "Reduce effects" emits fewer, no console errors). New hooks `run.state().particlesEmitted` and `meta.setSettings()`.

### Element rework: Ember and Venom get their own jobs, every element gets visual impact

From a review with the user (2026-12-09): Ember and Venom felt the same. Both were plain damage over time, neither showed on the enemy (only small green numbers, the same for both), bullets never showed the barrel, and their levels added no damage (only max stacks or spread targets).
- **Ember Shot builds up and explodes:** at max stacks (5) the burn **ignites**, a 24-damage burst in 2.5 units around the enemy (itself included, ignoring defence), then the stacks reset. Max stacks no longer grow with level (that would slow the ignite down); levels add burn per stack, ignite damage and radius. Only Ember's burn ignites; hybrid burns (Plasma, Brimstone, Steam) don't, unless Ember is on the same enemy. Brimstone keeps its on-death burst: that one needs burn and poison and fires on death, while Ember's ignite fires on live enemies.
- **Venom Shot weakens and spreads:** poisoned enemies take **+15% damage** from everything but the poison (+5% per level), and the spread keeps it. Poison per second went from 8 to 6 at level I (+1.5 per level) to pay for it; the spread radius grows a little with level.
- **Visuals and sound:** bullets take the barrel's element and hybrid colors. Burning enemies are tinted orange with one flame per stack and a pulsing ring one stack before they ignite; poisoned enemies are tinted green with bubbles, and a ring at their feet while weakened. Ignites get a shockwave ring and a new `ignite` sound; a poison spread draws a green trail to each new host and plays a new `spread` sound. Damage numbers take their source's color (burn orange, poison green, lightning yellow, ignite big red-orange).
- Data: `barrelMods.json` Ember (`igniteDamage`, `igniteRadius`) and Venom (`vulnPct`), schema first. New `DamageSource` `ignite` (damage breakdown "Ignite (Ember Shot)"). GDD (barrel module table, new element-identity paragraph, flat-damage open question) and TDD (mod pipeline steps 7 and 8, damage sources, test list) updated.
- Tests: the pellet-rule burn test now ends in an ignite; new `modPipeline.test.ts` tests for the ignite (area, source, stack reset), hybrid burns not igniting on their own, Venom's weakening (not on poison), the spread keeping it and being recorded, and Venom Shot from the barrel applying it.

### Damage breakdown; 6-slot barrels; mobile verified

- **Damage breakdown** on the results screen (new DAMAGE column) and the build sheet (under the stats): the share of the run's damage from each source, biggest first (the gun by name, Split Shot shards, Ricochet, lightning chains, burn, poison, bursts, Grenade Mag, powder barrels). Players see what their build does; playtests give balance numbers. Every enemy hit now carries a `source` (`enemy:damaged`), counted by the new pure `DamageLog`; burn and poison ticks are dealt as two hits so they can be told apart. Test hook `run.damage()`.
- **Every gun has 6 barrel slots** (were Long Gun 8, Double Barrel 8, Scrap SMG 7 with the crit chamber). With no duplicate modules there are only 7 different ones (4 elements, 3 grey) and a Mutation turns two into one, so the old barrels could never fill; with 6, what to keep is a choice. More grey modules stay an open question.
- **Mobile:** played on a real phone by the user and it works, so the mobile play-test is done.
- Tests: new `damageLog.test.ts` (sums, order, lines); source tagging for gun, ricochet, shard, lightning, burn and poison in `modPipeline.test.ts`; e2e in `meta.spec.ts` (shooting fills the breakdown, build sheet and results screen show it).

### One upgrade rule for every gun part

From a review of the upgrade system: five different max-level rules, four words for "level", duplicate modules that stacked (except a second Ricochet, which did nothing), placement machinery that only served adjacency, final hybrids and a plain Core Tier stat card all broke the pattern. Decided with the user on 2026-12-09:
- **One max level, III** (`config.slots.maxLevel`, was `maxElementTier`) for elements, hybrids, grey modules, muzzle pieces and support perks (the registry checks every perk has that many levels). Levels read the same everywhere: roman numerals, "III MAX" at the top. Items keep their own levels (rarity depends on levels 3 and 5).
- **A card for something the gun has always upgrades it**, wherever it is dropped, and a maxed thing is never offered (Fission skips it too). No duplicate modules or pieces any more, which also fixes the wasted second Ricochet.
- **Hybrids grow:** a Mutation makes the hybrid at level I, and its card (Favor of the Gods, offered once owned) takes it to III. Hybrid base numbers were rebased to their old level-III values, so a fresh hybrid is exactly as strong as before.
- **Mutation without adjacency:** any two different maxed elements can mutate. Each Mutation card names its hybrid ("Plasma: Ember Shot III + Thunder Spark III") and applies on click.
- **The barrel and the muzzle are sets:** upgrade and Mutation cards apply on click; a new module or piece clicked goes into the first empty slot, and only a full row asks which one to replace. Insert-and-slide, moving and swapping are gone.
- **Paths split by job:** Favor of the Gods = what happens on a hit (elements, hybrid upgrades, grey modules, Mutations); Gunsmith = the shape of the shot and handling (muzzle pieces, magazine work). A path with nothing to offer is hidden; if neither has anything, the level-up passes silently.
- **Core Tier removed** (+10% damage / +5% fire rate per tier, up to V): `guns.json > tierBonus`, `config.slots.maxCoreTier`, the card, and the Core Tier shown on the level-up screen, build sheet, HUD, results screen and Training Ground panel. The core box now shows the gun's name. Balance: guns lose up to +40% damage / +20% fire rate late in a run; watch for it in the playtest.
- Card text: upgrade cards say "UPGRADE → II" and show the numbers at the new level; new ones say "NEW".
- Data: `cards.json` paths and `typeWeights` (new `hybrid`, no `coreTier`, grey 3 → 2); `CardTypeSchema` gains `hybrid`. Code: `fusion.ts` rewritten (`place`, `mutationOptions`, `mutate`, `firstEmpty`, `ownedIndex`; `neighbours`, `moveModule`, `previewMutate`, `Side` removed), `build.ts` (`needsSlot`, `openPaths`, `applyCard(data, target, card, slot?)`, no `swapSlots`), `muzzle.ts` (`placeMuzzle`/`previewMuzzle` take the max level, no `moveMuzzle`), `computeWeaponStats(gun, stats, mods)`.
- Tests: `fusion.test.ts` and `build.test.ts` rewritten for the set rules (the card-draw property test also checks the max level and no duplicates); muzzle, Fission, weapon and Frostbite tests updated; e2e: new level-up tests for click-to-upgrade, Mutation on click and fill/replace (`upgrades.spec.ts`), and the workbench test for the set rules (`playground.spec.ts`).

### Every barrel slot open from the start

- Removed the barrel slot level locks (4 slots at the start, then one more at levels 4, 7, 10 and 13). A locked slot did nothing but show "Lv 7": the barrel already fills up one module per level-up, so the lock only got in the way of placing and sliding modules.
- Gone with them: `config.json > slots.barrelUnlockLevels` and its registry checks, `slotUnlockLevels`, `openSlots`, `allOpen`, the `open` parameter of `place`, `previewPlace` and `applyCard`, and the locked-slot look and the unlocked/unlockLevel hooks of the level-up screen.
- Tests: the slot-unlock tests and the two locked-slide tests are removed (276 unit tests, was 280); the slide test now checks right-first sliding on an open barrel; the card-draw property test places modules in any slot. Also fixed a flaky Training Ground e2e test: it now waits for the Ember Shot burn to stop ticking before checking that "Reset meters" clears the meter.

### Double Barrel: one barrel instead of two halves

- The Double Barrel's barrel was split into two halves of 4 that took turns shot by shot, but both halves shared one muzzle. That only meant half the slots on every shot, plus extra rules (nothing fused, mutated or slid across the gap) and a split on the screens, without any real choice. It is now one 8-slot barrel like the Long Gun. It still stands out through its core (6 pellets, strong knockback, 2 shells, fast reload) and its starting Grenade Mag; the gun select card now says "Starts with Grenade Mag".
- Considered instead: two barrels each with its own muzzle. Rejected for now: it adds a which-barrel choice to every muzzle card and a second muzzle row, right after the declutter.
- Removed the split-barrel ("chains") concept entirely: `guns.json > barrel.chains` and its registry check, `BarrelLayout.chains/slotsPerChain`, `chainOfSlot`, `chainForVolley`, the `chain` field on shots, bullets and barrel modules, the chain gap in fusion, the LEFT/RIGHT BARREL tags and the gap drawn on the level-up screen and build sheet. Slots now open left to right (after a crit chamber).
- Tests: the Double Barrel unlock test now checks it opens like the Long Gun; the mutation test checks the middle slots can mutate.

### Dash with a cooldown

- New **dash** to make movement more dynamic: Space (or Shift) on PC, a DASH button on touch (right edge, below RELOAD). A 3.5-unit burst in 0.18 s the way the player walks (or aims, when standing still). Hits are ignored during the dash, so you can go through enemies, shots and slam rings; it also ignores the Rokapi slow. Walls still stop it. Cooldown 2.5 s from the start of the dash.
- Feedback: blue afterimages along the path, a whoosh sound, and a thin cooldown bar under the HP bar that turns bright when the dash is ready. A new tutorial prompt at 0:22.
- Settles the GDD's open "dodge roll" question (it is a dash, not a roll, and there are no stamina charges).
- Data: `config.json > dash` (distance, durationSec, cooldownSec, invulnerable), with a registry check that the cooldown is at least the duration. New event `player:dashed`, new input field `InputState.dash`, `PlayerHealth.evading`. Test hook: `state().dashing`, `state().dashReady`.
- Tests: new `dash.test.ts` (direction, speed, duration, cooldown, distance covered); `spawnDirector.test.ts` counts the extra prompt; e2e: dash with Space in `player-and-gun.spec.ts` (distance, hit ignored, cooldown) and the DASH button in `touch.spec.ts`.

### Fittings removed (streamlining the barrel)

- Removed the three **fittings** (Booster ▶, ◀ Brace ▶, Overcharger), the modules that made their left/right neighbours stronger or weaker. The barrel felt messy: placement puzzles added clutter without adding new effects. Barrel modules: 4 elements, 6 hybrids, 3 grey (13, was 16).
- Where a module sits now only matters for a Mutation (two maxed elements side by side). Per-slot strength `k` stays for the SMG crit chamber and element themes.
- Gone with them: the `fitting` family and card type (`barrelMods.json`, `cards.json > typeWeights.fitting` and the Gunsmith path), `Pipeline.fittings`, the fitting card text, and fitting labels on the level-up screen, build sheet and Training Ground panel.
- GDD and TDD updated. Tests: fitting tests in `modPipeline.test.ts` replaced by a "neighbours never change strength" test; `fusion`, `fission`, `build`, `data` unit tests and the barrel-layout e2e test in `upgrades.spec.ts` no longer use fittings. The Training Ground e2e test drags muzzle chips from one row higher (the fitting row is gone).

### Fission orbs (replace the Tinker card)

- Borrowed from Ball x Pit. A **Fission orb** drops during the run, about once a minute: none from ordinary kills before 0:50, then a 55 s gap, then 2% per kill, and the first kill after 80 s always drops one (pity timer). Every elite drops one. None during the boss fight.
- Picking one up gives 1–5 random +1 upgrades (weighted towards 1–2) to things the player owns: barrel modules (+1 tier, elements stop at III), muzzle pieces, support perks (up to their max) and worn items (+1 level, rolling the extra stat at 3 and 5). It applies on the spot with **no pause** and a banner lists what went up. With nothing to upgrade it gives 25 scrap.
- **The Tinker level-up card is removed**: Fission does its job, and level-ups stay pure choices with one pause fewer.
- The build sheet's TINKER column became FISSION (one line per orb). The Training Ground panel has a "Drop Fission orb" button. New orb texture (violet core in a ring of the four element colours) and sound.
- New data `drops.json > fission` (schema, and a registry check that `minGapSec < maxGapSec`). New event `fission:applied`. Test hook: `run.dropFission()`, `run.fissions()`.
- Not built: Fusion (two maxed modules in one slot) and gear evolution. They stay open ideas.
- Tests: new `fission.test.ts` (candidates, caps, counts, item extras, drop timer and pity gap); new e2e test in `items.spec.ts` (orb picked up, upgrades applied, no pause, build sheet).

### Declutter: fewer upgrades that did the same job

77 upgrade sources down to about 65, so each one is distinct.
- **Barrel vs muzzle:** the barrel now decides what happens on a hit, and the muzzle decides the shape of the shot.
  - Removed Twin Shot (same job as Flared Muzzle), Long Rifling (Rifled Crown) and Heavy Slug (Heavy Crown).
  - Grey modules: Ricochet, Piercing Bore, Split Shot.
- **Mirror fittings:** removed ◀ Booster and Siphon. Modules can be moved freely, so a mirror never offered anything new. (The remaining fittings were removed later; see *Fittings removed*.)
- **Muzzle:** Scatter Mouth merged into Flared Muzzle, which now has −15% damage per bullet (−8% per level). There are 6 pieces.
- **Minor stats:**
  - Removed bullet speed (Far Ring, the extra stat, the Market buff) and reload speed (the extra stat, the Market buff). Bullet speed now comes only from the Rifled Crown, and reload from Quick Hands and the Hat of Focus.
  - The Hat of the Tower Keeper's main stat is damage instead of reload speed.
  - Pickup radius and scrap gain are no longer extra stats; each still has a Market buff and an item theme.
  - Items roll 6 extra stats: move speed, damage, fire rate, max HP, HP regen, armour.
- **Name clash:** Wolf Cloak (max HP theme) was renamed **Burka** (the Georgian felt cloak), so it no longer sounds like the Wolf-pelt Cloak legendary.
- **Save v2:** loading a v1 save refunds the silver spent on the two removed Market buffs, at their old costs.
- The build sheet drops the Bullet speed stat row.
- Tests (276 unit in total):
  - The data scope test now expects 4/6/3/3 modules and 10 buffs.
  - Unit and e2e tests that used the removed modules now use the remaining ones.
  - New save-migration test.
  - The workbench e2e follows the 6-piece muzzle row.
  - Every e2e spec passes when run one at a time.

## 2026-11-23

### Invulnerability after a level-up or chest

- Playtest: after picking an upgrade the run resumes straight into the horde, which is chaotic. Closing a level-up or chest screen now gives 2.5 s of invulnerability (`config.json > player.afterChoiceInvulnerableSec`). The player blinks as after a hit. It never shortens a longer window already running (e.g. a revive). Several queued level-ups give one window at the end, not one each.
- Tests: 2 new PlayerHealth unit tests (272 total); the level-up and chest e2e tests check the window.

### Mobile: twin-stick touch controls

- Phones and tablets play with two floating sticks: left thumb moves (analog, so moving at partial speed now works), right thumb aims, and pushing it past `config.touch.fireThreshold` fires. With no right thumb the gun faces the way the player walks. RELOAD, BUILD and pause (II) buttons sit on the right edge. Twin-stick was chosen over auto-aim (the GDD had assumed mobile would need auto-aim).
- Detection: Settings > Controls is Auto (default), Touch or Keyboard & mouse. Auto checks whether the main pointer is a finger at startup, then follows the last device used, switching mid-run. `?touch` forces touch mode for testing on a desktop.
- Phone page: no pinch zoom or scrolling, fullscreen on the first touch (where the browser allows it), a "turn your phone sideways" message, and the run pauses while the phone is upright. Tutorial prompts have touch versions (`timeline.json > touchPrompt`).
- Fix found on the way: the build sheet could only be closed with C or Esc, which a phone doesn't have. It now has a Close button.
- New data: `config.json > touch` (stick radius, dead zone, fire threshold). New setting `controls` (defaults to `auto`, so older saves still load).
- Tests: 270 unit tests (new `inputMode.test.ts`: device guess, mode, stick maths, save default). New `touch.spec.ts` drives real multi-touch through Chrome: both sticks at once, the three buttons and the Settings row. Every e2e spec passes when run one at a time.
- Not tested on a real phone yet.

### Progress tracking docs

- `docs/ROADMAP.md` (Now / Next / Backlog / Open questions) and this changelog replace the Phase 1 plan's log, which moved here. `PHASE1_PLAN.md` and its CSV are archived.

### Items (gear) (built 2026-11-22, merged after a few days of playtesting)

- Built the GDD Gear section. `items.json` (zod schema, registry cross-checks): 6 paper-doll positions, 14 themes (Frost Chokha added for the fourth element), 10 extra stats, 5 legendaries with passives, chest kinds, salvage and supply chest timing. Rules in `systems/items.ts` and `systems/passives.ts` (pure, unit tested).
- Items level with no cap; rarity follows the level (extra stats rolled at 3 and 5). Element themes scale their element's modules and hybrids like a fitting. Legendary passives: Tower Keeper, Wolf-pelt Cloak, Ember Smith (fire modules count tiers higher), Feast (scrap heals), Mountain Runner (charged shot pierces all); the HUD shows them at work.
- Chests open a new ChestScene: 3 choices, each a new item (compare view against the worn one, which is salvaged into scrap) or an upgrade. While a slot is empty one choice always fills one. Elite chests give at least Magic. Supply chests land every 45 s from 0:45 to 5:20 near the player (7 + 2 elites = 9 chests per full run, GDD target 8–10).
- Run stat cards (blessings) are removed from Favor of the Gods and from the code; run stats come from items. The build sheet shows the paper doll filled, a GEAR column and Tinker; the Training Ground panel has an Items section (any theme or legendary at any level).
- Deviations: no boss chest (the run ends on the boss's death, so it could not be used); legendaries come from elite (25%) and supply (4%) chests instead. Salvage is scrap (the GDD's open question). All chest/legendary numbers are first guesses for the balance pass.
- Tests: 257 unit tests (new `items.test.ts`); new `items.spec.ts` e2e (chest, upgrade, supply chest, build sheet); the elite chest e2e now picks on the chest screen. Every e2e spec passes when run one at a time.

## 2026-11-21

### Code review fixes (branch `barrel-fusion`)

- Statuses from several modules now merge (strongest burn damage / stack cap, strongest poison, spreading kept), so module order never changes a hit. Steam bursts when a hit freezes the enemy, whichever module froze it.
- Tinker never promises more upgrades than a module's cap allows (and `isCardValid` checks it).
- Slot unlocks are an order: the SMG crit chamber opens at level 1, and Double Barrel halves take turns (before, the right half was empty until level 4, so every other shot had no modules). Inserts never slide across a locked slot.
- Brimstone's death burst only for enemies Brimstone itself hit (its chain; a crit-chamber Brimstone only on crits), at that hit's strength.
- Frostbite's poison bonus ends with its poison. A Mutation placed by number key uses the default side, not the mouse position.

### Temporary soundtrack (branch `barrel-fusion`)

- One looping track for the whole game: `public/audio/run.mp3` (the user's Suno track "Towers of Stubborn"). Loaded in the background when the menu first opens, so boot does not wait for it; plays after the first click (browser audio unlock).
- Settings: Music volume and a mute toggle (saved; `musicVolume` / `musicMuted` default in the schema, so older saves stay valid). M mutes anywhere.
- Skipped under automation (`navigator.webdriver`); `tests/e2e/music.spec.ts` hides that flag to test the real path.

### More sound effects (branch `barrel-fusion`)

- Still synthesized with WebAudio (no files). New: crit, lightning zap, freeze, burst (Steam/Brimstone), grenade throw, enemy shot, silver, heal (kubdari), hunting horn, chest, elite arrival, boss arrival, victory, defeat, menu click, and level-up screen sounds (path choice, grab, place, upgrade, Mutation, replace, refused drop, reroll).
- One shared sound bank per game (`sfxFor`); combat sounds vary their pitch slightly. The Training Ground panel has a Sound test.
- Music is not added yet (the user is choosing a source).

### No automatic merging; upgrades by drop; Mutation (branch `barrel-fusion`)

- Playtest: modules merging by themselves took control away, and hybrids came too early and too strong.
- Nothing merges by itself. A module card dropped onto the same module upgrades it one tier. Elements cap at tier V (`config.slots.maxElementTier`); grey modules have no cap.
- Mutation (new Favor of the Gods card, `typeWeights.mutation`): dragged onto two different elements at tier V side by side, they become their hybrid at tier V; offered only when such a pair exists. Hybrids are final.
- Moving a module only moves or swaps it. `cards.fusesWithOwnedMult` → `upgradesOwnedMult`; module cards say CAN UPGRADE. Tinker only raises modules below their max.
- Tests: `fusion.test.ts` rewritten; Mutation in `build.test.ts`; e2e upgrade-by-drop and Mutation drag.
- Same day, after playtest: the element cap went from V to III (`maxElementTier: 3`); at V no mutation happened in a run. Hybrids are made at III.

### Frost, the fourth element (branch `barrel-fusion`)

- Frost Shot: chill stacks slow enemies; full stacks freeze (no movement or actions, no contact damage, +shatter hit damage). Freeze immunity after a freeze (`config.combat.freezeImmunitySec`), slow cap (`maxChillSlow`); the boss is only slowed.
- Hybrids: Steam (fire + frost: burn, chill, steam burst on freeze), Frostbite (poison + frost: poison ×2 on chilled enemies), Hailstorm (lightning + frost: chains chill everyone reached). 21 barrel modules now (4 elements, 6 hybrids).
- Visuals: chilled enemies tinted blue, frozen ones filled ice-white, a pale flash when one freezes.
- Tests: `tests/unit/frost.test.ts`.

### Level-up paths and the build sheet (branch `barrel-fusion`)

- A level-up (and a chest) first asks for a path, then shows 3 cards from it: **Favor of the Gods** (elements and blessings, i.e. the run stat cards) or **Gunsmith** (grey modules, fittings, muzzle pieces, magazine work = support perks, Core Tier, Tinker). `cards.json > paths`; the registry checks every card type is in exactly one path. Tinker has its own weight (`typeWeights.tinker`).
- The build sheet (C) is redrawn: equipment paper doll (Svan Hat, Cloak, Chokha, 2 Rings, Boots; empty until items exist), stats, blessings and Tinker, magazine work, and the gun as core → barrel → muzzle.
- Tests: path unit tests in `build.test.ts`; e2e path choice. The e2e `pickFirst` presses '1' up to 5 times (path, card, slot, confirm).

### Muzzle slots (branch `barrel-fusion`, part of the upgrade system)

- Every gun ends in muzzle slots (Long Gun 3, Double Barrel 2, Scrap SMG 3). 7 muzzle pieces in `muzzles.json`, each with an upside and a downside; all fitted pieces stack on every shot, with floors so stacked downsides never break the gun.
- A muzzle card dropped on the same piece upgrades it (no cap), on an empty slot fits it, on another piece replaces it (with a confirm). No fusing. Muzzle cards come from level-ups.
- The Long Gun's "last barrel slot ×2" twist is removed (its muzzle replaces it). The Double Barrel starts every run with Grenade Mag level 1 (`guns.json > startingSupport`).
- Level-up screen: the gun reads left to right as Core, barrel, muzzle. The Training Ground workbench has a muzzle row, and the panel a Muzzle section (piece + level per slot, stacked total).
- Tests: `tests/unit/muzzle.test.ts`; e2e muzzle upgrade by drag, workbench muzzle fit/upgrade/remove. `window.__svan.levelUpSlots()` gives slot centres to e2e tests.

## 2026-11-20

### Barrel fusion replaces operators, slot order, levels and the magazine (branch `barrel-fusion`)

- Design change after playtest: the left→right operators were hard to reason about. Modules now **fuse on contact**: tier = copies fused in, with no cap, and tiers add (Fire 2 + Fire 1 = Fire 3; Fire 3 + Thunder 2 = Plasma 5). An equal-tier, capped version was rejected because the last slots of a full barrel could never max out.
- 3 elements and 3 hybrids (Plasma, Brimstone, Blight Arc), 6 grey modules, and 5 directional fittings (Booster ▶/◀, Brace, Overcharger, Siphon) that scale their neighbours. Numbers are base + perTier × (tier − 1) in `barrelMods.json`.
- The magazine is gone: its 6 mods are support perks (no slot, 3 levels, `supportPerks.json`). Barrels are 8 / 8 / 7 with slots unlocking at levels 1, 4, 7, 10 and 13. The gun twists stay (muzzle, crit chamber, Double Barrel halves; nothing fuses or boosts across the gap).
- Level-up screen: pick a card; a module card asks for a slot, with a hover preview of the fusion cascade, by click or number key; a replace asks twice; swaps fuse too. The Training Ground panel has tiers, a "fuse on place" option and support perks.
- Tests: 198 unit tests (new `fusion.test.ts`; `operators.test.ts` removed). Every e2e spec passes when run one at a time, including a fusion placement test and a layout screenshot per gun.
- Balance is untested: hybrid and fitting numbers are first guesses, to tune in the Training Ground.
- Playtest change (same day): a hybrid grows **only from the same hybrid**. Feeding it a parent element (Plasma II + Thunder → Plasma III) felt wrong, so elements no longer fuse into a hybrid.

### Dev tool: Training Ground (branch `dev-tools`)

- Menu > Training Ground: always in `npm run dev`; on the hosted build only with `?dev`. A small open map (`maps/playground.json`) with no spawn timeline, no drops, no level-ups, god mode on and market buffs off by default.
- Immortal dummies from `data/playground.json`: plain, armoured (defence 8), a pack of 6 (pierce, split, ricochet, chains, explosions) and a moving one. They refill instead of dying, and each full hit still counts, so DPS is not capped by HP.
- `DpsMeter` (pure, unit tested): rolling DPS, session average, peak, total, hits, crits and status damage. A label over each dummy kind; the pack's numbers are its six members added up. `enemy:damaged` now carries the enemy `uid`.
- F2 HTML panel: gun, every slot (mod, level, order), Core Tier, perks (C/R/E), Reset build/perks/meters, Respawn dummies, Clear/Spawn enemies, God mode, Market buffs, and an all-target readout. The slot tag logic moved to `cardText.barrelSlotTag` (shared with the level-up screen).
- Tests: 182 unit tests, new `playground.spec.ts` (3). Every e2e spec passes when run one at a time.

### Barrel redesign: operators and gun twists (design change after playtest)

- Option A chosen: four operator mods (Amplifier, Hammer Spring = every Nth shot, Death Trigger = on kill, Echo Chamber) that change only the slot to their right. Operators never stack, and an operator never reaches into the other chain.
- Gun twists: Long Gun 6+2 with a ×2 muzzle; Double Barrel 6 (2 chains of 3, alternating shots) + 2; Scrap SMG 3 + a ×3 crit chamber + 3 magazine. All within the `config.slots.maxTotalSlots` cap of 12. All layout numbers are data in `guns.json` > barrel.
- The level-up screen sizes slots to the gun, tags MUZZLE / CRIT CHAMBER / LEFT and RIGHT BARREL, and marks operators with "→" or "(no target)". Gun select shows slots and the twist.
- Tests: 169 unit tests (new operators.test.ts covers the user's Fire | ×2 | Lightning example, each operator, and each gun twist). upgrades.spec passes, including a layout screenshot per gun.
- Balance note: barrel lengths now differ, so the T36 playtest should compare guns at the same run time.

### T38 done: hosted

- Repo: https://github.com/nikaTukhashvili/svan-and-gun (public).
- Playable: https://nikatukhashvili.github.io/svan-and-gun/
- `.github/workflows/deploy.yml` runs unit tests, builds and publishes `dist/` to GitHub Pages on every push to `main`. It is separate from CI, so flaky e2e cannot block a deploy.
- The first CI run on GitHub passed everything (lint, format, types, unit, all e2e).
- Phase 1 is now in playtesting: T36 balance pass and the T37 gun-feel check.

### T35 done, T37 in progress

- T35: placeholder sound effects synthesized with WebAudio (no audio files), routed through Phaser's master volume so the volume setting applies: shots (light/heavy), reload, hit, kill, hurt, level-up, pickup, explosion, boss slam, boss death. Each sound has a minimum gap so bursts stay readable. Enemies flash white on hit, and pooled damage numbers show crits (big, orange) and status damage (small, green). Screen shake follows the setting.
- Fixes: the boss was drawn with a missing texture (now its own hexagon). Powder barrels have a yellow hoop outline so they no longer look like enemies.
- T37 GDD acceptance checklist:
  - [x] Full run from main menu to results with no blocking bugs (e2e: smoke, boss)
  - [~] All 3 guns can be picked (e2e); *each feels different* needs a human playtest
  - [x] Barrel mods apply in slot order and swapping changes the result (unit tests for both orders; swap UI e2e)
  - [x] Level-up never offers an invalid card (property test, 300 seeds × 25 levels, including Tinker)
  - [x] Boss at 5:30; victory retakes the tower (e2e)
  - [x] Silver and buff levels persist after a reload (e2e)
  - [x] Market buffs change the next run's stats (unit + e2e)
  - [x] High-score table saves and sorts (unit + e2e)
  - [x] 90+ enemies at a steady 60 FPS (headed stress test: 120 enemies, 143.7 FPS average, minimum 100)
  - [x] Spawn timeline, enemy stats, mods and buffs live in data files (ESLint guards the pure layers; only cosmetic constants stay in code)
- Still open: T36 balance pass and the "feels different" check need playtests; T38 hosting needs a choice (itch.io or GitHub Pages, and an account). `npm run build` produces `dist/` (~417 KB gzipped).

### M5 done (T29, T31–T34)

- Save: one zod-validated JSON object in localStorage, with version + migrations. A broken save is backed up and reset, with a menu notice. If storage is blocked, the game keeps everything in memory and says progress won't be saved. It is written after every run and every market purchase or refund.
- Each run's results add silver and a high-score entry (top 10, "NEW BEST!" on the results screen).
- Market: 12 buffs, cost = base × 1.5^level, Buy, and Refund all. Buffs apply at run start through `metaBonuses`. Second Wind now works: one revive at `config.player.reviveHpFraction` (50%), with 2 s of invulnerability.
- Menus: main menu (Start, Market, High Scores, Settings, silver balance), gun select (story text card, 3 guns with stats, keys 1–3), high-score table, and settings (volume, auto-fire, screen shake, fullscreen; saved; also reachable from the pause menu).
- HUD: the build is shown bottom left (barrel slots, magazine slots, Core Tier). Screen shake on damage respects the setting.
- Tests: 157 unit tests. E2E: smoke, meta and upgrades files pass (run one file at a time).

### Design change (requested after the first playtest)

- All barrel and magazine slots are open from level 1 (`config.json` slots). Level-gated slots forced the barrel order instead of letting the player plan it.
- Card weights are now per type and shared across that type's cards. Before, every mod card carried the full type weight, so perks almost never appeared. The perk share went from 1 to 3.
- New perks: Felt Cloak (+1/2/3 armour) and Keen Eye (+10/15/25% scrap gain).
- New Tinker card ("Gunsmith's Whim"): 2 random level-ups for owned mods (the same mod can get both), offered as often as one perk, and only when some owned mod is below level 3. It is a safety pick when the other cards are poor.
- The GDD and TDD are updated to match. Unit tests: 146 passing.

### M4 done (T25–T28), plus T30

- The boss is a pooled enemy (`EnemySystem.spawnBoss`) driven by `BossController`, so bullets, the pellet rule, burn, poison and lightning all work on it. Phases change at 67% and 34% HP. Slam sends out an expanding shockwave ring (hits once); phase 3 slams twice. Boulders are telegraphed for 1 s, hurt on impact, and leave rubble that blocks bullets, enemies and the player for 10 s. Summons bring 8 Kaji. Enrage after 180 s adds +50% damage.
- Fix found by a unit test: the boss had skipped the "stop at the player's edge" rule and stood on top of the player.
- Timeline messages: tutorial prompts and the 5:00 bell warning appear as a HUD banner. The HUD shows a boss bar with phase markers. Regular spawns run at 50% while the boss lives.
- Victory: the horde flees, there is a 2 s "Tower retaken" moment, then the results screen. Defeat shows a 1.5 s overlay, then results. Results show score, stats, silver breakdown and final build, with Retry and Main menu.
- T30: score and silver formulas (`systems/score.ts`, unit-tested). Silver is not saved yet: that is T29, and `setRunRecorder` in ResultsScene is the hook for it.
- Pause: Esc, or automatically on window blur. Resume, or Quit run (counts as a defeat).
- Debug key B (with `?debug=1`) jumps to the boss.
- The last full e2e run was 24/25. The one failure was a timing-sensitive spawn check that only fails under heavy machine load; it is now loosened. That loosened version has not had a full e2e run yet: e2e runs (dev server + CPU-rendered Chromium) slowed the machine badly, so run them one spec file at a time.

## 2026-11-19

### M3 done (T16–T24)

- Levelling: linear XP curve from `config.xp`; several level-ups from one pickup are queued and shown one after another. Gunsmith's Chests queue a free card choice the same way.
- Card draw: valid cards are built first, then 3 distinct ones are picked by type weight. A property test over 300 seeds × 25 level-ups checks that an invalid card is never offered and the build never breaks a rule (no duplicate mods, max level 3, nothing in locked slots, Core Tier ≤ V). Rarity applies to run stat cards only (GDD).
- Level-up screen: keys 1–3 or click to pick, R to reroll, click two barrel slots to swap them, and a replace card asks which slot to replace. The OS cursor is shown on this screen (the run hides it behind the crosshair).
- Mod pipeline exactly as the TDD describes: onFire mods in slot order; bullets carry `fromSlot`; Split Shot shards and Ricochet bounces only carry later-slot mods. Ricochet redirects the bullet when it would stop. Unit tests cover both slot orders.
- Pellet rule: knockback and on-hit mods apply once per enemy per volley.
- Elements: burn stacks (capped, timer refresh); poison does not stack and spreads once on death with a fresh duration (spread poison cannot spread again); lightning chains to the nearest enemies and never hits one twice. All status damage ignores defence and ticks every 0.5 s.
- Magazine mods: Extended Mag, Quick Hands and Last Round change the weapon's numbers. Grenade Mag (thrown at the aim point when the magazine empties), Shock Reload (push-back on reload) and Scavenger (round back on kill) are triggered by the scene. The grenade's throw range and fuse moved into `magazineMods.json`.
- Drops: scrap by enemy type (elites ×5 plus a chest and 10 silver), a 5% silver chance, Kubdari heals 30, the Hunting Horn pulls in all scrap, and scrap merges above 200 pieces. Powder barrels explode (area damage to enemies, chain reactions); crates drop Kubdari, scrap or silver. Neither blocks movement.
- A basic HudScene now exists (scrap bar, level, HP, timer, kills, silver). T34 adds mod slots, tutorial prompts and the boss bar.
- Debug key L (with `?debug=1`) grants one level.

### M2 done (T11–T15)

- Enemies have no physics bodies either. `EnemySystem` is a pool of 150 plain structs: steering, positional push-out from obstacles (so they slide around rocks and houses), and soft separation through a typed-array spatial hash (2-unit cells, rebuilt each frame, no per-frame allocation). Only the player uses Arcade Physics.
- Behaviours: swarm and tank chase; flank circles, winds up (white flash), dashes and recovers; charge winds up inside its trigger range, charges, and is stunned (early if it hits a wall); caster keeps 6–8 units away, drifts sideways, and throws slowing curses (the player turns purple while slowed).
- Knockback applies once per enemy per volley, so six Double Barrel pellets push like one shot. Enemies stop at the player's edge instead of stacking on top of him.
- Elites: 5× HP, +1 defence, 1.4× size, gold ring. The trait comes from the timeline event: `fast` (1.3× speed) or `deathBurst` (a delayed explosion with a red danger circle; ignores defence). The Gunsmith's Chest drop comes with T24.
- Fix: Phaser's delta smoothing made the game clock run ~16% slow under uneven frame times, so `fps.smoothStep` is now off. GameScene still clamps each frame to 50 ms.
- T15 numbers (120 enemies, Scrap SMG firing constantly): game logic 0.55 ms per frame; real GPU (headed) average 143.7 FPS, minimum 100. Headless Chromium renders on the CPU (~45–50 FPS), which is why `npm run test:perf` runs headed and is not in CI. The ground grid is now one tiled sprite instead of a large Graphics.
- Debug: F3 toggles the overlay. `?debug=1` shows it by default and enables keys 1–5 (spawn 10 of each enemy), E (elite), T (+30 s), K (kill all) and G (god mode).

### M1 done (T05–T10)

- Bullets have no physics bodies. `BulletSystem` is a fixed pool of 400 plain structs moved by swept segments against an `ObstacleField` (the pure mirror of the map's obstacles), and `BulletView` draws slot i with sprite i. This is cheaper than Arcade bodies and cannot tunnel through fences. Enemy hits plug in through the `onSegment` callback in T11.
- The player is the only Arcade body so far: a circle colliding with static obstacle bodies and the world bounds.
- Added the `weapon:reloaded` event (reload finished) to the catalog and the TDD table.
- The Double Barrel's pellets fan evenly across the 30° cone with a little seeded jitter, rather than being fully random, so the spread pattern reads clearly.
- The bullet speed stat scales range as well as speed (GDD: Player character); Core Tiers are implemented in `computeWeaponStats` (Tier I = base).
- Placeholders until later tasks: Esc quits the run (pause menu T33), the end-of-run overlay stands in for the results screen (T28), and meta buffs are not applied yet (T31).

### M0 done (T01–T04)

- Stack as installed: Phaser 4.2.1 (pinned), Vite 8, TypeScript 5.9, zod 4, Vitest 5, Playwright 1.65, ESLint 10. TypeScript 5.9 instead of 7 because typescript-eslint supports TS < 6.1 only.
- ESLint enforces the TDD architecture: `systems/`, `core/` and `data/` cannot import Phaser, scenes or entities, or use `Math.random`, `Date.now` or `setTimeout`.
- Data: all 10 data files plus `maps/level1.json` have strict zod schemas and cross-file checks (unknown enemy ids, timeline gaps, mod level counts, description placeholders, player start inside an obstacle). Bad data shows an error list on screen at boot.
- Numbers the GDD did not give were filled in as first guesses for the T36 balance pass: knockback per gun, enemy radii and behaviour timings, boss attack numbers, scrap per enemy (Kaji 1 … Devi Brute 8), Kubdari/Horn drop chances, crate and powder barrel values, card type weights and run stat card values, Siege and Boss segment spawn rates.
- Deviation: Twin Shot level 2 now raises damage to 75% per bullet. In the GDD, level 2 changed nothing (the extra bullet only comes at level 3), which would have been a dead card.
- Follow-ups: Menu Start uses the Long Gun until gun select (T33). The `test:perf` script and FPS stress test move to T15. `GameScene` is a stub that T05 replaces.
