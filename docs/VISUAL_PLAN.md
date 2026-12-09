# Svan and Gun — Visual Polish Plan (enemies, background, VFX)

Branch: `visual-polish` · Started 2026-12-10 · Status lives in [ROADMAP.md](ROADMAP.md); finished work moves to [CHANGELOG.md](CHANGELOG.md).

## Goal

Make the Free Roam demo look and feel like a game before the Gate 1 playtest, without waiting for Phase 2 art: enemies that read as creatures, a valley that reads as Svaneti, and hits that feel heavy. Everything is still drawn in code (`Graphics`, generated textures, particles), so the Phase 2 art can replace it piece by piece later.

## Where we are (audit, 2026-12-10)

| Area | Now | Problem |
|---|---|---|
| Enemies | One flat shape per type (circle, triangle, diamond, hexagon, square) with eyes; a white flash on hit; frost/burn/poison tints | No life: no idle motion, no shadow, no spawn or death moment. Types read by colour only. Telegraphs (Ochopintre charge, Rokapi cast) are just a white blink |
| Boss | A bigger shape | No presence: no phase change moment, no aura |
| Background | One dark-green tile with a faint grid, a black border line | Empty and flat: nothing says mountains, villages or Svaneti. The grid looks like a debug view |
| Obstacles | Flat coloured rectangles and circles (tower, house, church, rock, fence) | Can't tell a tower from a house without reading the colour |
| Combat VFX | Bullet image, crit tint, death-burst circles, explosion flashes, lightning lines, the new element effects, damage numbers, screen shake on hurt | No muzzle flash, impact sparks, bullet trails or death particles; kills don't pop |
| Pickups | Static shapes | Hard to spot in a fight; no pull toward the player |

## Rules for this work

- **Cosmetic only.** No gameplay change. Visual randomness never uses the gameplay `RNG` (it would shift run seeds); use a separate cosmetic RNG, the clock and enemy uids (as `EffectsLayer` already does).
- **Scenes only.** Drawing code stays in `src/scenes` (`game/*View.ts`, `EffectsLayer`, `placeholderTextures.ts`, `Arena.ts`). `systems/` never learns about visuals. If a system has to report a moment (a spawn, a telegraph start), it goes out as an event or a drained list, like `status.blasts`.
- **Numbers:** gameplay numbers stay in `public/data`. Purely visual constants (colours, particle counts) may live in a scene file, or in a new `public/data/visuals.json` if we want to tune them in the Training Ground (decided in V0: in code, see below).
- **Performance budget:** 60 FPS with 90 enemies plus the boss on a mid laptop and on the phone. Prefer generated textures and pooled images or particle emitters over redrawing `Graphics` every frame. Each stage ends with the FPS stress test.
- **Readability first.** Enemy bullets, telegraphs, pickups and the player must stay the most visible things on screen. Background detail stays dark and low-contrast.
- **"Reduce effects" setting** (V0) turns off ambient particles and trails and halves particle counts (screen shake keeps its own switch), for weak devices and players who want a clean screen.
- **Phaser 4:** check `node_modules/phaser/types/phaser.d.ts` for the particle emitter and filter APIs (they changed from Phaser 3).

## Stages

Each stage is one or a few commits on `visual-polish`, playable on its own.

### V0 · Foundations (small) — done 2026-12-10, see the changelog

- [x] Cosmetic RNG (`scenes/fx/cosmeticRng.ts`), separate from the gameplay seed
- [x] A shared particle helper (`scenes/fx/Particles.ts`): pooled emitters for sparks, puffs, debris and embers, with a global intensity scale. First use: a death puff and debris in the enemy's colour (V2 replaces it with proper deaths)
- [x] **Soft shadows** under the player, enemies, pickups, props and obstacles (one generated ellipse texture, pooled; obstacles cast an offset shadow down-right, the low evening sun)
- [x] "Reduce effects" in Settings (save field with a default, so old saves load), read by the particle helper. Screen shake keeps its own switch
- [x] Decided: visual constants stay in the scene files (they are not gameplay numbers); no `visuals.json`

### V1 · Background: the valley — done 2026-12-10, see the changelog

