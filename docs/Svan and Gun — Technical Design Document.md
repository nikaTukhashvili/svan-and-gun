# Svan and Gun — Technical Design Document

Nov 19, 2026 · @Nika Tukhashvili

## Overview and tech stack

Phase 1 is a browser game built with Phaser 4 and TypeScript, bundled by Vite. Game logic sits in plain TypeScript systems that the Phaser scenes call, so the logic can be unit tested without a browser. All tuning numbers live in JSON data files, not code.

| Layer | Choice | Why |
| --- | --- | --- |
| Engine | Phaser 4, pinned to an exact version (4.2.1 was the latest stable in July 2026; check for a newer 4.x at T01) | Stable since April 2026 and the official choice for new projects; Phaser 3 ended at 3.90 (May 2025). Arcade Physics, scenes, input and groups are unchanged from Phaser 3 |
| Language | TypeScript, `strict` mode | Typed data model, safer refactors |
| Bundler / dev server | Vite | Fast hot reload, simple static build |
| Physics | Phaser Arcade Physics | Circle and box overlap is all a top-down survivor needs, and it is fast |
| Data validation | zod schemas for every JSON file | Bad tuning data fails at load with a clear message |
| Unit tests | Vitest | Same config as Vite; tests pure logic (damage, card draw, mod pipeline) |
| End-to-end tests | Playwright | Boots the game, drives menus, checks a run starts and a save persists |
| Lint / format | ESLint + Prettier | Consistent code |
| Hosting | Static site (itch.io or GitHub Pages) | Free, a link anyone can play |

**Phaser 4 notes for whoever writes the code.** Most Phaser examples online, and most of what an AI model remembers, are Phaser 3. The API is almost the same, but these differ:

- `setTintFill()` is gone: use `setTint()` plus `setTintMode()` (this matters for the hit flash).
- `Geom.Point` is replaced by `Vector2`; `Math.TAU` is now 2π.
- FX (Bloom, Shine, Circle), BitmapMask and custom WebGL pipelines were replaced by the filter system and render nodes. Phase 1 does not need them.
- WebGL is the only full-featured renderer; do not target Canvas.
- `SpriteGPULayer` can draw very large sprite counts in one call. Phase 1 does not need it at 90 enemies; keep it in mind if the stress test fails.
- When unsure, read the [migration guide](https://github.com/phaserjs/phaser/blob/v4.0.0/changelog/v4/4.0/MIGRATION-GUIDE.md) and the installed package's type definitions instead of guessing from Phaser 3 habits. Confirm `Graphics.generateTexture()` behaves as expected in T01.

**Targets:** desktop Chrome, Firefox and Edge; 1280×720 logical resolution, scaled to fit; 60 FPS with 90+ enemies and their bullets on screen.

## Architecture

```
Scenes (Phaser)      draw, take input, own sprites and physics bodies
   | call down            ^ listen to events
Systems (plain TS)   rules: weapon, mods, status, spawns, cards, score, save, market
   | read
Data + core          JSON data via DataRegistry, EventBus, ObjectPool, seeded RNG
```

Scenes call systems and react to their events; systems never touch Phaser scenes. That split lets every rule be tested in Vitest without starting the game.

To make that true in practice, files in `systems/` and `core/` never `import Phaser`. They work on small plain interfaces (for example `{x, y, hp, defence, status}` for an enemy), which the Phaser entities implement. Anything that needs a sprite, a physics body or the scene (spawning a pooled bullet, drawing a lightning line) is done by the scene or entity in response to a system's return value or event.

**Event catalog.** These are the EventBus events. Systems emit them; scenes and other systems listen. New events are added here first.

| Event | Payload | Emitted by | Main listeners |
| --- | --- | --- | --- |
| `player:damaged` | `{amount, hpLeft}` | Player | HUD, camera shake |
| `player:levelUp` | `{level}` | ProgressionSystem | LevelUpScene (queued) |
| `player:scrap` | `{scrap, toNext}` | ProgressionSystem | HUD |
| `player:dashed` | `{dirX, dirY}` | GameScene (Dash) | Sfx |
| `weapon:fired` / `weapon:reload` / `weapon:reloaded` | `{ammo, magSize}` | WeaponSystem | HUD, magazine mods (reload = started, reloaded = magazine full) |
| `mod:applied` | `{modId, slot, tier, fused}` | Level-up pick | HUD slot icons, fusion feedback |
| `enemy:damaged` | `{uid, x, y, amount, crit, byStatus, source}` | EnemySystem.damage | damage numbers, hit sound, DPS meter, DamageLog |
| `enemy:killed` | `{type, elite, x, y, byStatus, status}` | Enemy / StatusEffectSystem | DropSystem, ScoreSystem, poison spread, Scavenger |
| `timeline:event` | `{type, at}` | SpawnDirector | HUD warnings, audio |
| `boss:spawned` / `boss:phase` / `boss:dead` | `{phase, hpLeft}` | Boss | HUD boss bar, camera |
| `pickup:collected` | `{kind, value}` | DropSystem | HUD, ProgressionSystem |
| `run:ended` | `{result: 'victory' or 'defeat'}` | Player / Boss | GameScene → ResultsScene |

The EventBus is created per run and owned by GameScene. Every listener is removed when its scene shuts down. A global bus that survives Retry is the classic source of double-firing listeners in Phaser games.

## Project structure

Code is split by role: scenes draw and take input, systems hold the rules, entities are the things in the world, and data holds every number.

```
svan-and-gun/
  public/
    data/            guns.json, barrelMods.json, supportPerks.json, enemies.json,
                     boss.json, timeline.json, buffs.json, cards.json, items.json, drops.json,
                     config.json
    maps/            level1.json (bounds, player start, tower, obstacles)
  src/
    main.ts          Phaser game config, scene list
    scenes/          BootScene, MenuScene, GunSelectScene, GameScene,
                     HudScene, LevelUpScene, ChestScene, PauseScene, ResultsScene,
                     MarketScene, HighScoreScene, SettingsScene
    entities/        Player, Enemy, Bullet, Pickup, Boss, Obstacle
    systems/         WeaponSystem, ModPipeline, StatusEffectSystem,
                     SpawnDirector, EnemyAI, ProgressionSystem, CardDraw, Fusion,
                     DropSystem, RunTimer, ScoreSystem, SaveSystem, MarketSystem
    data/            zod schemas, types.ts, DataRegistry (loads + validates JSON)
    core/            EventBus, ObjectPool, RNG (seeded), math helpers
    ui/              small reusable UI pieces (button, bar, card)
  tests/
    unit/            Vitest specs for systems
    e2e/             Playwright specs
```

**Rules**

- Systems do not import scenes. Scenes call systems and listen to the EventBus.
- Entities hold state; systems change it. This keeps the rules testable without Phaser.
- No tuning number is written in code. Every number comes from `public/data` through the DataRegistry.
- All gameplay randomness goes through the seeded RNG in `core/`. `Math.random()` is allowed only for cosmetic effects.
- Input is read through a small `InputSource` interface (move vector, aim angle, fire, reload, pause, build sheet) so gamepad and touch can be added without touching the Player. Touch was added this way (2026-11-23, see Player > Input).

## Scenes and game flow

Each screen is a Phaser scene. GameScene runs the world; HudScene runs on top of it in parallel; LevelUpScene and PauseScene pause GameScene while they are open.

| Scene | Job | Started by | Mode |
| --- | --- | --- | --- |
| BootScene | Load and validate all JSON, load save, show errors if data is bad | Game start | Replaces |
| MenuScene | Start, Market, High Scores, Settings | Boot, Results, Market | Replaces |
| GunSelectScene | Pick 1 of 3 cores; builds the starting RunState | Menu | Replaces |
| GameScene | Map, player, enemies, bullets, pickups, spawn director, boss | Gun select, Retry | Replaces |
| HudScene | HP, ammo, scrap bar, level, timer, kills, silver, mod slots, boss bar | GameScene | Runs in parallel |
| LevelUpScene | 3 cards, reroll, slot view with barrel slot swap, replace prompt | `player:levelUp` event | Pauses GameScene |
| ChestScene | 3 gear choices (new item with a compare view, or an upgrade), the worn items below | A chest picked up (after any queued level-ups) | Pauses GameScene |
| PauseScene | Resume, Settings, Quit run | Esc | Pauses GameScene |
| ResultsScene | Victory/defeat, score, New best, build, silver; saves | `run:ended` event | Replaces |
| MarketScene | Buy buffs, refund all | Menu, Results | Replaces |
| HighScoreScene | Top 10 table | Menu | Replaces |
| SettingsScene | Volume, auto-fire, screen shake, fullscreen | Menu, Pause | Overlay |

**RunState** is one plain object created in GunSelectScene and passed to GameScene. It holds everything about the current run (core, slots, level, scrap, kills, silver picked up, time) and is thrown away at the end, after ResultsScene turns it into score, silver and a high-score entry. **MetaState** (silver balance, buff levels, scores, settings) lives in SaveSystem and outlives runs.

## World, physics and timing

The GDD gives sizes and speeds in units. In code, 1 unit = 32 px, so the player's 5 units/s is 160 px/s and the view at 1280×720 is 40×22.5 units. All data files stay in units; one helper (`u(n) = n * 32`) converts them.

### Map

- Phase 1 uses one handwritten `maps/level1.json`: map size, player start, tower position, and a list of obstacle rectangles and circles. There is no tile editor yet; Tiled can replace this later without changing the systems.
- Placeholder art is made at boot with `Graphics.generateTexture()` (coloured circles and squares per entity type), so no image files are needed.
- Visual polish (docs/VISUAL_PLAN.md, 2026-12-10) stays procedural and lives in `src/scenes` only. `scenes/fx/Particles.ts`: one pooled emitter per kind (spark, puff, debris, ember); `burst(kind, x, y, count, tint)` emits `count × intensity`, where intensity is 1, or 0.5 with `settings.reduceEffects`, read on every burst. `scenes/fx/cosmeticRng.ts`: a seeded RNG for looks, never the run's RNG, so effects cannot shift a run. Soft shadows: one `tex:shadow` ellipse, pooled per enemy, pickup and prop at `Depth.shadows` (between ground and obstacles); obstacles cast an offset shape. Visual constants (colours, counts, offsets) stay in the scene files, not `public/data`. Test hooks: `run.state().particlesEmitted`, `meta.setSettings(patch)`.
- Valley (V1): `scenes/art/valley.ts` draws the ground tile, decals, pines, boulders, vignette and one texture per map obstacle (by kind and size). `Arena` bakes the flat layers (grass, patches, paths, leaves, pebbles, rim shade) into one `DynamicTexture` at half resolution, once per map (`tex:bg:baked:<map id>`), drawn as one image; tufts, flowers, pines, boulders and obstacles are sprites. Obstacle collision shapes are now invisible Arcade shapes under the drawn images. Placement is pure (`scenes/fx/scatter.ts`: `scatter`, `windingPath`, `alongBorder`) with a cosmetic RNG seeded by the map id. `scenes/game/Ambience.ts`: a leaf emitter over the camera view and 3 mist blobs (off with `reduceEffects`), a vignette, and a full-screen MULTIPLY rectangle whose colour is `fx/light.ts > lightAt(timeSec / boss time)`.
- Creatures (V2): `scenes/art/creatures.ts` holds one `CreatureArt` per enemy id (and the boss), drawn into the enemy texture at boot; ids without art fall back to the plain shape with eyes. `SVAN` is the player texture and `drawRifle` the rifle (`tex:rifle`, an image the Player turns with the aim). `EnemyView` adds idle bob and squash, waddle, hit squash, mirroring and a spawn-in grow with a dust puff (it gets the `Particles`). `EffectsLayer.drawTelegraphs` paints charge and dash lanes during `windup` (length from the behaviour data) and a Rokapi cast sigil in the last 0.7 s of `castCooldown`. `enemy:killed` carries `status` (`frozen` > `burning` > `poisoned` > null, read before release) for the death effect.

### Collision matrix (Arcade Physics)

|  | Obstacles | Enemies | Player | Pickups |
| --- | --- | --- | --- | --- |
| **Player** | collide | overlap: contact damage | — | overlap: collect (inside pickup radius they fly to the player first) |
| **Enemies** | collide | separation force (not physics) | overlap: contact damage | — |
| **Player bullets** | overlap: destroy bullet | overlap: hit chain | — | — |
| **Enemy projectiles** (Rokapi, boulders) | overlap: destroy | — | overlap: damage | — |
| **Boss** | collide | — | overlap: contact damage | — |

Powder barrels are obstacles with HP: a bullet hit damages them and they explode on death.

### Timing and pause

- All gameplay timers (run timer, cooldowns, status ticks, spawn director) use GameScene's own clock and delta, so they stop when LevelUpScene or PauseScene pauses GameScene. Nothing uses `Date.now()` or `setTimeout` for gameplay.
- The frame delta is clamped to 50 ms so one slow frame cannot move everything a long way.
- The clamp alone does not stop tunnelling. A Long Gun bullet moves 30 units/s (960 px/s, more with the Rifled Crown), which is 16 px in a normal frame and 48 px in a clamped one, while a Kaji Imp is about 24 px wide. Bullets are therefore hit-tested as a swept segment from their previous position to their current one against enemy circles from the spatial hash, not with a plain Arcade overlap.
- When the browser tab or window loses focus, the game opens PauseScene automatically. This prevents a huge delta spike and an unfair death on return.

## Player, gun and projectile pipeline

A trigger pull becomes bullets in three steps: the Core builds a base shot, barrel mods change it in slot order, and hit effects ride on each bullet. Slot order matters because a bullet created by a mod only carries the mods in later slots.

### Player

- `Player` is an Arcade Physics sprite with a circle body. Stats are computed once per change (formula under Applying stats) and cached in `PlayerStats`, not recomputed every frame.
- Input: WASD to a normalised velocity vector; aim is the angle from the player to the mouse in world space; hold-to-fire or auto-fire from settings.
- Input sources (2026-11-23, GDD: Controls (mobile)). GameScene owns one `Controls` (`scenes/input/Controls.ts`), an `InputSource` that holds both `KeyboardMouseInput` and `TouchInput` and picks one each frame with `controlMode(setting, lastDevice())` from `systems/inputMode.ts` (pure, unit tested):
  - `deviceTracker.ts` is installed once in `main.ts`. It guesses the device at startup (`(pointer: coarse)` and `maxTouchPoints`; `?touch` forces touch), then listens to pointer events (not mouse events, which phones fake after a tap) and keydown.
  - `TouchInput`: a pointerdown on the left or right half of the screen claims the move or aim stick, centred where it landed; touches on its buttons (pause, build, reload, dash) are skipped. Stick pointers are **polled** each frame, so a thumb lifted while a modal scene had GameScene paused cannot leave a stick stuck down. `stickVector` clamps to `touch.stickRadius`, removes the dead zone and rescales to 0..1, so `moveX/moveY` now has length 0..1 (not just 0 or 1). Fire = aim stick strength ≥ `touch.fireThreshold`, or auto-fire.
  - `aimWorld` in touch mode is a point far along the aim (the grenade clamps to its throw range). The crosshair is drawn a fixed distance in front of the player.
  - Game config `input.activePointers: 3` (two thumbs and a button). GameScene pauses when touch mode is on and `scale.isPortrait`; `index.html` shows a rotate message and sets `touch-action: none`.
  - The setting is `settings.controls` (`auto | touch | keyboard`, default `auto`, so older saves stay valid).
- Damage taken: `max(1, hit − defence)`, then 0.5 s of invulnerability. HP 0 emits `run:ended {result:'defeat'}`.
- Dash (2026-12-09): `systems/dash.ts` (pure, unit tested) holds the direction (move input, or the aim angle when standing still), time left and cooldown. `InputState.dash` is an edge (Space/Shift, or the DASH touch button). Each frame GameScene runs `dash.update(dt)`, then `tryStart`; while active it moves the body at `distance / durationSec` (ignoring the Rokapi slow; Arcade colliders still stop it at walls), leaves an afterimage and sets `PlayerHealth.evading`, which makes `takeHit` return 0 without the hit blink. `player:dashed` plays the sound; the HUD reads `dash.readiness` (0..1).

### WeaponSystem: ammo and reload

- State: `ammo`, `magSize`, `reloadTimer`, `fireCooldown`. Firing is allowed when `ammo > 0` and the cooldown is done.
- Reload time is `gun.reload / reloadSpeed`; shots per second is `gun.shotsPerSecond × fireRate`. Higher stat values are always better.
- Reload starts on R or when the magazine hits 0. Support perks (were magazine mods) hook into these events: reload start (Shock Reload), magazine empty (Grenade Mag), last round (Last Round), kill (Scavenger). Extended Mag and Quick Hands simply change stats. `buildPipeline` turns `RunState.support` levels into `WeaponMods` and `SupportEffects`.

### Fusion and ModPipeline: the barrel (2026-11-20)

Two pure modules in `src/systems`:

- **`fusion.ts`**: the barrel rules (revised 2026-12-09: the barrel is a set). `maxLevel(data)` = `config.slots.maxLevel`, the one cap for every module (`maxTier` returns it). `place(build, slot, module)`: if the barrel holds the module, it goes up one level at its own slot (`canUpgrade`; nothing if maxed); else an empty slot takes it, or it replaces the module there. `mutationOptions(build)` lists every pair of different maxed elements (anywhere) whose hybrid the barrel does not hold; `mutate(build, {hybrid, a, b})` puts the hybrid at level 1 in the first parent's slot and empties the other. `firstEmpty`, `ownedIndex`, `previewPlace` (same logic on a copy), `tierParams(def, level)` (base + perTier × (level − 1), counts rounded).
- **`modPipeline.ts`**: turns the barrel into behaviour.

```typescript
interface ModSlot { id: string; tier: number }          // tier = level, 1..config.slots.maxLevel
interface SlotMod { slot; id; tier; p /* numbers at tier */; k /* strength */; critOnly }
interface Pipeline {
  layout; barrel: SlotMod[]; strength: number[]; // per slot, for the UI
  weaponMods; support: SupportEffects; deathBlast: { damage; radius } | null;
}
```

1. **Strength:** `k` starts at 1 (neighbours never change it; fittings were removed 2026-12-09). The SMG's last slot gets ×critChamberMult and `critOnly`; element themes multiply their element's modules.
2. **Base shot:** the Core makes its `ShotSpec[]`. (Split barrels / chains were removed 2026-12-09: every module applies to every shot.)
3. **onFire:** Piercing Bore adds pierce to the shots, scaled by `k`. Since the declutter (2026-11-24) the barrel only decides what happens on a hit; the shape of the shot (bullets, speed, damage trade-offs) is the muzzle's job.
4. **onHit:** `HitResolver.onHit` runs every on-hit module (elements, hybrids, Split Shot). `onStop` runs Ricochet when the bullet would stop. Slot order plays no part.
5. **Muzzle:** `buildPipeline` adds up the muzzle (`totalMuzzle`) into `Pipeline.muzzle` and `weaponMods.muzzle` (see below); `computeWeaponStats` applies it to the Core's numbers.
6. **Hybrids:** Plasma and Blight Arc call `StatusEffectSystem.chainLightning` with an `onReach` callback that burns / poisons every enemy reached; Brimstone burns and poisons, and `StatusEffectSystem.deathBlast` (synced from the pipeline each frame) bursts a burning, poisoned enemy on death. Bursts are queued in `status.blasts` for the effects layer.
7. **Ember and Venom (element rework 2026-12-09):** `applyBurn(e, dps, sec, maxStacks, ignite?)` stores Ember's ignite on the enemy (`igniteDamage`, `igniteRadius`; strongest wins, cleared when a new burn starts); when the stacks reach `burnMax` with an ignite stored, it bursts through `StatusEffectSystem.burst(..., kind 'ignite')` around the enemy (itself included), and the stacks reset. `applyPoison(..., vuln)` stores Venom's weakening in `Enemy.poisonVuln`; `EnemySystem.damage` multiplies every non-poison hit on a poisoned enemy by `1 + poisonVuln`. Spread poison keeps it. Each spread is pushed to `status.spreads` (dead → new host) and a `spread` blast, for the effects layer. Blast kinds: `burst`, `ignite`, `freeze`, `spread`; GameScene plays the sound of the same name.
8. **Element visuals (scenes only):** `BulletView.sync(colors)` tints bullets with the barrel's element and hybrid colors (`barrelMods.json > color`, one per bullet in turn, cached per pipeline in GameScene). `EnemyView` adds `burning` and `poisoned` tints (alternating when both). `EffectsLayer.draw(..., enemies)` draws flames per burn stack, an ignite warning ring one stack before the cap, poison bubbles and the weakened ring, plus `ignite()` shockwaves and `poisonSpread()` trails. `DamageNumbers.spawn(..., source)` colors numbers by `DamageSource`.

**Resolution rules**

- Loop guard (replaces the old "children only get later slots" rule): child bullets (generation ≥ 1) never split and never bounce. Ricochet bounces reuse the original bullet. The generation cap and children-per-hit cap stay as safety nets.
- Ricochet triggers only when the bullet would otherwise be destroyed (its pierce is used up), and aims at the nearest enemy not yet hit by this bullet.
- A child bullet keeps its parent's damage multiplier from the mod that made it (shards 30%, lightning 50%) and its parent's `volleyId`.
- Pellet rule: on-hit modules trigger at most once per enemy per `volleyId`.
- Any build change rebuilds the pipeline; bullets in flight read the new pipeline on their next hit.
- Defence is subtracted from bullet, shard, ricochet and lightning damage (minimum 1). Status ticks, explosions and Brimstone bursts ignore it.

Scrap fills a level bar; each level opens LevelUpScene with 3 cards from CardDraw. CardDraw builds the list of valid cards first and only then picks, so it can never offer an invalid card.


### Muzzle (2026-11-21)

`src/systems/muzzle.ts` (pure): `RunBuild.muzzle: (MuzzleSlot | null)[]` with `MuzzleSlot { id; level }` (up to `config.slots.maxLevel`). The slot count comes from `guns.json > muzzleSlots`.

- `previewMuzzle` / `placeMuzzle(muzzle, i, id, maxLevel)`: a fitted piece → `upgrade` (+1 level at its own slot; null when maxed); else an empty slot → `fit` (level 1), another piece → `replace`. The muzzle is a set like the barrel.
- `muzzleStats(def, level)`: base + perLevel × (level − 1), bullets rounded. `totalMuzzle` adds every fitted piece.
- `muzzleWeaponMods(data, totals)`: the totals as multipliers with the floors from `muzzles.json` (damage, fire rate, range, bullet speed), extra bullets, spread (flat degrees, then ×(1 + spreadPct)), crit chance, and `minFanDeg` when bullets were added.
- `computeWeaponStats`: pellets = gun pellets + extra bullets (one volley, so the pellet rule holds); spread at least `minFanDeg` when there is more than one pellet; `WeaponStats.critChance` rolls on the seeded RNG per trigger pull, on top of `critEveryN`.
- Muzzle cards: `Card { type: 'muzzle'; muzzleId; owned }`, weight `cards.typeWeights.muzzle` shared by the pieces offered (an owned one × `upgradesOwnedMult`; a maxed one is not offered); `applyCard` needs a muzzle slot only for a new piece (`needsSlot`).
- `guns.json > startingSupport` seeds `RunState.support` at run start (Double Barrel: Grenade Mag 1).

### Levelling

- `scrapToNext(level) = xpBase + xpStep × (level − 1)` with `xpBase = 5`, `xpStep = 10` from `config.json` (5, 15, 25…). `level` is the player's current level.
- Several level-ups from one big pickup are queued and shown one after another.
- Every barrel slot is open from the start (slot unlock levels removed 2026-12-09).


**Paths (2026-11-21).** `cards.json > paths` lists the level-up paths and the card types each holds. `cardType(card)` maps a card to its type (module cards by family), `pathOf(data, card)` to its path, and `drawCards(..., path)` filters the weighted pool to that path before picking. GameScene keeps `levelPath` (null until the player picks; a hand queued by the test hook skips the step), and `LevelUpController` exposes `paths()`, `path()` and `choosePath(id)`.
### Damage breakdown (2026-12-09)

Every `EnemySystem.damage` call carries a `DamageSource` (`core/events.ts`): `gun` (a trigger bullet, pierce included), `shard` (a Split Shot child, generation > 0), `ricochet` (a bullet with `Bullet.bounced`, set in `HitResolver.onStop`), `lightning` (`chainLightning`), `burn` and `poison` (status ticks, now dealt as two hits), `ignite` (Ember Shot's burst at max stacks), `burst` (`StatusEffectSystem.burst`: Brimstone, Steam), `grenade` and `powder` (`GameScene.explode`), `other` (debug). GameScene feeds `enemy:damaged` into a `DamageLog` (`systems/damageLog.ts`, pure, reset in `init`); `breakdown()` gives each source's share, biggest first. `ui/damageText.ts > damageLines` turns it into lines for `ResultsData.damage` (results screen) and `BuildSheetData.damage`. Test hook: `run.damage()`.

### CardDraw algorithm

1. Build candidates from the RunState (2026-12-09: one rule for every gun part, max level `config.slots.maxLevel`):
   - a module card for every element and grey module the barrel does not hold (`upgrades: false`), or holds below the max level (`upgrades: true`, weighs `cards.upgradesOwnedMult` times more). A maxed module is not offered;
   - a hybrid card only for a hybrid the barrel holds below the max level (hybrids are made, never found);
   - a Mutation card per `mutationOptions` entry (`{ type: 'mutation', hybrid, a, b }`);
   - muzzle cards like modules (new, or owned below the max level);
   - a support perk card for each support perk below its last level (the registry checks every perk has `maxLevel` levels).
2. Pick 3 distinct candidates using the type weights in `cards.json` (element, hybrid, grey, mutation, muzzle, supportPerk), each split evenly across that type's cards. Core Tier is gone (2026-12-09). `openPaths` lists the paths with at least one card; GameScene shows only those, and skips the level-up if none has any.
3. `applyCard(data, target, card, slot?)`: only a new module or piece (`needsSlot`) needs the slot the player chose (`fusion.place`: place / replace); an upgrade card finds what it upgrades, a Mutation applies directly. On the level-up screen a clicked new card goes to `firstEmpty`; the player picks a slot only when the row is full.
4. Reroll repeats step 2 and uses one charge from `RunState.rerolls`.

Run stat cards (blessings) are gone (2026-11-22): run stats come from items.

### Fission (2026-11-24, GDD: Fission)

`systems/fission.ts` (pure) holds the rules; `drops.json > fission` holds every number.

- `FissionDropTimer.onKill(timeSec, elite, rng)`: no orb from ordinary kills before `firstSec`; after an orb, none for `minGapSec`, then `killChance` per kill, and the first kill after `maxGapSec` always drops one. Elites always drop one (`eliteDrop`) and restart the gap. Nothing from `untilSec` on. GameScene adds a `fission` pickup to the kill's drops when it returns true.
- `fissionCandidates(data, { build, support, equipment })`: every owned thing that can go up one step: barrel modules (hybrids included) and fitted muzzle pieces below the max level, support perks taken and below their last level, worn items.
- `applyFission(data, target, rng, count = rollFissionCount())`: `count` times, picks one candidate uniformly (recomputed each step, so caps hold) and raises it by one. Items go through `extraOnUpgrade` + `applyChoice`, so the extra stat at level 3 and 5 is rolled as a chest upgrade would. Returns `FissionUpgrade[]` (new tier or level per step); empty when nothing can go up, and GameScene then gives `emptyScrap`.
- GameScene applies it on pickup with no pause, refreshes the stats, shows the banner (`ui/fissionText.ts`), emits `fission:applied`, and logs it in `RunState.fissions` for the build sheet.
- Test hook: `run.dropFission()` (an orb 1.5 units away, inside the pickup radius) and `run.fissions()`. Training Ground: "Drop Fission orb".

### Items (2026-11-22, GDD: Gear)

`systems/items.ts` (pure) holds the rules; `items.json` holds every number.

- `Item = { id, level, extras[] }`, where `id` is a theme or a legendary. `RunState.equipment` has one entry per `items.equipment` position (hat, cloak, chokha, ring, ring, boots).
- Numbers: `base + perLevel × (level − 1)` for the main stat and for each extra. An extra stat is rolled on reaching each level in `items.extraStatLevels` (3 = Magic, 5 = Rare), never the main stat and never twice. Legendaries have no extras.
- `itemBonuses(equipment)` gives `StatBonuses` (applied like run bonuses, see Applying stats) and element strength bonuses. `buildPipeline(..., boosts)` multiplies the strength `k` of a module by `1 + bonus` for each of its elements (hybrids count both parents), and the Ember Smith's `fireTiers` raises the tier fire modules are read at.
- `chestOffer(equipment, kind, rng)`: a legendary choice by `legendaryChance` (placed in an empty slot of its kind, else over the weaker item), then a new item for an empty slot while one exists, then new items and upgrades by `upgradeWeight` / `newItemWeight`. Never the same item twice or a theme already worn; an upgrade pre-rolls the extra stat it will gain, so the card can show it. `applyChoice` returns the replaced item; GameScene salvages it into scrap (`salvageScrap`).
- Chest pickups carry their kind as the value (`chestValue('supply' | 'elite')`). `SupplyChestTimer` says when supply chests are due; GameScene drops them at an open spot `minDistance`–`maxDistance` units away.
- `systems/passives.ts`: `activePassives(equipment)` reads the legendary passives at the item's level; `PassiveRuntime` tracks standing still, kill bursts and the Mountain Runner charge, and returns live `StatBonuses`. GameScene recomputes the stats only when those flip.

The RNG is seeded per run (seed stored in RunState), so a bug report can include the seed and the same draws can be replayed in a test.

### Applying stats

```typescript
// mode "mult": fire rate, bullet speed, damage, reload speed, move speed, pickup radius, scrap gain
finalStat = baseStat
  * (1 + metaBuffBonus(stat))   // market levels from MetaState
  * (1 + runBonus(stat));       // items worn and live legendary passives

// mode "add": max HP (+10), defence (+1), HP regen (+0.2/s)
finalStat = baseStat + metaBuffBonus(stat) + runBonus(stat);
```

Each buff in `buffs.json` and each item stat in `items.json` carries `mode: "add" | "mult"`. (Core Tier, which applied in `computeWeaponStats`, was removed 2026-12-09.)

Market buffs are read once when GameScene starts. Changing them mid-run is not possible because the Market is only reachable from menus.

## Data model

Every tunable value is in a JSON file under `public/data`, checked by a zod schema at boot. The TypeScript types are inferred from the schemas (`z.infer`), so data and code cannot drift apart.

| File | Holds | Key fields |
| --- | --- | --- |
| `config.json` | Global numbers | XP curve (xpBase, xpStep), crit multiplier, map size, invulnerability time, dash (distance, duration, cooldown, invulnerable), boss spawn time |
| `guns.json` | 3 cores | damage, shotsPerSecond, magSize, reload, spreadDeg, range, bulletSpeed, pellets, trait, barrel (slots, critChamberMult), muzzleSlots, startingSupport |
| `barrelMods.json` | 13 barrel modules: 4 elements, 6 hybrids, 3 grey | id, family, colour, element / parents, base + perTier numbers |
| `muzzles.json` | 6 muzzle pieces, minFanDeg, floors | id, name, colour, base + perLevel stats (bullets, spreadDeg, spreadPct, rangePct, damagePct, fireRatePct, bulletSpeedPct, critChance) |
| `supportPerks.json` | 6 support perks (were magazine mods) | id, description, values per level (1–3) |
| `enemies.json` | 5 enemy types | hp, speed, contactDamage, defence, behaviour, behaviour params, scrapDrop, silverChance |
| `boss.json` | Devi Chieftain | hp, phases (threshold, attacks, cooldowns), enrageAfter |
| `timeline.json` | Level 1 schedule | segments (from, to, maxAlive, spawnPerSecond, weights) and events |
| `cards.json` | Card rules | paths, type weights, reroll count |
| `items.json` | Gear | paper-doll positions, themes (slot, effect, base, perLevel), extra stats, extra-stat levels, legendaries (main stat, passive), chest kinds, salvage, supply chest timing |
| `buffs.json` | Market buffs | id, stat, mode (add or mult), perLevel, maxLevel, baseCost, costGrowth |

One more file, `drops.json`, holds map drop rates: chance per kill for Kubdari and Hunting Horn, silver chance, scrap size by enemy, crate contents, Fission orb timing and upgrade counts, and when small scrap merges. The map layout lives in `maps/level1.json` (see World, physics and timing).

**Example: one barrel mod and one timeline segment**

```json
{
  "id": "ember_shot",
  "name": "Ember Shot",
  "element": "fire",
  "hooks": ["onHit"],
  "levels": [
    { "dps": 3, "duration": 3, "maxStacks": 5 },
    { "dps": 3, "duration": 3, "maxStacks": 7 },
    { "dps": 3, "duration": 3, "maxStacks": 9 }
  ]
}
```

```json
{
  "segments": [
    { "from": 0, "to": 60, "maxAlive": 20, "spawnPerSecond": 2,
      "weights": { "kaji": 1 } },
    { "from": 60, "to": 120, "maxAlive": 40, "spawnPerSecond": 4,
      "weights": { "kaji": 0.7, "ali": 0.3 } }
  ],
  "events": [
    { "at": 120, "type": "elite", "enemy": "ali" },
    { "at": 210, "type": "swarmRing", "enemy": "kaji", "count": 30 },
    { "at": 300, "type": "bossWarning" },
    { "at": 330, "type": "boss", "boss": "devi_chieftain" }
  ]
}
```

**Mod code lookup:** each mod id maps to a small TypeScript class in `systems/mods/` that reads its numbers from the data. Adding a mod means one JSON entry plus one class registered in `ModRegistry`.

## Save, score and persistence

MetaState is saved as one JSON object in `localStorage` under `svan-and-gun:save`. It is written at the end of every run and after every market purchase or refund; a run in progress is never saved.

```typescript
interface SaveV1 {
  version: 2; // 2 since 2026-11-24 (retired buffs refunded)
  silver: number;
  buffLevels: Record<string, number>;   // buff id -> level
  highScores: HighScoreEntry[];         // max 10, sorted by score desc
  settings: { volume: number; autoFire: boolean; screenShake: boolean; fullscreen: boolean };
}

interface HighScoreEntry {
  score: number; gun: string; timeSec: number;
  result: 'victory' | 'defeat'; date: string;  // ISO date
}
```

- **Versioning:** `version` is checked at load; `migrations[from]` upgrades old saves step by step. v1 → v2 (2026-11-24) refunds the silver spent on the retired Bullet speed and Reload speed buffs, using their old cost numbers, and drops their levels. A save that fails the zod check is backed up under `svan-and-gun:save:broken` and replaced with a fresh one, with a notice on the menu.
- **Score:** `kills + 25 × elites + 500 × bossKilled + 2 × secondsSurvived + 1000 × victory`, computed by ScoreSystem from the RunState.
- **Silver:** silver picked up + `floor(kills / 20)` + 100 on victory + 50 boss drop. Added to the balance before the save is written.
- **Refund all:** sums the cost of every bought level using the same cost formula, adds it back, and sets all levels to 0.
- **Storage failures:** every `localStorage` call is wrapped in try/catch. If storage is blocked (private windows, or the itch.io iframe under strict third-party storage rules), the game keeps MetaState in memory and shows "progress will not be saved" on the menu.
- **Cheating:** not a concern for a local, offline Phase 1. Online leaderboards later would need a server check.

## Performance

The budget is 16.6 ms per frame at 90 enemies, about 300 bullets and 200 pickups on a mid-range laptop. Pooling and cheap collision are what get there; logic stays simple.

| Technique | Where | Detail |
| --- | --- | --- |
| Object pools | Bullets, enemies, pickups, damage numbers, effect lines | Created at boot (e.g. 400 bullets, 150 enemies); `get()` / `release()`, never `new` during a run |
| Arcade physics groups | Bullet vs enemy, enemy vs player, player vs pickup | One overlap check per group pair, not per object |
| Spatial hash | Separation, poison spread, lightning chain, ricochet target | 2-unit cells, rebuilt once per frame |
| Off-screen culling | Enemies far outside view | Skip separation and animation updates beyond 1.5 screens |
| Pickup merging | Scrap | Small scrap near each other merges into larger pieces when more than 200 exist |
| Throttled UI | HUD text | Redraw numbers only when they change |
| Status ticks | StatusEffectSystem | Tick every 0.5 s, not every frame |

**How we check:** a debug overlay (F3) shows FPS, alive counts and pool sizes. A Playwright test starts a run with a debug flag that spawns 120 enemies and fails if the average FPS over 10 s drops below 55. Run it locally in a headed browser (`npm run test:perf`), not in CI: headless CI machines have no GPU, so their FPS says nothing about the game.

## Testing, tooling, build and deploy

Rules are unit tested without Phaser; the running game is checked with Playwright through a small test hook exposed only in dev and test builds.

**Unit tests (Vitest), first targets**

- Fusion: one max level, upgrades at the owned slot, no duplicates, replace, mutations anywhere, hybrids level up; ModPipeline: strength, twists, hybrids, loop guard; Fission: candidates, caps, counts, drop timer
- StatusEffectSystem: burn stacking and ignite at the cap (stacks reset, area burst tagged `ignite`, hybrid burns alone never ignite), poison no-stack, Venom's weakening (applies to everything but poison, survives the spread) and single spread, lightning never hits the same enemy twice
- CardDraw: every offered card is valid, nothing passes the max level, no duplicate modules or pieces (property test over many seeds)
- Damage formula, XP curve, score, silver, buff cost and refund
- SaveSystem: round trip, migration, broken-save fallback
- Data: every JSON file passes its schema (runs in CI)

**End-to-end tests (Playwright)**

- `window.__svan` test hook (dev/test builds only): read RunState, set seed, skip time, grant scrap, kill boss; `startPlayground(gun)` and `run.playground` (DPS meter, dummies) for the Training Ground
- Boot → menu → pick each gun → run starts
- Level-up appears and a card applies
- Skip to 5:30 → boss spawns → kill → results → silver saved → reload page → silver still there
- Market purchase changes stats in the next run
- FPS stress test (see Performance; local only, not part of CI)

**Tooling and deploy**

| Item | Setup |
| --- | --- |
| Scripts | `dev`, `build`, `preview`, `test`, `test:e2e`, `test:perf`, `lint`, `typecheck` |
| CI | GitHub Actions on each push: lint, type check, Vitest, Playwright (headless Chromium) |
| Debug | F3 overlay, `?debug=1` URL flag for spawn and time controls; Training Ground (menu, dev builds or `?dev`): immortal DPS dummies and an F2 HTML build panel |
| Build | `vite build` to static files in `dist/` |
| Deploy | Upload `dist/` to itch.io (HTML5 game) or GitHub Pages from CI on tags |

## Plan mapping, risks and open questions

Progress is tracked in the [Phase 1 Implementation Plan](https://claude.ai/artifact/JTcj3XPXPxiWh6nYxeEjNA) (local copy: `PHASE1_PLAN.md`, which is the one to tick off during implementation): 38 tasks, about 43.5 working days estimated. Each milestone maps to sections of this document.

| Milestone | Tasks | Sections here |
| --- | --- | --- |
| M0 Setup | T01–T04 | Tech stack, Project structure, Data model, Testing |
| M1 Player and gun | T05–T10 | Player, gun and projectile pipeline |
| M2 Enemies | T11–T15 | Enemies, spawn director and boss; Performance |
| M3 Upgrades | T16–T24 | Projectile pipeline, Progression |
| M4 Boss and run end | T25–T28 | Boss; Scenes and game flow |
| M5 Meta and UI | T29–T34 | Save, score and persistence; Scenes |
| M6 Polish and playtest | T35–T38 | Testing, tooling, build and deploy |

**Risks**

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Mod combinations explode bullet counts (Twin + Split + Ricochet + Lightning) | FPS drops late in a run | Hard caps: max child bullets per hit, max 400 live bullets (oldest child bullets are dropped first), generation cap 2, the pellet rule |
| Arcade physics cost at 90+ enemies | Frame drops | Pools, spatial hash, early stress test in M2 (T15) |
| Slot-order rules confuse players | Builds feel random | Level-up screen previews the slot order; tooltip explains "applies after slot N" |
| Code is written from Phaser 3 habits | Subtle bugs (tint, removed APIs) | Pin the Phaser 4 version, keep the Phaser 4 notes above in the project's CLAUDE.md, rely on `tsc --noEmit` to catch removed APIs |
| Balance takes longer than planned | Late demo | All numbers in data files; debug flags to skip time and grant scrap |

**Open questions**

- Decided: Phaser 4 (stable since April 2026). Fallback is Phaser 3.90 if T01 finds a blocker; Arcade Physics and scene code would carry over nearly unchanged.
- Decided: input goes through a small `InputSource` interface from the start.
- Hosting choice: itch.io, GitHub Pages, or both.
