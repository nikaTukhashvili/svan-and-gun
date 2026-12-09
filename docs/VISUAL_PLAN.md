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

### V1 · Background: the valley

- [ ] **Ground:** replace the grid with a ground texture built at boot: golden-ochre grass with darker patches, dirt paths and stone, from layered noise blobs. Low contrast, a few large tiles so it doesn't look repeated
- [ ] **Decals** scattered with the cosmetic RNG and baked into a few large textures (no per-frame cost): dry leaves, pebbles, dry grass tufts, a few late flowers, old ruts. Kept away from obstacles
- [ ] **Map edge:** cliffs, rocks and pines instead of a black line; darker beyond the bounds so the playfield edge is obvious
- [ ] **Obstacles get silhouettes** (generated per kind and size): the **Svan tower** (tall stone tower, battlements, slit windows; the landmark), houses (stone walls, slate roof), the church (pitched roof, cross), rocks (faceted, lit from the top-left), fences (posts and rails). Collision shapes stay the same
- [ ] **Ambience:** falling leaves, a faint low mist layer, a soft vignette. Dusk grading over the run (the light warms and darkens as the boss nears; the timeline drives it)

### V2 · Enemies: creatures, not shapes

- [ ] **Silhouettes per type**, each still built around its shape so it reads at a glance: Kaji Imp (small horned imp), Ali (hooded hag, triangle), Ochopintre (goat-legged forest spirit, diamond), Rokapi (robed caster with a staff glow, hexagon), Devi Brute (hulking ogre, square). Outline plus two-tone shading
- [ ] **Idle life:** bob or waddle from the clock and uid; squash and stretch on hit and on landing a charge; face the direction they move
- [ ] **Hit reaction:** a short white flash (kept), a small knock-squash, and sparks from the side the bullet came from
- [ ] **Spawn-in:** the creature climbs out of a small dark crack with dust (fits the story: the crack in the mountains). Needs a "spawned" hook from the spawn code
- [ ] **Death:** pop into debris in its colour with a puff; elites burst bigger; status deaths (frozen = ice shards, burning = ash, poisoned = green splash)
- [ ] **Telegraphs:** Ochopintre shows a charge lane on the ground before it charges; Rokapi shows a glowing sigil while casting; the elite death burst keeps its danger circle, made clearer
- [ ] **Elites:** an animated aura and a trait icon instead of a plain ring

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