- [x] **Ground:** a seamless autumn grass tile (patches, blade strokes) replaces the grid
- [x] **Large patches and dirt paths** winding out from the tower to every side, and **decals** (fallen leaves, pebbles, dry tufts, late flowers) kept off obstacles. The flat layers are **baked once into one half-resolution texture** per map (one image to draw); tufts and flowers stay crisp sprites
- [x] **Map edge:** a darkening rim with boulders and pines standing half outside the map (the camera never shows past the bounds)
- [x] **Obstacles get silhouettes:** the Svan tower (pyramid slate roof, battlements), stone houses (gabled slate roofs, chimneys), the church (red roof, dome, cross), faceted mossy rocks, wooden fences; each casts a shadow by its height. Collision shapes unchanged
- [x] **Ambience:** falling leaves, low drifting mist (both off with "Reduce effects"), a soft vignette, and light that goes from gold to a rosy dusk as the boss nears
- Performance: 60 FPS (the cap) with 60 enemies on an RTX 3070 laptop GPU. Headless Chromium without a GPU drops to ~12–15 FPS (it was ~40): full-screen layers are expensive without a GPU. Still to check on a phone

### V2 · Enemies and the Svan: creatures, not shapes — done 2026-12-10 (done before V1, at the user's request), see the changelog

- [x] **Silhouettes per type** (`scenes/art/creatures.ts`), each built around its old shape and colour: Kaji Imp (horns, bat wings, tail, grin), Ali (hooded hag from above, trailing hair, claws), Ochopintre (goat-legged spirit from above: curved horns, hooves, the chest horn), Rokapi (robed, hooded caster with a glowing staff), Devi Brute (three-headed giant). Boss Devi Chieftain: five heads, a crown, a club
- [x] **The Svan** (the hero): Svan felt cap with its dark cross, beard, chokha with gazyri and a dagger; holds a rifle that turns with the aim; faces his aim and sways while walking
- [x] **Idle life:** bob and squash, waddle while walking, mirrored to face their way (top-down ones turn)
- [x] **Hit reaction:** the white flash plus a squash
- [x] **Spawn-in:** creatures grow out of a dust puff (no crack decal yet: V1 ground first)
- [x] **Death:** debris in its colour; frozen = ice shards, burning = embers and ash, poisoned = green splash; bigger for elites and the boss (`enemy:killed` now carries `status`)
- [x] **Telegraphs:** Ochopintre's charge and Ali's dash paint their lane during the wind-up; a Rokapi about to cast glows with a turning sigil
- [x] **Elites:** a turning, pulsing gold crown ring (trait icon left for later)

### V3 · Combat VFX: heavier hits

- [ ] **Muzzle flash** per gun (Long Gun long and thin, Double Barrel wide and bright, SMG small and quick), plus a little recoil kick on the player sprite
- [ ] **Bullet trails:** short fading streaks in the bullet's colour (element colours from the rework)
- [ ] **Impact sparks** on enemies and obstacles (dust on stone, splinters on fences)
- [ ] **Shell casings** for the shotgun and SMG (pooled, fade after a second)
- [ ] **Kill feedback:** a tiny hitstop (one or two frames) on elite kills and crits, a stronger death pop on big hits
- [ ] **Explosions** (Grenade Mag, powder barrels, bursts): a flash, a shockwave ring, debris and a scorch decal that fades
- [ ] **Dash:** a better afterimage trail and a dust kick
- [ ] **Pickups:** bob and glow, a sparkle on silver and Fission orbs, a trail as they fly to the player
- [ ] Damage numbers: a small pop scale-in; crit numbers shake

### V4 · Boss and big moments

- [ ] Boss silhouette with an aura and a ground shadow; a cracking-ground entrance
- [ ] Phase change: a screen flash, a shockwave and a colour shift
- [ ] Slam rings and boulder marks restyled (cracked ground, dust)
- [ ] Level-up and chest moments: a burst around the player before the screen opens

## Testing

- Unit tests for any pure helpers (decal scatter avoids obstacles and is deterministic for a seed; dusk grading curve).
- e2e: one smoke spec per stage that starts a run and checks the scene runs without console errors (and with "Reduce effects" on). Run one spec at a time.
- The FPS stress test after each stage, on PC and phone.
- Visual review by the user in the Training Ground and a real run at the end of each stage.

## Decisions (2026-12-10, with the user)

1. **Mood: autumn dusk.** Golden and ochre grass, dry leaves, warm stone; the light goes from late-afternoon gold to deep dusk as the boss nears. Ambience is falling leaves and low mist (not snow or pollen). Decals: dry leaves, pebbles, dry grass tufts, a few late flowers.
2. **Procedural.** Everything stays drawn in code, as the GDD plans for Phase 1; Phase 2 art replaces it piece by piece.
3. **Juicy by default, with an off switch.** Full effects out of the box; "Reduce effects" in Settings tones them down. Readability rules above still hold (enemy bullets, telegraphs and pickups stay the loudest things).

## Open questions

None right now.
